/**
 * PlayerController.js — user-controlled player logic (SPEC §2.7).
 *
 * Responsibilities:
 *   - camera-relative movement: input.state.move is screen-space (x=right, y=up);
 *     it is projected through the camera's ground-plane basis so "up" always
 *     moves away from the camera in world space.
 *   - pass / lob / shoot charging: while a kick button is held (and the ball is
 *     kickable), power01 = min(1, heldSecs / CFG.KICK.CHARGE_TIME) is emitted as
 *     'shotCharged' EVERY frame; on release the kick fires with power lerped
 *     between the CFG.KICK MIN..MAX range. Shots and passes follow player facing;
 *     right-stick/mouse aim remains available for through balls and skill moves.
 *   - through ball (A tap / Space): leads the best forward teammate by
 *     CFG.KICK.THROUGH_LEAD seconds of their current velocity.
 *   - finesse (LT/Ctrl): shots get side spin around +y => Magnus curve.
 *   - skill moves (RB/E held + aim flick): step-over (speed burst + ball nudge),
 *     fake shot (while charging: cancels the charge and stuns nearby opponents),
 *     sprint-dribble big touch (while sprinting: knocks the ball ahead to chase).
 *   - LB/Q => team.autoSwitch(ball.position).
 *
 * Control transfers only after a teammate actually wins the ball.
 */
import * as THREE from 'three';
import { CFG } from '../config.js';
import { events } from '../core/events.js';

// Module-level temps — zero per-frame allocation.
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _move = { x: 0, y: 0 };
const _aim = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _spin = new THREE.Vector3();
const _lead = new THREE.Vector3();
const _passTarget = new THREE.Vector3();
const _zero = { x: 0, y: 0 };

export class PlayerController {
  /**
   * @param {import('./Team.js').Team} team  the user's team
   * @param {import('../world/Ball.js').Ball} ball
   * @param {import('../input/InputManager.js').InputManager} input
   * @param {import('../core/CameraRig.js').CameraRig} cameraRig
   * @param {{slot?: 0|1}} [opts]  input slot: 0 = P1/home, 1 = P2/away
   */
  constructor(team, ball, input, cameraRig, opts = {}) {
    this.team = team;
    this.ball = ball;
    this.input = input;
    this.cameraRig = cameraRig;
    this.slot = opts.slot ?? 0;

    this._charging = null;      // 'pass' | 'lob' | 'shoot' | null
    this._chargePower = 0;
    this._preview = {
      direction: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      power: 0,
      lob: 0,
      kind: 'shoot',
    };      // last emitted power01
    this._prevAimMag = 0;       // for aim-flick detection
    this._skillCd = 0;
    this._prevSkill = false;
    this.aimDirection = new THREE.Vector3(team.attacking, 0, 0).normalize();
    // camera ground basis (persisted so degenerate frames keep last valid)
    this._fx = 0; this._fz = -1; this._rx = 1; this._rz = 0;
  }

  // ---------------------------------------------------------------------------
  update(dt) {
    const p = this.team.controlled;
    if (!p) return;
    const S = this.input.getState(this.slot);

    if (this._skillCd > 0) this._skillCd -= dt;
    this._updateBasis();
    this.aimDirection.copy(this._aimDir(p, S, _aim));
    const hasBall = this.ball.owner === p;

    // ---- movement (slowed while charging a kick, FIFA-style) ----
    _move.x = S.move.x; _move.y = S.move.y;
    if (this._charging) { _move.x *= 0.55; _move.y *= 0.55; }
    const wx = this._rx * _move.x + this._fx * _move.y;
    const wz = this._rz * _move.x + this._fz * _move.y;
    _move.x = wx; _move.y = wz;
    p.move(_move, S.sprint && !this._charging, dt);

    // ---- player switching ----
    if (S.switchPlayer.pressed) this.team.autoSwitch(this.ball.position);

    // ---- kick charging ----
    this._updateCharge(p, S, hasBall, dt);

    // ---- through ball (tap) ----
    if (S.through.pressed && hasBall) this._throughBall(p, S);

    // ---- skill moves (modifier + aim flick) ----
    this._updateSkill(p, S, hasBall);

  }

  // ---------------------------------------------------------------------------
  // Camera basis + aim
  // ---------------------------------------------------------------------------

  /** Refresh the camera ground-plane basis (screen x->right, y->forward). */
  _updateBasis() {
    const cam = this.cameraRig && this.cameraRig.camera;
    if (!cam) return;
    cam.getWorldDirection(_fwd);
    _fwd.y = 0;
    if (_fwd.lengthSq() < 0.01) return; // top-down degenerate: keep last basis
    _fwd.normalize();
    _right.crossVectors(_fwd, _up);     // screen-right in world space
    this._fx = _fwd.x; this._fz = _fwd.z;
    this._rx = _right.x; this._rz = _right.z;
  }

  /** World-space aim: right stick / mouse if magnitude > 0.2, else facing. */
  _aimDir(p, S, out) {
    const mag = Math.hypot(S.aim.x, S.aim.y);
    if (mag > 0.2) {
      // screen-space aim -> world via the camera ground basis, then normalize
      out.set(
        this._rx * S.aim.x + this._fx * S.aim.y,
        0,
        this._rz * S.aim.x + this._fz * S.aim.y
      ).normalize();
    } else {
      out.copy(p.facing);
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // Charging + kicks
  // ---------------------------------------------------------------------------

  _kickable(p) {
    if (this.ball.owner === p) return true;
    if (this.ball.owner) return false; // someone else has it
    const d = p.position.distanceTo(this.ball.position);
    return d <= CFG.PLAYER.KICK_RANGE * 1.3;
  }

  _updateCharge(p, S, hasBall, dt) {
    // pick up a new charge on press (only when the ball is ours/loose+close)
    if (!this._charging) {
      if (S.pass.pressed && this._kickable(p)) this._charging = 'pass';
      else if (S.lob.pressed && this._kickable(p)) this._charging = 'lob';
      else if (S.shoot.pressed && this._kickable(p)) this._charging = 'shoot';
    }

    if (!this._charging) return;

    const btn = S[this._charging]; // S.pass / S.lob / S.shoot
    if (btn.released) {
      const kind = this._charging;
      const power01 = Math.min(1, btn.heldSecs / CFG.KICK.CHARGE_TIME);
      this._charging = null;
      this._emitCharge(0);
      if (this._kickable(p)) this._executeKick(p, S, kind, power01);
      return;
    }

    // still held: stream power to the HUD every frame
    this._emitCharge(Math.min(1, btn.heldSecs / CFG.KICK.CHARGE_TIME));
  }

  _emitCharge(power01) {
    this._chargePower = power01;
    events.emit('shotCharged', { power01, player: this.team.controlled, slot: this.slot });
  }

  _executeKick(p, S, kind, power01) {
    const kick = this._resolveKick(p, S, kind, power01);
    p.playKickAnim();
    this.ball.kick(kick.direction, kick.power, {
      lob: kick.lob,
      spinVec: kick.spin.lengthSq() ? kick.spin : null,
    });
  }

  _resolveKick(p, S, kind, power01) {
    const K = CFG.KICK;
    _aim.copy(p.facing).setY(0).normalize();
    _spin.set(0, 0, 0);

    if (kind === 'shoot') {
      let power = K.SHOT_MIN + (K.SHOT_MAX - K.SHOT_MIN) * power01;
      if (S.finesse) {
        const side = S.aim.x >= 0 ? 1 : -1;
        _spin.set(0, 0.5 * side, 0);
        power *= 0.92;
      }
      return { direction: _dir.copy(_aim), power, lob: 0.02 + power01 * 0.04, spin: _spin };
    }

    if (kind === 'lob') {
      const mate = this._bestPassRecipient(p, _aim);
      if (!mate) {
        const power = K.LOB_MIN + (K.LOB_MAX - K.LOB_MIN) * power01;
        return { direction: _dir.copy(_aim), power, lob: K.LOB_HEIGHT, spin: _spin };
      }
      const pass = this._passDirection(mate);
      const targetPower = Math.sqrt(pass.distance * 9) * (0.85 + power01 * 0.3);
      const power = Math.max(K.LOB_MIN, Math.min(K.LOB_MAX, targetPower));
      return { direction: _dir.copy(pass.direction), power, lob: K.LOB_HEIGHT, spin: _spin };
    }

    const mate = this._bestPassRecipient(p, _aim);
    if (mate) {
      const pass = this._passDirection(mate);
      const targetPower = pass.distance * 1.15 * (0.85 + power01 * 0.3);
      const power = Math.max(K.PASS_MIN, Math.min(K.PASS_MAX, targetPower));
      return { direction: _dir.copy(pass.direction), power, lob: 0, spin: _spin };
    }
    const power = K.PASS_MIN + (K.PASS_MAX - K.PASS_MIN) * power01;
    return { direction: _dir.copy(_aim), power, lob: 0, spin: _spin };
  }

  _passDirection(mate) {
    const distance = this.ball.position.distanceTo(mate.position);
    const leadTime = Math.min(0.25, 0.1 + distance / (CFG.KICK.PASS_MAX * 8));
    _passTarget.copy(mate.position).addScaledVector(mate.velocity, leadTime);
    _lead.copy(_passTarget).sub(this.ball.position);
    const passDistance = Math.hypot(_lead.x, _lead.z);
    _lead.setY(0).normalize();
    return { direction: _lead, distance: passDistance };
  }

  getKickPreview(S) {
    const p = this.team.controlled;
    if (!p || this.ball.owner !== p) return null;
    let kind = this._charging;
    if (!kind) {
      if (S.pass.heldSecs > 0) kind = 'pass';
      else if (S.lob.heldSecs > 0) kind = 'lob';
      else if (S.shoot.heldSecs > 0) kind = 'shoot';
      else kind = 'shoot';
    }
    const heldSecs = S[kind]?.heldSecs ?? 0;
    const power01 = this._charging || heldSecs > 0
      ? Math.min(1, heldSecs / CFG.KICK.CHARGE_TIME)
      : 0.35;
    const kick = this._resolveKick(p, S, kind, power01);
    this._preview.direction.copy(kick.direction);
    this._preview.spin.copy(kick.spin);
    this._preview.power = kick.power;
    this._preview.lob = kick.lob;
    this._preview.kind = kind;
    return this._preview;
  }

  /** Through ball: lead the best forward option into space. */
  _throughBall(p, S) {
    const K = CFG.KICK;
    this._aimDir(p, S, _aim);
    let best = null, bestScore = -1;
    for (const m of this.team.players) {
      if (m === p || m.role === 'GK') continue;
      _dir.copy(m.position).sub(p.position).setY(0);
      const dist = _dir.length();
      if (dist < 2) continue;
      _dir.divideScalar(dist);
      const align = _dir.dot(_aim);
      if (align < 0.25) continue;               // must be roughly in the aimed half
      const forwardness = m.position.x * this.team.attacking; // prefer upfield
      const score = align * 2 + forwardness * 0.02 - dist * 0.01;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    p.playKickAnim();
    if (best) {
      // lead the runner by THROUGH_LEAD seconds of their velocity + a push into space
      _lead.copy(best.position)
        .addScaledVector(best.velocity, K.THROUGH_LEAD)
        .addScaledVector(_aim, K.THROUGH_LEAD * 2.5)
        .sub(p.position);
      const dist = _lead.length();
      _lead.setY(0).normalize();
      const power = Math.min(K.PASS_MAX + 4, Math.max(K.PASS_MIN, dist * 1.5));
      this.ball.kick(_lead, power);
    } else {
      // no option: poke it into the aimed channel
      this.ball.kick(_aim, K.PASS_MIN + 4);
    }
  }

  /** Select a teammate ahead of the facing direction, or the nearest option. */
  _bestPassRecipient(p, aim) {
    let best = null, bestScore = -Infinity;
    let nearest = null, nearestDistance = Infinity;
    for (const m of this.team.players) {
      if (m === p || m.role === 'GK') continue;
      _dir.copy(m.position).sub(p.position).setY(0);
      const d = _dir.length();
      if (d < 2.5 || d > 35) continue;
      if (d < nearestDistance) { nearest = m; nearestDistance = d; }
      _dir.divideScalar(d);
      const alignment = _dir.dot(aim);
      const score = alignment * 3 - d * 0.008;
      if (alignment > 0.05 && score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best || nearest;
  }

  // ---------------------------------------------------------------------------
  // Skill moves
  // ---------------------------------------------------------------------------
  _updateSkill(p, S, hasBall) {
    const aimMag = Math.hypot(S.aim.x, S.aim.y);
    const flick = aimMag > 0.7 && this._prevAimMag < 0.4;
    this._prevAimMag = aimMag;
    const skillTapped = S.skill && !this._prevSkill; // local edge (InputState.skill is a level)
    this._prevSkill = S.skill;

    if (!S.skill || this._skillCd > 0) return;

    // fake shot: skill tapped (or flicked) while charging => cancel the charge
    // and stagger nearby opponents
    if (this._charging && (skillTapped || flick)) {
      this._charging = null;
      this._emitCharge(0);
      p.playKickAnim(); // sells the fake
      const opp = this.team.opponent;
      if (opp) {
        for (const o of opp.players) {
          if (o.position.distanceToSquared(p.position) < 9) o.stun(0.45);
        }
      }
      this._skillCd = 1.0;
      return;
    }

    if (!flick || !hasBall) return;
    this._aimDir(p, S, _aim);

    if (S.sprint) {
      // sprint-dribble big touch: knock it ahead and chase
      this.ball.kick(_aim, 7);
      this._skillCd = 0.8;
    } else {
      // step-over: burst of pace + ball nudge (possession kept via glue)
      p.velocity.addScaledVector(_aim, 5.5);
      this.ball.position.addScaledVector(_aim, 0.5);
      this._skillCd = 0.9;
    }
  }

}

export default PlayerController;
