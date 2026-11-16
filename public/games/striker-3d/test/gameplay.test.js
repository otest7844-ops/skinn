import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { AIController } from '../src/entities/AIController.js';
import { PlayerController } from '../src/entities/PlayerController.js';
import { Pitch } from '../src/world/Pitch.js';
import { Ball } from '../src/world/Ball.js';
import { CFG } from '../src/config.js';

test('goal-line exits use goal kicks instead of corners', () => {
  const pitch = { inGoal: () => null };
  const position = new THREE.Vector3(
    -CFG.PITCH.LENGTH / 2 - 1,
    CFG.BALL.RADIUS,
    10,
  );

  assert.deepEqual(Pitch.prototype.outInfo.call(pitch, position, 'home'), {
    kind: 'goalkick',
    team: 'home',
  });
  assert.deepEqual(Pitch.prototype.outInfo.call(pitch, position, 'away'), {
    kind: 'goalkick',
    team: 'home',
  });
});

test('a standing goalkeeper can catch a raised, fast ball', () => {
  const keeper = { role: 'GK', position: new THREE.Vector3(), team: {} };
  const ball = {
    owner: null,
    lastTouch: null,
    position: new THREE.Vector3(0, 1.5, 0),
    velocity: new THREE.Vector3(0, 0, 12),
    spin: new THREE.Vector3(),
    players: [keeper],
    _lastKicker: null,
    _repossessT: 0,
    _rumbleCooldown: 0,
    tryPossess: Ball.prototype.tryPossess,
  };

  Ball.prototype._collidePlayers.call(ball);

  assert.equal(ball.owner, keeper);
  assert.equal(ball.velocity.length(), 0);
});

test('a goalkeeper cannot automatically catch a shot above the catch-speed limit', () => {
  const keeper = { role: 'GK', position: new THREE.Vector3() };
  const ball = {
    owner: null,
    lastTouch: null,
    _lastKicker: null,
    _repossessT: 0,
    position: new THREE.Vector3(0, 1.5, 0),
    velocity: new THREE.Vector3(0, 0, CFG.AI.GK_CATCH_SPEED + 1),
    spin: new THREE.Vector3(),
  };

  assert.equal(Ball.prototype.tryPossess.call(ball, keeper), false);
  assert.equal(ball.owner, null);
});

test('a diving goalkeeper can reach a high shot beyond the standing catch range', () => {
  const keeper = {
    role: 'GK',
    isDiving: true,
    position: new THREE.Vector3(),
  };
  const ball = {
    owner: null,
    lastTouch: null,
    position: new THREE.Vector3(0, 2.1, 1.2),
    velocity: new THREE.Vector3(0, 0, 18),
    spin: new THREE.Vector3(),
    players: [keeper],
    _lastKicker: null,
    _repossessT: 0,
    _rumbleCooldown: 0,
    tryPossess: Ball.prototype.tryPossess,
  };

  Ball.prototype._collidePlayers.call(ball);

  assert.equal(ball.owner, keeper);
  assert.equal(ball.velocity.length(), 0);
});

test('pressing shoot without the ball no longer starts a tackle', () => {
  const opponent = { team: {} };
  const player = {
    position: new THREE.Vector3(),
    facing: new THREE.Vector3(1, 0, 0),
    move() {},
    playTackleAnim() {
      assert.fail('tackle animation must not be triggered');
    },
  };
  const team = { controlled: player, attacking: 1, players: [player] };
  const ball = {
    owner: opponent,
    position: new THREE.Vector3(2, 0.22, 0),
  };
  const action = { pressed: false, released: false, heldSecs: 0 };
  const state = {
    move: { x: 0, y: 0 },
    aim: { x: 1, y: 0 },
    sprint: false,
    pass: action,
    lob: action,
    shoot: { ...action, pressed: true },
    through: { pressed: false },
    switchPlayer: { pressed: false },
    skill: false,
    finesse: false,
  };
  const controller = new PlayerController(
    team,
    ball,
    { getState: () => state },
    null,
  );

  controller.update(1 / 60);

  assert.equal(ball.owner, opponent);
});

test('shots follow facing and passes aim at a teammate instead of auto-switching early', () => {
  const player = {
    position: new THREE.Vector3(),
    facing: new THREE.Vector3(1, 0, 0),
    velocity: new THREE.Vector3(),
    playKickAnim() {},
  };
  const teammate = {
    role: 'FW',
    position: new THREE.Vector3(6, 0, 2),
    velocity: new THREE.Vector3(),
  };
  const team = {
    controlled: player,
    attacking: 1,
    players: [player, teammate],
    setControlled(next) { this.controlled = next; },
  };
  let appliedDirection;
  const ball = {
    owner: player,
    position: new THREE.Vector3(),
    kick(direction) { appliedDirection = direction.clone(); },
  };
  const action = { pressed: false, released: false, heldSecs: 0 };
  const state = {
    aim: { x: -1, y: 0 },
    pass: { ...action },
    lob: { ...action },
    shoot: { ...action },
    finesse: false,
  };
  const controller = new PlayerController(team, ball, { getState: () => state }, null);

  for (const kind of ['shoot', 'pass']) {
    state.pass.heldSecs = kind === 'pass' ? 0.4 : 0;
    state.shoot.heldSecs = kind === 'shoot' ? 0.4 : 0;
    const preview = controller.getKickPreview(state);
    controller._executeKick(player, state, kind, 0.6);
    const expected = kind === 'shoot'
      ? player.facing
      : new THREE.Vector3(6, 0, 2).normalize();
    assert.ok(preview.direction.distanceTo(expected) < 1e-8, `${kind} indicator uses its actual direction`);
    assert.ok(preview.direction.distanceTo(appliedDirection) < 1e-8, `${kind} follows the indicator`);
    assert.equal(team.controlled, player, 'the passer remains controlled until possession changes');
    if (kind === 'shoot') assert.ok(preview.lob <= 0.06, 'regular shots stay low');
  }
});

test('AI shots use a direct trajectory without random curve', () => {
  const shooter = {
    position: new THREE.Vector3(25, 0, 0),
    playKickAnim() {},
  };
  let shot;
  const brain = Object.create(AIController.prototype);
  brain.team = { attacking: 1, attackGoalX: CFG.PITCH.LENGTH / 2 };
  brain.ball = {
    kick(direction, power, options) {
      shot = { direction: direction.clone(), power, options };
    },
  };

  assert.equal(brain._tryShoot(shooter), true);
  assert.equal(shot.options.lob, 0.02);
  assert.equal(shot.options.spinVec, undefined);
  assert.ok(shot.power <= CFG.KICK.SHOT_MAX);
  assert.ok(Math.abs(shot.direction.length() - 1) < 1e-8);
});

test('AI passes aim at their selected teammate without switching before receipt', () => {
  const passer = {
    role: 'MF',
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    playKickAnim() {},
  };
  const receiver = {
    role: 'FW',
    position: new THREE.Vector3(12, 0, 4),
    velocity: new THREE.Vector3(),
  };
  const team = {
    attacking: 1,
    controlled: passer,
    players: [passer, receiver],
    setControlled(next) { this.controlled = next; },
  };
  let passDirection;
  const brain = Object.create(AIController.prototype);
  brain.team = team;
  brain.opponentTeam = { players: [] };
  brain.ball = {
    position: new THREE.Vector3(0, CFG.BALL.RADIUS, 0),
    kick(direction) { passDirection = direction.clone(); },
  };
  brain._secondLastOpponentKey = () => CFG.PITCH.LENGTH / 2;

  assert.equal(brain._tryPass(passer), true);
  assert.ok(passDirection.distanceTo(new THREE.Vector3(12, 0, 4).normalize()) < 1e-8);
  assert.equal(team.controlled, passer);
});

test('pass preview follows player movement and targets its teammate, not input aim', () => {
  const facingAngle = Math.PI;
  const player = {
    position: new THREE.Vector3(),
    facing: new THREE.Vector3(1, 0, 0),
    velocity: new THREE.Vector3(),
    mesh: { rotation: { y: Math.PI / 2 } },
    move() {
      this.facing.set(0, 0, -1);
      this.mesh.rotation.y = facingAngle;
    },
  };
  const teammate = {
    role: 'FW',
    position: new THREE.Vector3(0, 0, -6),
    velocity: new THREE.Vector3(),
  };
  const team = { controlled: player, players: [player, teammate], attacking: 1 };
  const ball = { owner: player, position: new THREE.Vector3() };
  const noAction = { pressed: false, released: false, heldSecs: 0 };
  const state = {
    move: { x: 0, y: 0 },
    aim: { x: 1, y: 0 },
    sprint: false,
    finesse: false,
    skill: false,
    pass: { ...noAction, heldSecs: 0.4 },
    lob: { ...noAction },
    shoot: { ...noAction },
    through: { pressed: false },
    switchPlayer: { pressed: false },
  };
  const controller = new PlayerController(team, ball, { getState: () => state }, null);

  controller.update(1 / 60);
  const preview = controller.getKickPreview(state);

  assert.ok(player.facing.distanceTo(preview.direction) < 1e-8);
  assert.equal(player.facing.x, 0);
  assert.equal(player.mesh.rotation.y, facingAngle);
});

test('goalkeeper reacts and dives when the predicted crossing is out of reach', () => {
  const points = [
    new THREE.Vector3(-52.5, 1.2, 1.2),
    new THREE.Vector3(-52.8, 1.1, 1.5),
  ];
  const keeper = {
    position: new THREE.Vector3(-50, 0, 0),
    velocity: new THREE.Vector3(),
    move(direction, _sprint, _dt, maxSpeed) {
      this.lastMove = { x: direction.x, z: direction.y, maxSpeed };
    },
    playDive(side) { this.diveSide = side; },
  };
  const ball = {
    velocity: new THREE.Vector3(-22, 0, 2),
    spin: new THREE.Vector3(),
    predictionPoints: points,
    predictTrajectory(_velocity, _spin, sampleEvery) {
      this.sampleEvery = sampleEvery;
      return points.length;
    },
  };
  const brain = Object.create(AIController.prototype);
  brain.team = { attacking: 1, ownGoalX: -CFG.PITCH.LENGTH / 2 };
  brain.ball = ball;
  brain._looseT = 0.5;

  assert.equal(brain._predictGoalThreat(keeper, 1 / 60), true);
  assert.equal(ball.sampleEvery, 1, 'goalkeeper uses frame-by-frame trajectory samples');
  assert.notEqual(keeper.lastMove.x, 0);
  assert.ok(keeper.lastMove.maxSpeed <= CFG.AI.GK_MOVE_SPEED);
  assert.equal(keeper.diveSide, 1);
});

test('goalkeeper does not anticipate before reaction time or chase wide shots', () => {
  const crossing = [
    new THREE.Vector3(-52.5, 1, 1),
    new THREE.Vector3(-52.8, 1, 1),
  ];
  const makeKeeper = () => ({
    position: new THREE.Vector3(-50, 0, 0),
    velocity: new THREE.Vector3(),
    move(direction) {
      this.lastMove = { x: direction.x, z: direction.y };
    },
  });
  const makeBrain = (points, looseT) => {
    const brain = Object.create(AIController.prototype);
    brain.team = { attacking: 1, ownGoalX: -CFG.PITCH.LENGTH / 2 };
    brain.ball = {
      velocity: new THREE.Vector3(-22, 0, 0),
      spin: new THREE.Vector3(),
      predictionPoints: points,
      predictTrajectory() { return points.length; },
    };
    brain._looseT = looseT;
    return brain;
  };

  const reactingKeeper = makeKeeper();
  assert.equal(makeBrain(crossing, CFG.AI.GK_REACTION / 2)
    ._predictGoalThreat(reactingKeeper, 1 / 60), true);
  assert.deepEqual(reactingKeeper.lastMove, { x: 0, z: 0 });

  const wideShot = [
    new THREE.Vector3(-52.5, 1, 3.6),
    new THREE.Vector3(-52.8, 1, 3.6),
  ];
  const idleKeeper = makeKeeper();
  assert.equal(makeBrain(wideShot, 1)
    ._predictGoalThreat(idleKeeper, 1 / 60), false);
  assert.equal(idleKeeper.lastMove, undefined);
});

test('AI movement gives nearby teammates space', () => {
  let movement;
  const player = {
    position: new THREE.Vector3(0, 0, 0),
    squadIndex: 1,
    move: (direction) => {
      movement = { x: direction.x, z: direction.y };
    },
  };
  const teammate = {
    position: new THREE.Vector3(0.5, 0, 0.2),
    squadIndex: 2,
  };
  const brain = Object.create(AIController.prototype);
  brain.team = { players: [player, teammate] };

  brain._moveToward(player, 10, 0, 1, false, 1 / 60);

  assert.ok(movement.z < 0);
});
