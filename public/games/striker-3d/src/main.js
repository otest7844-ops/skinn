/**
 * main.js — bootstrap + game loop (SPEC §2.14).
 *
 * - renderer: WebGLRenderer antialias, PCFSoft shadow map, sRGB output;
 * - scene/camera + all modules; ARGENTINA (home, user team) attacks +x,
 *   SPAIN (away) attacks -x — fixture data in entities/teams.js;
 * - the shared GLB player template is awaited (top-level) BEFORE teams are
 *   built; on load failure Player.js falls back to procedural visuals;
 * - controlled player starts as the home FW (nearest the kickoff spot);
 * - local 2P: pad 0 (+ keyboard) drives home, pad 1 drives away; second pad
 *   connect/disconnect toggles Spain human control vs full AI;
 * - fixed timestep: STEP = 1/120, max 5 steps per frame (spiral guard);
 *   input.update() runs once per rAF — that call IS both the render-frame
 *   poll and the "start of each fixed-step batch" poll (calling it again
 *   inside the batch would eat edge-triggered presses);
 * - fixed-step order (SPEC): controllers -> AI -> ball -> matchManager;
 *   camera/HUD update on the render frame;
 * - rumble: events 'rumble' -> input.vibrate; 'goal' -> CFG.INPUT.RUMBLE_GOAL
 *   (collision rumble is emitted by Ball directly);
 * - pause: input.onPausePressed -> matchManager.pause()/resume() + hud.showPause;
 * - one broadcast camera with a tighter framing;
 * - window resize handler; boot splash removal after first frame.
 */
import * as THREE from 'three';
import { CFG } from './config.js';
import { events } from './core/events.js';
import { CameraRig } from './core/CameraRig.js';
import { MatchManager } from './core/MatchManager.js';
import { InputManager } from './input/InputManager.js';
import { Pitch } from './world/Pitch.js';
import { Stadium } from './world/Stadium.js';
import { Ball } from './world/Ball.js';
import { Team } from './entities/Team.js';
import { ARGENTINA, SPAIN } from './entities/teams.js';
import { loadPlayerModel } from './entities/PlayerModel.js';
import { PlayerController } from './entities/PlayerController.js';
import { AIController } from './entities/AIController.js';
import { HUD } from './ui/HUD.js';
import { AudioManager } from './audio/AudioManager.js';

const query = new URLSearchParams(location.search);
const multiplayerMode = query.get('mode') === 'multiplayer';
const localSlot = Number(query.get('slot')) === 1 ? 1 : 0;
const roomSeed = query.get('room') || '';
if (multiplayerMode && roomSeed) {
  let seed = Array.from(roomSeed).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0x5f3759df);
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

// ---------------------------------------------------------------------------
// Renderer / scene / camera
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x172232, 150, 360);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 600);

// ---------------------------------------------------------------------------
// Modules
// ---------------------------------------------------------------------------
const stadium = new Stadium(scene);
const pitch = new Pitch(scene);
const ball = new Ball(scene);

// GLB player template must be ready before Player constructors run (the boot
// splash stays up until the first rendered frame). Failure => capsule fallback.
await loadPlayerModel().catch((e) => console.warn('player.glb failed to load — using procedural players', e));

const home = new Team(scene, { ...ARGENTINA, attacking: +1 });
const away = new Team(scene, { ...SPAIN, attacking: -1 });
home.opponent = away;
away.opponent = home;
home.attachBall(ball);
away.attachBall(ball);
ball.pitch = pitch;
ball.players = [...home.players, ...away.players];

const input = new InputManager(renderer.domElement, { localSlot: multiplayerMode ? localSlot : null });
const cameraRig = new CameraRig(camera);
const hud = new HUD(document.getElementById('hud'));
const audio = new AudioManager(); // subscribes to sfx/goal itself; silent until a gesture
const clickFeedback = (event) => {
  const source = event.target;
  const target = source instanceof Element ? source.closest('button, a, [role="button"], input[type="button"], input[type="submit"], summary') : null;
  if (!target || target.matches(':disabled') || target.getAttribute('aria-disabled') === 'true') return;
  target.classList.remove('interface-click-feedback');
  void target.offsetWidth;
  target.classList.add('interface-click-feedback');
  audio.playUiClick();
};
document.addEventListener('pointerdown', clickFeedback, true);
document.addEventListener('click', (event) => {
  if (event.detail === 0) clickFeedback(event);
}, true);
const playerController = new PlayerController(home, ball, input, cameraRig, { slot: 0 });
const awayController = new PlayerController(away, ball, input, cameraRig, { slot: 1 });
const aiHome = new AIController(home, ball, away);
const aiAway = new AIController(away, ball, home);
const matchManager = new MatchManager({ teams: { home, away }, ball, hud, pitch });

// controlled player starts as the home FW (last in the squad = nearest kickoff)
home.setControlled(home.players[home.players.length - 1]);
if (multiplayerMode) {
  away.setControlled(away.players[away.players.length - 1]);
  for (const team of [home, away]) {
    const human = team.controlled;
    const humanIndex = team.players.indexOf(human);
    for (const player of team.players) {
      if (player !== human) scene.remove(player.mesh);
    }
    team.players = [human];
    team.formation = [team.formation[humanIndex]];
  }
  ball.players = [home.controlled, away.controlled];
}
const trajectoryIndicator = new THREE.Group();
const trajectoryRing = new THREE.Mesh(
  new THREE.RingGeometry(1.9, 2.02, 64),
  new THREE.MeshBasicMaterial({
    color: 0x42f2d0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  }),
);
trajectoryRing.rotation.x = -Math.PI / 2;
trajectoryRing.position.y = 0.045;
trajectoryRing.renderOrder = 10;
const trajectoryHeadGeometry = new THREE.BufferGeometry();
trajectoryHeadGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
  0, 0.06, 2.48,
  -0.38, 0.06, 1.78,
  0.38, 0.06, 1.78,
], 3));
trajectoryHeadGeometry.computeVertexNormals();
const trajectoryHead = new THREE.Mesh(
  trajectoryHeadGeometry,
  new THREE.MeshBasicMaterial({
    color: 0x42f2d0,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
);
trajectoryHead.renderOrder = 10;
trajectoryIndicator.add(trajectoryRing, trajectoryHead);
trajectoryIndicator.visible = false;
scene.add(trajectoryIndicator);
const trajectoryPathPositions = new Float32Array(64 * 3);
const trajectoryPathGeometry = new THREE.BufferGeometry();
const trajectoryPathAttribute = new THREE.BufferAttribute(trajectoryPathPositions, 3);
trajectoryPathAttribute.setUsage(THREE.DynamicDrawUsage);
trajectoryPathGeometry.setAttribute('position', trajectoryPathAttribute);
trajectoryPathGeometry.setDrawRange(0, 0);
const trajectoryPath = new THREE.Line(
  trajectoryPathGeometry,
  new THREE.LineBasicMaterial({
    color: 0x42f2d0,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  }),
);
trajectoryPath.frustumCulled = false;
scene.add(trajectoryPath);
const trajectoryTip = new THREE.Mesh(
  new THREE.ConeGeometry(0.18, 0.55, 8),
  new THREE.MeshBasicMaterial({ color: 0x42f2d0, depthWrite: false }),
);
scene.add(trajectoryTip);
const trajectoryVelocity = new THREE.Vector3();
const trajectoryTangent = new THREE.Vector3();
const trajectoryUp = new THREE.Vector3(0, 1, 0);
const localTeam = multiplayerMode && localSlot === 1 ? away : home;
const teamChoices = { ARGENTINA, SPAIN };
const teamSelect = document.getElementById('team-select');
const teamStatus = document.getElementById('team-select-status');
const confirmTeams = document.getElementById('team-select-confirm');
const homeSelect = document.getElementById('home-team');
const awaySelect = document.getElementById('away-team');
const playerSelect = document.getElementById('player-team');
const lineupTitle = document.getElementById('lineup-title');
const lineupPlayers = document.getElementById('lineup-players');
let gameReady = false;
let networkTeamSelections = [null, null];

function updateLineupPreview(teamId) {
  const team = teamChoices[teamId] ?? ARGENTINA;
  const squad = multiplayerMode ? team.squad.slice(-1) : team.squad;
  const color = `#${team.color.toString(16).padStart(6, '0')}`;
  lineupTitle.textContent = `${team.name}  ·  ${squad.length} JOUEUR${squad.length === 1 ? '' : 'S'}`;
  lineupTitle.style.borderLeftColor = color;
  lineupPlayers.replaceChildren();

  const rolePositions = multiplayerMode
    ? { FW: [[50, 50]] }
    : {
      GK: [[50, 84]],
      DF: [[32, 66], [68, 66]],
      MF: [[19, 47], [50, 50], [81, 47]],
      FW: [[50, 23]],
    };
  const roleIndexes = { GK: 0, DF: 0, MF: 0, FW: 0 };
  squad.forEach((player, index) => {
    const position = rolePositions[player.role][roleIndexes[player.role]++];
    const card = document.createElement('div');
    card.className = 'lineup-player';
    card.style.left = `${position[0]}%`;
    card.style.top = `${position[1]}%`;

    const kitMarker = document.createElement('span');
    kitMarker.style.background = color;
    const rating = document.createElement('strong');
    rating.textContent = String(69 + (index * 7 % 10));
    const playerName = document.createElement('small');
    playerName.textContent = player.name;
    const role = document.createElement('em');
    role.textContent = `${player.num} · ${player.role}`;
    card.append(kitMarker, rating, playerName, role);
    lineupPlayers.append(card);
  });
}

function applyTeamChoices(homeId, awayId) {
  const homeChoice = teamChoices[homeId] ? homeId : 'ARGENTINA';
  const awayChoice = teamChoices[awayId] ? awayId : 'SPAIN';
  home.setKit(teamChoices[homeChoice]);
  away.setKit(teamChoices[awayChoice]);
}

updateLineupPreview(homeSelect.value);
homeSelect.addEventListener('change', () => updateLineupPreview(homeSelect.value));
playerSelect.addEventListener('change', () => updateLineupPreview(playerSelect.value));

function beginMatch() {
  if (teamSelect) teamSelect.style.display = 'none';
  gameReady = true;
}

if (multiplayerMode) {
  teamSelect.classList.add('is-multiplayer');
  document.getElementById('home-team-field').style.display = 'none';
  document.getElementById('away-team-field').style.display = 'none';
  document.getElementById('player-team-field').style.display = 'grid';
  document.getElementById('team-select-title').textContent = `JOUEUR ${localSlot + 1} — CHOISISSEZ VOTRE ÉQUIPE`;
  document.getElementById('team-select-description').textContent =
    'Chaque joueur confirme son équipe. Le match commence dès que les deux sélections sont validées.';
  confirmTeams.textContent = 'CONFIRMER MON ÉQUIPE';
  playerSelect.value = localSlot === 0 ? 'ARGENTINA' : 'SPAIN';
  updateLineupPreview(playerSelect.value);
  confirmTeams.addEventListener('click', () => {
    confirmTeams.disabled = true;
    confirmTeams.textContent = 'ÉQUIPE CONFIRMÉE';
    teamStatus.textContent = 'En attente de la sélection de l’autre joueur…';
    window.parent.postMessage({
      channel: 'chicago-striker',
      type: 'team-select',
      team: playerSelect.value,
    }, location.origin);
  });
} else {
  teamSelect.classList.add('is-solo');
  confirmTeams.addEventListener('click', () => {
    if (homeSelect.value === awaySelect.value) {
      teamStatus.textContent = 'Choisissez deux équipes différentes.';
      return;
    }
    applyTeamChoices(homeSelect.value, awaySelect.value);
    beginMatch();
  });
}

const touchRoot = document.getElementById('touch-controls');
if (touchRoot && matchMedia('(pointer: coarse), (max-width: 700px)').matches) {
  const touchState = {
    move: { x: 0, y: 0 },
    aim: { x: localTeam.attacking, y: 0 },
    pass: false,
    lob: false,
    shoot: false,
    through: false,
    sprint: false,
    finesse: false,
    skill: false,
    pause: false,
  };
  input.setTouchInput(touchState);
  const stick = document.getElementById('touch-stick');
  const knob = document.getElementById('touch-knob');
  let stickPointer = null;
  const actionTimers = new Map();
  const minimumTapDuration = 80;
  const setTouchAction = (action, enabled) => {
    if (action === 'accelerate') touchState.sprint = enabled;
    else touchState[action] = enabled;
  };
  const moveStick = (event) => {
    const bounds = stick.getBoundingClientRect();
    const radius = bounds.width * 0.34;
    const dx = event.clientX - (bounds.left + bounds.width / 2);
    const dy = event.clientY - (bounds.top + bounds.height / 2);
    const length = Math.hypot(dx, dy);
    const scale = length > radius ? radius / length : 1;
    touchState.move.x = dx * scale / radius;
    touchState.move.y = -dy * scale / radius;
    knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
  };
  stick.addEventListener('pointerdown', (event) => {
    stickPointer = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    moveStick(event);
  });
  stick.addEventListener('pointermove', (event) => {
    if (stickPointer === event.pointerId) moveStick(event);
  });
  const releaseStick = (event) => {
    if (stickPointer !== event.pointerId) return;
    stickPointer = null;
    touchState.move.x = 0;
    touchState.move.y = 0;
    knob.style.transform = '';
  };
  stick.addEventListener('pointerup', releaseStick);
  stick.addEventListener('pointercancel', releaseStick);
  touchRoot.querySelectorAll('button[data-action]').forEach((button) => {
    const action = button.dataset.action;
    if (!['pass', 'shoot', 'accelerate', 'pause'].includes(action)) return;
    let lastPointerActionAt = Number.NEGATIVE_INFINITY;
    let pointerDownAt = 0;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      lastPointerActionAt = performance.now();
      pointerDownAt = lastPointerActionAt;
      clearTimeout(actionTimers.get(action));
      actionTimers.delete(action);
      button.setPointerCapture(event.pointerId);
      setTouchAction(action, true);
    });
    const release = () => {
      const remaining = Math.max(0, minimumTapDuration - (performance.now() - pointerDownAt));
      clearTimeout(actionTimers.get(action));
      actionTimers.set(action, setTimeout(() => {
        setTouchAction(action, false);
        actionTimers.delete(action);
      }, remaining));
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('click', () => {
      if (performance.now() - lastPointerActionAt < 500) return;
      setTouchAction(action, true);
      clearTimeout(actionTimers.get(action));
      actionTimers.set(action, setTimeout(() => {
        setTouchAction(action, false);
        actionTimers.delete(action);
      }, 120));
    });
  });
}

/** Enable/disable Spain human control when P2 pad connects/disconnects. */
function syncAwayHuman(enabled) {
  if (multiplayerMode) return;
  if (enabled) {
    if (!away.controlled) {
      away.setControlled(away.players[away.players.length - 1]);
    }
  } else {
    away.clearControlled();
  }
  hud.setTwoPlayer(enabled);
}

// ---------------------------------------------------------------------------
// Cross-module wiring (events + callbacks)
// ---------------------------------------------------------------------------

// mouse aim reference = P1 controlled player's screen position
const _screenRef = { x: innerWidth / 2, y: innerHeight / 2 };
input.aimRefProvider = () => {
  const p = localTeam.controlled;
  if (!p) return _screenRef;
  return cameraRig.toScreen(p.position, _screenRef);
};

// 'behind' camera follows the home (P1) controlled player
events.on('controlledPlayerChanged', ({ player, team }) => {
  if (team === localTeam && player) cameraRig.player = player;
});
cameraRig.player = localTeam.controlled;

// rumble: event bus -> gamepad haptics; goal rumble per CFG
events.on('rumble', ({ strong, weak, ms }) => input.vibrate(strong, weak, ms));
events.on('goal', () => {
  const r = CFG.INPUT.RUMBLE_GOAL;
  events.emit('rumble', { strong: r[0], weak: r[1], ms: r[2] });
});

// brief AI freeze on every kickoff restart
events.on('kickoff', () => {
  aiHome.freeze(CFG.MATCH.KICKOFF_FREEZE);
  aiAway.freeze(CFG.MATCH.KICKOFF_FREEZE);
});

// gamepad connection banner + P2 join/leave
input.onGamepadChange = (connected, name, slot) => {
  hud.showGamepad(connected, name, slot);
  if (!multiplayerMode && slot === 1) syncAwayHuman(connected);
};

// Pads already plugged in before listeners bound (gamepadconnected can fire early).
input.update();
for (let slot = 0; slot < 2; slot++) {
  if (!input.hasPad(slot)) continue;
  const name = input.padName(slot) || 'Gamepad';
  hud.showGamepad(true, name, slot);
  if (!multiplayerMode && slot === 1) syncAwayHuman(true);
}

if (multiplayerMode && window.parent !== window) {
  let lastInputAt = 0;
  let lastFinished = false;
  const remoteSlot = 1 - localSlot;
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    const message = event.data;
    if (!message || message.channel !== 'chicago-striker') return;
    if (message.type === 'input') input.setRemoteInput(remoteSlot, message.input);
    if (message.type === 'teams' && Array.isArray(message.teamSelections)) {
      networkTeamSelections = message.teamSelections.slice(0, 2);
      applyTeamChoices(networkTeamSelections[0], networkTeamSelections[1]);
      updateLineupPreview(networkTeamSelections[localSlot] || playerSelect.value);
      if (networkTeamSelections.every((id) => typeof id === 'string' && teamChoices[id])) {
        teamStatus.textContent = 'Les deux équipes sont prêtes. Coup d’envoi imminent…';
        beginMatch();
      } else if (networkTeamSelections[localSlot]) {
        confirmTeams.disabled = true;
        confirmTeams.textContent = 'ÉQUIPE CONFIRMÉE';
        teamStatus.textContent = 'En attente de la sélection de l’autre joueur…';
      }
    }
    if (message.type === 'room-phase') {
      if (message.phase === 'paused' && matchManager.state !== 'paused') matchManager.pause();
      if (message.phase === 'running' && matchManager.state === 'paused') matchManager.resume();
    }
  });
  window.setInterval(() => {
    const now = performance.now();
    const state = input.getState(localSlot);
    const edge = state.pass.pressed || state.pass.released || state.lob.pressed || state.lob.released
      || state.shoot.pressed || state.shoot.released || state.through.pressed
      || state.switchPlayer.pressed || state.pause.pressed;
    if (edge || now - lastInputAt >= 50) {
      lastInputAt = now;
      window.parent.postMessage({
        channel: 'chicago-striker',
        type: 'input',
        input: JSON.parse(JSON.stringify(state)),
      }, location.origin);
    }
    if (!lastFinished && matchManager.state === 'fulltime') {
      lastFinished = true;
      window.parent.postMessage({
        channel: 'chicago-striker',
        type: 'finished',
        scores: [matchManager.score.home, matchManager.score.away],
      }, location.origin);
    }
  }, 16);
}

// pause toggle (Esc/Enter/Start edge) + pause-overlay Resume button
function togglePause() {
  if (matchManager.state === 'paused') matchManager.resume();
  else matchManager.pause();
  hud.showPause(matchManager.state === 'paused');
}
input.onPausePressed = togglePause;
hud.onResume = togglePause;

// keep HUD scoreboard names in sync if teams are ever renamed
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------------------
// Game loop: fixed timestep physics, per-frame camera/HUD
// ---------------------------------------------------------------------------
const STEP = 1 / 120;
const MAX_STEPS = 5;
let acc = 0;
let last = performance.now();
let booted = false;

/** One fixed physics step (SPEC §2.14 update order). */
function step(dt) {
  if (matchManager.state !== 'kickoff') {
    playerController.update(dt);
    awayController.update(dt);
    if (!multiplayerMode) {
      aiHome.update(dt);
      aiAway.update(dt);
    }
  }
  ball.update(dt);
  matchManager.update(dt);
}

/** Player spread 0..1 across the pitch (drives broadcast zoom). */
let spread = 0.5;
function computeSpread() {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of ball.players) {
    if (p.position.x < minX) minX = p.position.x;
    if (p.position.x > maxX) maxX = p.position.x;
    if (p.position.z < minZ) minZ = p.position.z;
    if (p.position.z > maxZ) maxZ = p.position.z;
  }
  const sx = (maxX - minX) / CFG.PITCH.LENGTH;
  const sz = (maxZ - minZ) / CFG.PITCH.WIDTH;
  spread = Math.min(1, Math.max(sx, sz));
}

function updateTrajectoryArrow() {
  const owner = ball.owner;
  if (!owner || owner.team.controlled !== owner) {
    trajectoryIndicator.visible = false;
    trajectoryPath.visible = false;
    trajectoryTip.visible = false;
    return;
  }
  const isHome = owner.team === home;
  const controller = isHome ? playerController : awayController;
  const preview = controller.getKickPreview(input.getState(isHome ? 0 : 1));
  if (!preview) {
    trajectoryIndicator.visible = false;
    trajectoryPath.visible = false;
    trajectoryTip.visible = false;
    return;
  }
  const color = preview.kind === 'lob' ? 0x70d9ff : 0x42f2d0;
  trajectoryIndicator.position.set(owner.position.x, 0, owner.position.z);
  trajectoryIndicator.rotation.y = Math.atan2(preview.direction.x, preview.direction.z);
  trajectoryRing.material.color.setHex(color);
  trajectoryHead.material.color.setHex(color);
  trajectoryIndicator.visible = true;

  trajectoryVelocity.copy(preview.direction).multiplyScalar(preview.power);
  trajectoryVelocity.y = preview.power * preview.lob;
  const pointCount = Math.min(
    trajectoryPathAttribute.count,
    ball.predictTrajectory(trajectoryVelocity, preview.spin, 6),
  );
  trajectoryPathGeometry.setDrawRange(0, pointCount);
  for (let i = 0; i < pointCount; i++) {
    const point = ball.predictionPoints[i];
    trajectoryPathAttribute.setXYZ(i, point.x, point.y + 0.08, point.z);
  }
  trajectoryPathAttribute.needsUpdate = true;
  trajectoryPath.material.color.setHex(color);
  trajectoryTip.material.color.setHex(color);
  trajectoryPath.visible = pointCount > 1;
  trajectoryTip.visible = pointCount > 1;
  if (pointCount > 1) {
    const previous = ball.predictionPoints[pointCount - 2];
    const last = ball.predictionPoints[pointCount - 1];
    trajectoryTangent.subVectors(last, previous);
    if (trajectoryTangent.lengthSq() < 1e-4) trajectoryTangent.copy(preview.direction);
    trajectoryTangent.normalize();
    trajectoryTip.position.copy(last);
    trajectoryTip.position.y += 0.08;
    trajectoryTip.quaternion.setFromUnitVectors(trajectoryUp, trajectoryTangent);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25; // tab-switch clamp

  // Poll input once per rAF: covers the render frame AND the step batch.
  input.update();

  if (gameReady && matchManager.state !== 'paused') {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < MAX_STEPS) {
      step(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS) acc = 0; // spiral-of-death guard

    // procedural animation is visual: advance on the render frame
    for (const p of ball.players) p.updateAnim(dt);
    pitch.update(dt); // net pulse decay
  }

  computeSpread();
  updateTrajectoryArrow();
  const halfL = CFG.PITCH.LENGTH / 2;
  const nearGoal = halfL - Math.abs(ball.position.x) < CFG.CAM.GOAL_ZOOM_RADIUS;
  cameraRig.update(dt, ball.position, spread, nearGoal);
  hud.update(dt, { match: matchManager, teams: { home, away } });
  renderer.render(scene, camera);

  if (!booted) {
    booted = true;
    document.getElementById('boot-splash')?.remove();
  }
}

requestAnimationFrame(frame);

// Dev/debug handle (used by smoke tests; harmless in production).
window.__STRIKER__ = {
  scene, camera, renderer, ball, home, away, matchManager, input, cameraRig, hud, events,
  playerController, awayController, aiHome, aiAway, step,
};
