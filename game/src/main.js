// Crack the Ice, Sweep the Line — match flow and input.
// You are PINK. Heavy takeouts fracture the sheet; the groove that remains
// bends every later stone that crosses it, unless you spend a sweep to
// hold the line. Eight ends, eight stones a side, ice rotating every
// two ends through all four sheets.

import {
  W, H, HACK, HOUSE, HOG_X, ENDS, STONES_PER_END, SWEEPS_PER_END,
  iceForEnd, mulberry, clamp,
} from './config.js';
import {
  makeStone, makeCrack, stepWorld, anyMoving, forecast, scoreEnd, speedOf,
} from './physics.js';
import { chooseThrow } from './ai.js';
import { draw } from './render.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const rng = mulberry(Number(params.get('seed') || 7));

const state = {
  phase: 'title',
  end: 1,
  ice: iceForEnd(1),
  stones: [],
  cracks: [],
  score: { pink: 0, blue: 0 },
  hammer: 'blue',
  turn: 'pink',
  thrown: { pink: 0, blue: 0 },
  sweeps: { pink: SWEEPS_PER_END, blue: SWEEPS_PER_END },
  aim: { angle: 0, power: 330, spin: 1, charging: false, chargeDir: 1 },
  movingStone: null,
  sweepingNow: false,
  sweepHeld: false,
  sweepTime: 0,
  forecasts: [],
  particles: [],
  banner: '',
  message: 'Heavy takeouts crack the ice. Sweep to hold your line.',
  stats: { cracks: 0, sweeps: 0 },
  timer: 0,
};

function world() {
  return { stones: state.stones, cracks: state.cracks, ice: state.ice };
}

function resetEnd() {
  state.stones = [];
  state.cracks = [];
  state.thrown = { pink: 0, blue: 0 };
  state.sweeps = { pink: SWEEPS_PER_END, blue: SWEEPS_PER_END };
  state.ice = iceForEnd(state.end);
  state.turn = state.hammer === 'pink' ? 'blue' : 'pink';
  state.movingStone = null;
  state.forecasts = [];
  beginTurn();
}

function beginTurn() {
  if (state.thrown.pink >= STONES_PER_END && state.thrown.blue >= STONES_PER_END) {
    finishEnd();
    return;
  }
  state.banner = '';
  if (state.turn === 'pink') {
    state.phase = 'aim';
    state.aim.power = 330;
    state.aim.charging = false;
    state.message = state.cracks.length
      ? 'The crack bends stones that cross it. Aim around it — or sweep through.'
      : 'Aim with the mouse. Hold to charge: past CRACK weight, takeouts fracture the ice.';
    updateAimForecast();
  } else {
    state.phase = 'aiWait';
    state.timer = 0.85;
    state.message = 'BLUE is reading the ice…';
    state.forecasts = [];
  }
}

function throwStone(team, angle, power, spin) {
  const s = makeStone(team, HACK.x, HACK.y);
  s.vx = Math.cos(angle) * power;
  s.vy = Math.sin(angle) * power;
  s.spin = spin;
  s.moving = true;
  state.stones.push(s);
  state.thrown[team]++;
  state.movingStone = s;
  state.phase = 'sliding';
  state.forecasts = [];
  state.sweepTime = 0;
  sfx.release();
  state.message = team === 'pink'
    ? 'Hold S or the mouse to sweep — sweeping holds the line through a crack.'
    : 'BLUE slides…';
}

function updateAimForecast() {
  const ghost = makeStone('pink', HACK.x, HACK.y);
  ghost.vx = Math.cos(state.aim.angle) * state.aim.power;
  ghost.vy = Math.sin(state.aim.angle) * state.aim.power;
  ghost.spin = state.aim.spin;
  ghost.moving = true;
  state.forecasts = [{
    pts: forecast(world(), ghost, false),
    color: '#ff5f9e', chipFill: '#c72c6b', dashed: true, active: true,
  }];
}

function burst(x, y, color, n, spread) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const v = 40 + rng() * spread;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 1.6 + rng() * 3.2, life: 0.7 + rng() * 0.6, color,
    });
  }
}

function finishThrow() {
  const s = state.movingStone;
  state.movingStone = null;
  state.sweepingNow = false;
  if (s && !s.touched && s.x < HOG_X) {
    s.dead = true;
    state.banner = 'HOGGED — STONE REMOVED';
    state.message = 'A stone that stops short of the hog line comes off.';
  }
  state.turn = state.turn === 'pink' ? 'blue' : 'pink';
  state.phase = 'pause';
  state.timer = state.banner ? 1.5 : 0.55;
}

function finishEnd() {
  const { team, points } = scoreEnd(state.stones);
  if (team) {
    state.score[team] += points;
    state.banner = `${team.toUpperCase()} SCORES ${points}`;
    state.hammer = team === 'pink' ? 'blue' : 'pink';
    sfx.score();
  } else {
    state.banner = 'BLANK END — HAMMER STAYS';
  }
  state.phase = 'endBanner';
  state.timer = 2.4;
  state.forecasts = [];
}

function nextEnd() {
  if (state.end >= ENDS && state.score.pink !== state.score.blue) {
    state.phase = 'final';
    state.banner = '';
    state.message = 'Match over. Press R for a rematch.';
    return;
  }
  state.end++;
  if (state.end > ENDS) state.message = 'Tied — extra end decides it.';
  resetEnd();
  if (state.end <= ENDS) {
    state.message = `${state.ice.name} this end — ${state.ice.note}.`;
  }
}

function aiSweeping() {
  const s = state.movingStone;
  if (!s || s.team !== 'blue' || state.sweeps.blue <= 0) return false;
  // The AI sweeps when its stone is about to cross a crack or looks short.
  const nearCrack = state.cracks.some(
    (c) => Math.hypot(s.x - (c.x1 + c.x2) / 2, s.y - (c.y1 + c.y2) / 2) < 190,
  );
  const short = speedOf(s) < 150 && s.x < HOUSE.x - 220;
  return nearCrack || short;
}

function update(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92; p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (state.phase === 'aim' && state.aim.charging) {
    state.aim.power += state.aim.chargeDir * dt * 430;
    if (state.aim.power > 720) { state.aim.power = 720; state.aim.chargeDir = -1; }
    if (state.aim.power < 210) { state.aim.power = 210; state.aim.chargeDir = 1; }
    updateAimForecast();
  }

  if (state.phase === 'aiWait') {
    state.timer -= dt;
    if (state.timer <= 0) {
      const left = STONES_PER_END - state.thrown.blue;
      const choice = chooseThrow(world(), 'blue', rng, left);
      state.message = `BLUE calls ${choice.kind.toUpperCase()}…`;
      throwStone('blue', choice.angle, choice.power, choice.spin);
    }
  }

  if (state.phase === 'sliding') {
    const s = state.movingStone;
    let sweeping = null;
    if (s && s.team === 'pink' && state.sweepHeld && state.sweeps.pink > 0) {
      sweeping = 'pink';
    } else if (aiSweeping()) {
      sweeping = 'blue';
    }
    if (sweeping) {
      state.sweepTime += dt;
      if (state.sweepTime > 1.5) {
        state.sweeps[sweeping]--;
        if (sweeping === 'pink') state.stats.sweeps++;
        state.sweepTime = 0;
        if (state.sweeps[sweeping] <= 0) sweeping = null;
      }
      if (Math.random() < dt * 6) sfx.sweep();
    }
    state.sweepingNow = Boolean(sweeping);
    const events = stepWorld(world(), dt, sweeping);
    for (const e of events) {
      if (e.type === 'hit') { sfx.hit(e.impulse); burst(e.x, e.y, '#ffffff', 8, 130); }
      if (e.type === 'crack') {
        sfx.crack();
        state.stats.cracks++;
        burst(e.x, e.y, '#7feaff', 34, 260);
        state.banner = 'CRACKED ICE!';
        state.message = 'That groove stays all end — later stones bend on it. Sweep to hold the line.';
      }
      if (e.type === 'deflect') sfx.deflect();
    }
    for (const stone of state.stones) {
      if (stone.moving && !stone.dead) {
        stone.trail.push({ x: stone.x, y: stone.y, swept: sweeping === stone.team });
        if (stone.trail.length > 130) stone.trail.shift();
      }
    }
    if (!anyMoving(state.stones)) finishThrow();
  }

  if (state.phase === 'pause') {
    state.timer -= dt;
    if (state.timer <= 0) beginTurn();
  }
  if (state.phase === 'endBanner') {
    state.timer -= dt;
    if (state.timer <= 0) nextEnd();
  }
}

// ---------- input ----------

function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (W / r.width),
    y: (e.clientY - r.top) * (H / r.height),
  };
}

canvas.addEventListener('mousemove', (e) => {
  if (state.phase !== 'aim' || state.aim.charging) return;
  const p = toGame(e);
  state.aim.angle = clamp(Math.atan2(p.y - HACK.y, Math.max(60, p.x - HACK.x)), -0.34, 0.34);
  updateAimForecast();
});

canvas.addEventListener('mousedown', () => {
  if (state.phase === 'title') { resetEnd(); return; }
  if (state.phase === 'aim') {
    state.aim.charging = true;
    state.aim.power = 210;
    state.aim.chargeDir = 1;
  } else if (state.phase === 'sliding') {
    state.sweepHeld = true;
  }
});
window.addEventListener('mouseup', () => {
  state.sweepHeld = false;
  if (state.phase === 'aim' && state.aim.charging) {
    state.aim.charging = false;
    throwStone('pink', state.aim.angle, state.aim.power, state.aim.spin);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    if (state.phase === 'title') resetEnd();
    else if (state.phase === 'aim' && !state.aim.charging) {
      state.aim.charging = true;
      state.aim.power = 210;
      state.aim.chargeDir = 1;
    }
  }
  if (e.code === 'KeyS') state.sweepHeld = true;
  if (e.code === 'KeyA' || e.code === 'KeyD') {
    state.aim.spin = e.code === 'KeyA' ? -1 : 1;
    if (state.phase === 'aim') updateAimForecast();
  }
  if (e.code === 'KeyM') state.message = toggleMute() ? 'Sound off.' : 'Sound on.';
  if (e.code === 'KeyR') {
    state.end = 1;
    state.score = { pink: 0, blue: 0 };
    state.hammer = 'blue';
    state.stats = { cracks: 0, sweeps: 0 };
    state.banner = '';
    resetEnd();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyS') state.sweepHeld = false;
  if (e.code === 'Space' && state.phase === 'aim' && state.aim.charging) {
    state.aim.charging = false;
    throwStone('pink', state.aim.angle, state.aim.power, state.aim.spin);
  }
});

function fit() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
}
window.addEventListener('resize', fit);
fit();

// ---------- screenshot scenes (real game states, frozen mid-decision) ----------

function sceneStone(team, x, y, vx = 0, vy = 0, spin = 1) {
  const s = makeStone(team, x, y);
  s.vx = vx; s.vy = vy; s.spin = spin;
  s.moving = vx !== 0 || vy !== 0;
  s.touched = true;
  state.stones.push(s);
  return s;
}

function trailTo(s, points, sweptFrom = 0.55) {
  s.trail = points.map((p, i) => ({ ...p, swept: i / points.length > sweptFrom }));
}

function curvePoints(x0, y0, x1, y1, bend, n = 42) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({
      x: x0 + (x1 - x0) * t,
      y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bend,
    });
  }
  return pts;
}

function setupScene(name) {
  state.phase = 'shot';
  state.banner = '';
  if (name === 'cover') {
    state.end = 5;
    state.ice = iceForEnd(5);
    state.score = { pink: 4, blue: 3 };
    state.hammer = 'pink';
    state.thrown = { pink: 7, blue: 7 };
    state.sweeps = { pink: 2, blue: 1 };
    state.cracks = [makeCrack(852, 438, 0.55, 260, 0.52)];
    sceneStone('blue', 995, 318);
    sceneStone('pink', 1102, 438);
    sceneStone('blue', 950, 492);
    sceneStone('blue', 838, 292);
    sceneStone('pink', 900, 562);
    sceneStone('blue', 512, 248);
    sceneStone('pink', 462, 542);
    const hero = sceneStone('pink', 660, 455, 370, -48, 1);
    trailTo(hero, curvePoints(HACK.x, HACK.y, hero.x, hero.y, 46));
    state.movingStone = hero;
    state.sweepingNow = true;
    state.forecasts = [
      {
        pts: forecast(world(), hero, false), color: '#ffb02e', chipFill: '#b97a10',
        dashed: true, active: false, label: '✕ NO SWEEP', labelAt: 0.6, labelDy: 56,
      },
      {
        pts: forecast(world(), hero, true), color: '#22d3ee', chipFill: '#0e7490',
        dashed: false, active: true, label: '✓ SWEEP HOLD', labelAt: 0.5, labelDy: -54,
      },
    ];
    state.message = 'END 5 · FROST ICE — the crack bends her stone out. Sweep holds the line.';
  } else if (name === 'takeout') {
    state.end = 3;
    state.ice = iceForEnd(3);
    state.score = { pink: 2, blue: 2 };
    state.hammer = 'blue';
    state.thrown = { pink: 5, blue: 4 };
    state.sweeps = { pink: 3, blue: 2 };
    state.cracks = [makeCrack(872, 386, 0.78, 270, 0.5)];
    sceneStone('blue', 1046, 312);
    sceneStone('pink', 1006, 452);
    sceneStone('blue', 790, 548);
    sceneStone('pink', 742, 262);
    const hit = sceneStone('blue', 918, 398, 430, 96, -1);
    trailTo(hit, curvePoints(862, 376, hit.x, hit.y, 4, 10), 2);
    const hero = sceneStone('pink', 836, 368, 300, 30, 1);
    trailTo(hero, curvePoints(HACK.x, HACK.y, hero.x, hero.y, -30));
    state.movingStone = hero;
    state.sweepingNow = false;
    state.banner = 'CRACKED ICE!';
    burst(872, 386, '#7feaff', 44, 300);
    burst(872, 386, '#ffffff', 24, 210);
    for (const p of state.particles) { p.x += p.vx * 0.16; p.y += p.vy * 0.16; }
    state.message = 'END 3 · GLASS ICE — a heavy takeout fractures the sheet. The groove stays.';
  } else if (name === 'late') {
    state.end = 7;
    state.ice = iceForEnd(7);
    state.score = { pink: 5, blue: 5 };
    state.hammer = 'pink';
    state.thrown = { pink: 6, blue: 7 };
    state.sweeps = { pink: 1, blue: 2 };
    state.cracks = [
      makeCrack(720, 300, 0.5, 230, 0.44),
      makeCrack(880, 470, -0.62, 260, 0.5),
      makeCrack(980, 300, 0.9, 190, 0.4),
      makeCrack(640, 520, -0.4, 200, 0.38),
    ];
    sceneStone('pink', 1022, 356);
    sceneStone('blue', 1078, 420);
    sceneStone('pink', 962, 452);
    sceneStone('blue', 900, 330);
    sceneStone('pink', 848, 540);
    sceneStone('blue', 790, 238);
    const hero = sceneStone('blue', 668, 316, 318, 42, -1);
    trailTo(hero, curvePoints(HACK.x, HACK.y, hero.x, hero.y, -52));
    state.movingStone = hero;
    state.sweepingNow = true;
    state.forecasts = [{
      pts: forecast(world(), hero, true), color: '#22d3ee', chipFill: '#0e7490',
      dashed: false, active: true, label: '✓ SWEEP HOLD', labelAt: 0.42, labelDy: -70,
    }];
    state.message = 'END 7 · DEEP BLUE ICE — four cracks down. Every line is a negotiation.';
  } else if (name === 'final') {
    state.end = 8;
    state.ice = iceForEnd(8);
    state.score = { pink: 7, blue: 5 };
    state.hammer = 'blue';
    state.thrown = { pink: 8, blue: 8 };
    state.sweeps = { pink: 0, blue: 1 };
    state.stats = { cracks: 11, sweeps: 14 };
    state.cracks = [
      makeCrack(760, 330, 0.58, 240, 0.46),
      makeCrack(920, 490, -0.55, 250, 0.5),
      makeCrack(1010, 290, 0.95, 180, 0.4),
    ];
    sceneStone('blue', 1096, 330);
    sceneStone('blue', 1118, 448);
    sceneStone('pink', 968, 470);
    const last = sceneStone('pink', 1028, 386);
    trailTo(last, curvePoints(HACK.x, HACK.y, last.x, last.y, 58));
    sceneStone('pink', 1074, 404);
    sceneStone('blue', 618, 292);
    sceneStone('pink', 552, 528);
    sceneStone('blue', 762, 604);
    state.phase = 'final';
    state.message = 'PINK takes it 7–5. The last draw held its line through the crack.';
  }
}

const shot = params.get('shot');
if (shot) setupScene(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  draw(g, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
