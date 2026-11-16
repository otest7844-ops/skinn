/**
 * HUD.js — POLISH (SPEC §2.12).
 *
 * Complete match HUD, framework-free DOM inside the #hud root (styling lives
 * in index.html + inline styles; animations are CSS keyframes from index.html):
 *   - scoreboard (top center): team color chips + names, score, up-counting
 *     clock (MM:SS) and half indicator;
 *   - stamina bars: P1/home bottom-left; P2/away bottom-right
 *     when two-controller mode is active;
 *   - shot/pass power meter: floating vertical bar projected next to the
 *     charging player via cameraRig.toScreen (reached through the
 *     window.__STRIKER__ debug handle when present; falls back to a fixed
 *     bottom-center bar), driven by 'shotCharged' {power01, player} events;
 *   - toasts (GOAL! has its own big center animation; OFFSIDE / HALF TIME /
 *     FULL TIME flow through showToast);
 *   - gamepad banner (+ P1/P2 slot) + dismissible button-mapping cheat sheet;
 *   - pause menu: Resume (wired to this.onResume by main.js) / Restart
 *     (location.reload()) / controls list.
 *
 * Contract kept: new HUD(rootEl), update(dt, {match, teams}),
 * showGoal(teamName), showToast(text), showPause(on),
 * showGamepad(connected, name, slot?), setTwoPlayer(on),
 * onResume callback.
 */
import { CFG } from '../config.js';
import { events } from '../core/events.js';

const PAD_MAP = [
  ['A', 'Sprint (hold) / Through ball (tap)'],
  ['B', 'Shoot (hold to charge)'],
  ['X', 'Pass (hold to charge)'],
  ['Y', 'Lob / Cross'],
  ['LB', 'Switch player'],
  ['RB', 'Skill move modifier'],
  ['RT', 'Sprint'],
  ['LT', 'Finesse shot'],
  ['Start', 'Pause'],
];

const KB_MAP = [
  ['WASD', 'Move'], ['Mouse', 'Aim'], ['LMB', 'Shoot (hold to charge)'],
  ['RMB / J', 'Pass'], ['K', 'Lob / Cross'], ['Space', 'Through ball'],
  ['Shift', 'Sprint'], ['Ctrl', 'Finesse'], ['E', 'Skill move'],
  ['Q', 'Switch player'], ['Esc / Enter', 'Pause'],
];

export class HUD {
  /** @param {HTMLElement} rootEl the #hud overlay root from index.html */
  constructor(rootEl) {
    this.root = rootEl;
    /** Called when the pause overlay's Resume button is clicked (main wires). */
    this.onResume = null;

    this._twoPlayer = false;

    this._buildScoreboard();
    this._buildStamina();
    this._buildPowerMeter();
    this._buildToasts();
    this._buildGoalOverlay();
    this._buildKickoff();
    this._buildPauseMenu();
    this._buildGamepadUI();

    // shot/pass charge meter (tracks which player is charging for placement)
    events.on('shotCharged', ({ power01, player }) => {
      this._powerPlayer = power01 > 0 ? (player || null) : null;
      this._setPower(power01);
    });
    this._lastScoreStr = '';
    this._lastClockStr = '';
    this._scr = { x: 0, y: 0 }; // reused toScreen output (no per-frame alloc)
    this._powerPlayer = null;
  }

  // ---------------------------------------------------------------------------
  // Builders
  // ---------------------------------------------------------------------------

  _panel(css) {
    const d = document.createElement('div');
    d.className = 'hud-panel';
    d.style.cssText = `position:absolute;${css}`;
    this.root.append(d);
    return d;
  }

  _buildScoreboard() {
    this._score = this._panel('top:12px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:7px;padding:6px 10px;font:700 16px "Segoe UI",sans-serif;letter-spacing:.5px;white-space:nowrap;background:rgba(5,10,16,.88);border:1px solid rgba(255,255,255,.15);border-radius:4px;box-shadow:0 6px 24px rgba(0,0,0,.32);');
    const chip = () => {
      const c = document.createElement('span');
      c.className = 'hud-chip';
      return c;
    };
    this._chipHome = chip();
    this._chipAway = chip();
    for (const badge of [this._chipHome, this._chipAway]) {
      badge.style.cssText = 'width:25px;height:22px;border-radius:3px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);';
    }
    this._nameHome = document.createElement('span');
    this._nameAway = document.createElement('span');
    this._scoreText = document.createElement('span');
    this._scoreText.style.cssText = 'font-size:21px;font-weight:800;min-width:64px;text-align:center;padding:2px 6px;border-radius:2px;background:#f3f4f0;color:#101419;letter-spacing:3px;';
    this._clock = document.createElement('span');
    this._clock.style.cssText = 'font-size:19px;font-weight:800;margin-left:2px;padding:4px 9px;border-radius:2px;background:#e83f56;color:white;letter-spacing:.3px;';
    this._half = document.createElement('span');
    this._half.className = 'hud-halfchip';
    this._half.style.display = 'none';
    this._score.append(this._chipHome, this._nameHome, this._scoreText, this._chipAway, this._nameAway, this._clock, this._half);
  }

  _buildStamina() {
    const make = (css, label) => {
      const stam = this._panel(css);
      const lab = document.createElement('div');
      lab.style.cssText = 'font-size:10px;opacity:0.7;letter-spacing:2px;margin-bottom:4px;';
      lab.textContent = label;
      const bg = document.createElement('div');
      bg.style.cssText = 'height:8px;background:rgba(255,255,255,0.12);border-radius:4px;overflow:hidden;';
      const bar = document.createElement('div');
      bar.style.cssText = 'height:100%;width:100%;background:#7bd88a;border-radius:4px;';
      bg.append(bar);
      stam.append(lab, bg);
      return { root: stam, label: lab, bar, pct: -1 };
    };
    this._stamHome = make('bottom:16px;left:16px;padding:8px 12px;width:190px;', 'P1 STAMINA');
    this._stamAway = make('bottom:16px;right:16px;padding:8px 12px;width:190px;', 'P2 STAMINA');
    this._stamAway.root.style.display = 'none';
    // legacy aliases (tests / older call sites)
    this._stamLabel = this._stamHome.label;
    this._stamBar = this._stamHome.bar;
    this._stamPct = -1;
  }

  _buildPowerMeter() {
    // floating vertical bar; positioned near the controlled player every frame
    const wrap = document.createElement('div');
    wrap.className = 'hud-power';
    wrap.style.display = 'none';
    const fill = document.createElement('div');
    fill.className = 'hud-power-fill';
    wrap.append(fill);
    this.root.append(wrap);
    this._power = wrap;
    this._powerFill = fill;
    this._power01 = 0;
  }

  _buildToasts() {
    this._toasts = document.createElement('div');
    this._toasts.className = 'hud-toasts';
    this.root.append(this._toasts);
    this._lastToast = { text: '', t: -10 };
  }

  _buildGoalOverlay() {
    const goal = document.createElement('div');
    goal.className = 'hud-goal';
    goal.style.display = 'none';
    this._goalText = document.createElement('div');
    this._goalText.className = 'hud-goal-text';
    this._goalText.textContent = 'GOAL!';
    this._goalSub = document.createElement('div');
    this._goalSub.className = 'hud-goal-sub';
    goal.append(this._goalText, this._goalSub);
    this.root.append(goal);
    this._goal = goal;
    this._goalTimer = 0;
  }

  _buildKickoff() {
    this._kickoff = document.createElement('div');
    this._kickoff.style.cssText = 'position:absolute;inset:0;display:none;align-items:center;justify-content:center;pointer-events:none;';
    this._kickoffText = document.createElement('div');
    this._kickoffText.style.cssText = 'padding:14px 28px;border:1px solid rgba(255,255,255,.32);border-radius:8px;background:rgba(8,12,18,.72);font-size:clamp(28px,6vw,64px);font-weight:800;letter-spacing:7px;text-shadow:0 3px 20px #000;';
    this._kickoff.append(this._kickoffText);
    this.root.append(this._kickoff);
    this._lastKickoffText = '';
  }

  _buildPauseMenu() {
    const p = document.createElement('div');
    p.className = 'hud-overlay';
    p.style.display = 'none';

    const title = document.createElement('div');
    title.style.cssText = 'font-size:42px;letter-spacing:10px;margin-bottom:6px;';
    title.textContent = 'PAUSED';

    const btns = document.createElement('div');
    btns.style.cssText = 'display:flex;gap:12px;margin:10px 0 18px;';
    const resume = document.createElement('button');
    resume.className = 'hud-btn';
    resume.textContent = 'RESUME';
    resume.addEventListener('click', () => this.onResume?.());
    const restart = document.createElement('button');
    restart.className = 'hud-btn';
    restart.textContent = 'RESTART';
    restart.addEventListener('click', () => location.reload());
    btns.append(resume, restart);

    const list = document.createElement('div');
    list.style.cssText = 'font-size:12px;opacity:0.75;line-height:1.9;text-align:center;';
    list.innerHTML =
      'Move: WASD / Left stick &nbsp;&nbsp; Aim: Mouse / Right stick<br>' +
      'Shoot: LMB / B &nbsp;&nbsp; Pass: RMB or J / X &nbsp;&nbsp; Lob: K / Y &nbsp;&nbsp; Through: Space / A<br>' +
      'Sprint: Shift / RT &nbsp;&nbsp; Finesse: Ctrl / LT &nbsp;&nbsp; Skill: E / RB &nbsp;&nbsp; Switch: Q / LB<br>' +
      'On touch: ACCÉLÉRER, TIR, PASSE, PAUSE.<br>' +
      'Camera: broadcast automatique &nbsp;&nbsp; Pause: Esc / Start or PAUSE';

    p.append(title, btns, list);
    this.root.append(p);
    this._pause = p;
  }

  _buildGamepadUI() {
    // transient banner
    this._pad = this._panel('top:12px;right:12px;padding:8px 14px;font-size:13px;opacity:0;transition:opacity 0.3s;max-width:340px;');
    this._padTimer = 0;

    // dismissible mapping cheat sheet
    const sheet = document.createElement('div');
    sheet.className = 'hud-sheet';
    sheet.style.display = 'none';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;';
    const htitle = document.createElement('div');
    htitle.style.cssText = 'font-size:12px;letter-spacing:2px;opacity:0.8;';
    htitle.textContent = 'CONTROLLER MAPPING';
    const close = document.createElement('button');
    close.className = 'hud-btn hud-sheet-close';
    close.textContent = '✕';
    close.addEventListener('click', () => { sheet.style.display = 'none'; this._sheetTimer = 0; });
    head.append(htitle, close);
    const grid = document.createElement('div');
    grid.className = 'hud-sheet-grid';
    for (const [btn, action] of PAD_MAP) {
      const b = document.createElement('span');
      b.className = 'hud-padbtn';
      b.textContent = btn;
      const a = document.createElement('span');
      a.style.opacity = '0.85';
      a.textContent = action;
      grid.append(b, a);
    }
    sheet.append(head, grid);
    this.root.append(sheet);
    this._sheet = sheet;
    this._sheetTimer = 0;
  }

  // ---------------------------------------------------------------------------
  // Per-frame refresh
  // ---------------------------------------------------------------------------

  /**
   * @param {number} dt render-frame delta
   * @param {{match: import('../core/MatchManager.js').MatchManager,
   *          teams: {home: import('../entities/Team.js').Team, away: import('../entities/Team.js').Team}} deps
   */
  update(dt, { match, teams }) {
    const kickoffText = match.state === 'kickoff' ? `KICK-OFF ${Math.ceil(match._stateT)}` : '';
    this._kickoff.style.display = kickoffText ? 'flex' : 'none';
    if (kickoffText && kickoffText !== this._lastKickoffText) {
      this._lastKickoffText = kickoffText;
      this._kickoffText.textContent = kickoffText;
    }

    // ---- scoreboard (write only on change; avoids layout thrash) ----
    const s = match.score;
    const homeLabel = teams.home.shortName ?? teams.home.name;
    const awayLabel = teams.away.shortName ?? teams.away.name;
    const scoreStr = `${homeLabel}|${s.home}|${s.away}|${awayLabel}`;
    if (scoreStr !== this._lastScoreStr) {
      this._lastScoreStr = scoreStr;
      this._nameHome.textContent = homeLabel;
      this._nameAway.textContent = awayLabel;
      this._scoreText.textContent = `${s.home} — ${s.away}`;
      this._chipHome.style.background = this._css(teams.home.color);
      this._chipAway.style.background = this._css(teams.away.color);
    }
    const total = Math.max(0, Math.floor(match.clock));
    const clockStr = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}|${match.half}`;
    if (clockStr !== this._lastClockStr) {
      this._lastClockStr = clockStr;
      this._clock.textContent = clockStr.split('|')[0];
      this._half.textContent = match.half === 1 ? '1H' : '2H';
    }

    // ---- stamina of human-controlled players ----
    this._refreshStamina(this._stamHome, teams.home.controlled, 'P1');
    if (this._twoPlayer) {
      this._refreshStamina(this._stamAway, teams.away.controlled, 'P2');
    }

    // ---- power meter follows the player currently charging ----
    if (this._power01 > 0) {
      this._placePowerMeter(this._powerPlayer || teams.home.controlled);
    }

    // ---- fade timers ----
    if (this._goalTimer > 0) {
      this._goalTimer -= dt;
      if (this._goalTimer <= 0) this._goal.style.display = 'none';
    }
    if (this._padTimer > 0) {
      this._padTimer -= dt;
      if (this._padTimer <= 0) this._pad.style.opacity = '0';
    }
    if (this._sheetTimer > 0) {
      this._sheetTimer -= dt;
      if (this._sheetTimer <= 0) this._sheet.style.display = 'none';
    }

  }

  // ---------------------------------------------------------------------------
  // Stamina / two-player
  // ---------------------------------------------------------------------------

  /** Show/hide the P2 stamina bar (called from main when pad 2 joins/leaves). */
  setTwoPlayer(on) {
    this._twoPlayer = !!on;
    this._stamAway.root.style.display = this._twoPlayer ? 'block' : 'none';
  }

  _refreshStamina(ui, cp, prefix) {
    const pct = cp ? Math.round((cp.stamina / CFG.PLAYER.STAMINA_MAX) * 100) : 100;
    const label = cp
      ? `${prefix} — ${cp.displayName ? `${cp.displayName} ` : ''}#${cp.number}`
      : `${prefix} STAMINA`;
    if (pct !== ui.pct || label !== ui.label.textContent) {
      ui.pct = pct;
      ui.bar.style.width = `${pct}%`;
      ui.bar.style.background = pct > 55 ? '#7bd88a' : pct > 25 ? '#e2b93b' : '#e06c5a';
      ui.label.textContent = label;
    }
  }

  // ---------------------------------------------------------------------------
  // Power meter
  // ---------------------------------------------------------------------------

  _setPower(power01) {
    this._power01 = power01 > 0 ? Math.min(1, power01) : 0;
    if (this._power01 > 0) {
      this._power.style.display = 'block';
      this._powerFill.style.height = `${Math.round(this._power01 * 100)}%`;
      this._powerFill.style.background =
        this._power01 < 0.5 ? '#7bd88a' : this._power01 < 0.8 ? '#e2b93b' : '#e06c5a';
    } else {
      this._power.style.display = 'none';
      this._powerPlayer = null;
    }
  }

  /** Project the meter next to the controlled player (fallback: bottom center). */
  _placePowerMeter(cp) {
    const rig = window.__STRIKER__?.cameraRig;
    if (rig && cp) {
      rig.toScreen(cp.position, this._scr);
      if (Number.isFinite(this._scr.x) && this._scr.visible !== false) {
        this._power.style.left = `${this._scr.x + 22}px`;
        this._power.style.top = `${this._scr.y - 96}px`;
        this._power.style.bottom = 'auto';
        this._power.style.transform = 'none';
        return;
      }
    }
    // fallback: fixed bottom-center slot
    this._power.style.left = '50%';
    this._power.style.top = 'auto';
    this._power.style.bottom = '70px';
    this._power.style.transform = 'translateX(-50%)';
  }

  // ---------------------------------------------------------------------------
  // Overlays / contract API
  // ---------------------------------------------------------------------------

  /** Big animated GOAL! overlay (auto-hides with the celebration). */
  showGoal(teamName) {
    this._goalSub.textContent = teamName || '';
    this._goal.style.display = 'flex';
    // retrigger the CSS animation
    this._goalText.classList.remove('hud-goal-anim');
    void this._goalText.offsetWidth;
    this._goalText.classList.add('hud-goal-anim');
    this._goalTimer = Math.max(1, CFG.MATCH.CELEBRATION_SECS - 0.5);
  }

  /** Transient center toast (OFFSIDE / FOUL — FREE KICK / HALF TIME / ...). */
  showToast(text) {
    const now = performance.now() / 1000;
    // dedupe: the same call can arrive via an event AND a direct hud call
    if (text === this._lastToast.text && now - this._lastToast.t < 1.2) return;
    this._lastToast = { text, t: now };

    while (this._toasts.children.length >= 3) this._toasts.firstChild.remove();
    const el = document.createElement('div');
    el.className = 'hud-toast';
    el.textContent = text;
    this._toasts.append(el);
    setTimeout(() => { el.classList.add('hud-toast-out'); }, 2200);
    setTimeout(() => { el.remove(); }, 2600);
  }

  /** Pause menu on/off. */
  showPause(on) { this._pause.style.display = on ? 'flex' : 'none'; }

  /**
   * Gamepad connect/disconnect banner (+ mapping cheat sheet on connect).
   * @param {boolean} connected
   * @param {string} name
   * @param {0|1} [slot]  0 = P1 Argentina, 1 = P2 Spain
   */
  showGamepad(connected, name, slot = 0) {
    const who = slot === 1 ? 'P2 (Spain)' : 'P1 (Argentina)';
    this._pad.textContent = connected
      ? `${who} controller connected: ${name}`
      : `${who} controller disconnected: ${name}`;
    this._pad.style.opacity = '1';
    this._padTimer = connected ? 5 : 4;
    if (connected) {
      this._sheet.style.display = 'block';
      this._sheetTimer = 16; // auto-tuck away; the ✕ button dismisses sooner
    } else if (slot === 0) {
      this._sheet.style.display = 'none';
      this._sheetTimer = 0;
    }
  }

  /** #rrggbb from a numeric THREE color. */
  _css(color) { return `#${(color >>> 0).toString(16).padStart(6, '0').slice(-6)}`; }
}

export default HUD;
