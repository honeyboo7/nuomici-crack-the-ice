// Crack the Ice, Sweep the Line — Seal or Deepen · 4 Rival Skips.
// You are PINK. Heavy takeouts fracture the sheet; the groove that remains
// bends every later stone that crosses it, unless you spend a sweep to
// hold the line — or spend your once-per-end ice edit: SEAL a crack flat
// or DEEPEN its bend to x2. Eight ends, eight stones a side, ice rotating
// every two ends, against a four-skip championship ladder whose rivals
// seal, deepen and gamble on the ice itself, each in character.

import {
  W, H, HACK, HOUSE, HOG_X, ENDS, STONES_PER_END, SWEEPS_PER_END,
  iceForEnd, mulberry, clamp,
} from './config.js';
import {
  makeStone, makeCrack, stepWorld, anyMoving, forecast, scoreEnd, speedOf,
  applyIceEdit, previewIceEdit, crackBlocked,
} from './physics.js';
import { chooseThrow, chooseIceEdit, scoutLine, RIVALS } from './ai.js';
import { draw, ICE_PANEL } from './render.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

// Ladder progress persists between visits; guarded so the game still runs
// where storage is unavailable (file://, sandboxed iframes).
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* offline play */ } },
};
const ladder = {
  unlocked: Math.min(4, Math.max(1, store.get('crack-ice-unlocked', 1))),
  beaten: store.get('crack-ice-beaten', []),
};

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
  stats: { cracks: 0, sweeps: 0, sealed: 0, deepened: 0 },
  iceEditUsed: { pink: false, blue: false },
  iceEdits: { sealed: 0, deepened: 0 },
  icePanel: null,
  scout: '',
  coach: '',
  aiPlan: null,
  timer: 0,
  rivals: RIVALS,
  tier: ladder.unlocked,
  unlocked: ladder.unlocked,
  rival: RIVALS[ladder.unlocked - 1],
  rivalCard: null,
  ladderLine: '',
};

function world() {
  return {
    stones: state.stones, cracks: state.cracks, ice: state.ice,
    iceEditUsed: state.iceEditUsed, iceEdits: state.iceEdits,
  };
}

function aimGhost() {
  const ghost = makeStone('pink', HACK.x, HACK.y);
  ghost.vx = Math.cos(state.aim.angle) * state.aim.power;
  ghost.vy = Math.sin(state.aim.angle) * state.aim.power;
  ghost.spin = state.aim.spin;
  ghost.moving = true;
  return ghost;
}

// Open the SEAL / DEEPEN cards for a crack, previews from the real physics.
function openIcePanel(crack) {
  const ghost = aimGhost();
  state.icePanel = {
    crack,
    blocked: crackBlocked(crack, state.stones) || crack.sealed,
    sealPts: previewIceEdit(world(), crack, 'seal', ghost),
    deepenPts: previewIceEdit(world(), crack, 'deepen', ghost),
  };
}

function applyPlayerIceEdit(action) {
  if (!state.icePanel || state.phase !== 'aim') return;
  const res = applyIceEdit(world(), state.icePanel.crack, action, 'pink');
  if (res.ok) {
    state.stats[action === 'seal' ? 'sealed' : 'deepened']++;
    state.banner = action === 'seal' ? 'SEALED FLAT' : 'DEEPENED ×2';
    state.message = action === 'seal'
      ? 'Sealed: that groove bends nothing for the rest of the end.'
      : 'Deepened: stones crossing that groove now bend twice as hard.';
    sfx.crack();
    state.icePanel = null;
    updateAimForecast();
  } else {
    state.message = res.reason === 'blocked'
      ? 'BLOCKED — a stone rests on that crack.'
      : 'Ice edit already spent this end.';
  }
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
  state.iceEditUsed = { pink: false, blue: false };
  state.iceEdits = { sealed: 0, deepened: 0 };
  state.icePanel = null;
  state.scout = '';
  state.coach = '';
  state.aiPlan = null;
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
    state.message = state.cracks.length && !state.iceEditUsed.pink
      ? 'Click a crack to SEAL or DEEPEN it (once per end) — or sweep through.'
      : 'Aim with the mouse. Hold to charge: past CRACK weight, takeouts fracture the ice.';
    // Scout reads the rival's real top-1 search + ice-edit plan.
    const left = STONES_PER_END - state.thrown.blue;
    state.scout = left > 0
      ? scoutLine(world(), 'blue', state.rival, rng, left,
        { scoreDiff: state.score.blue - state.score.pink }).line
      : '';
    updateAimForecast();
  } else {
    state.phase = 'aiWait';
    state.timer = 0.85;
    state.message = `${state.rival.name} ${state.rival.style} is reading the ice…`;
    state.forecasts = [];
    state.icePanel = null;
    // The rival edits the ice in character, then searches its throw on the
    // edited sheet; the scout line shows that same plan.
    const edit = chooseIceEdit(world(), 'blue', state.rival,
      { scoreDiff: state.score.blue - state.score.pink });
    if (edit) {
      const res = applyIceEdit(world(), edit.crack, edit.action, 'blue');
      if (res.ok) {
        state.stats[edit.action === 'seal' ? 'sealed' : 'deepened']++;
        state.banner = `${state.rival.name} ${edit.action === 'seal' ? 'SEALS THE CRACK' : 'DEEPENS THE CRACK ×2'}`;
      }
    }
    const left = STONES_PER_END - state.thrown.blue;
    const choice = chooseThrow(world(), 'blue', rng, left, state.rival);
    state.aiPlan = choice;
    state.scout = scoutLine(world(), 'blue', state.rival, rng, left,
      { scoreDiff: state.score.blue - state.score.pink }, choice).line;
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
  const ghost = aimGhost();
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
    if (state.score.pink > state.score.blue) {
      if (!ladder.beaten.includes(state.tier)) ladder.beaten.push(state.tier);
      ladder.unlocked = Math.min(4, Math.max(ladder.unlocked, state.tier + 1));
      store.set('crack-ice-unlocked', ladder.unlocked);
      store.set('crack-ice-beaten', ladder.beaten);
      state.unlocked = ladder.unlocked;
      state.ladderLine = ladder.beaten.length >= 4
        ? '4 RIVAL SKIPS DEFEATED — CHAMPION'
        : `${state.rival.name} DEFEATED · TIER ${ladder.unlocked} UNLOCKED`;
      state.message = 'Match over. Press R to face the next skip.';
    } else {
      state.ladderLine = `${state.rival.name} HOLDS TIER ${state.tier}`;
      state.message = 'Match over. Press R for a rematch.';
    }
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
      const choice = state.aiPlan
        || chooseThrow(world(), 'blue', rng, STONES_PER_END - state.thrown.blue, state.rival);
      state.message = `${state.rival.name} calls ${choice.kind.toUpperCase()}…`;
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
        state.banner = 'BRUNO DEEPENS THE CRACK ×2';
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

canvas.addEventListener('mousedown', (e) => {
  if (state.phase === 'title') { resetEnd(); return; }
  if (state.phase === 'aim') {
    const p = toGame(e);
    if (state.icePanel) {
      const { x, y } = ICE_PANEL;
      if (p.x > x + 14 && p.x < x + 253 && p.y > y + 42 && p.y < y + 164) {
        applyPlayerIceEdit('seal'); return;
      }
      if (p.x > x + 265 && p.x < x + 504 && p.y > y + 42 && p.y < y + 164) {
        applyPlayerIceEdit('deepen'); return;
      }
      state.icePanel = null;
      return;
    }
    if (!state.iceEditUsed.pink) {
      const crack = state.cracks.find((c) => !c.sealed
        && Math.hypot(p.x - (c.x1 + c.x2) / 2, p.y - (c.y1 + c.y2) / 2) < 120);
      if (crack) { openIcePanel(crack); return; }
    }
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
  if (e.code === 'Digit1') applyPlayerIceEdit('seal');
  if (e.code === 'Digit2') applyPlayerIceEdit('deepen');
  if (e.code === 'Escape') state.icePanel = null;
  if (e.code === 'KeyM') state.message = toggleMute() ? 'Sound off.' : 'Sound on.';
  if (e.code === 'KeyR') {
    state.tier = ladder.unlocked;
    state.rival = RIVALS[state.tier - 1];
    state.rivalCard = null;
    state.ladderLine = '';
    state.end = 1;
    state.score = { pink: 0, blue: 0 };
    state.hammer = 'blue';
    state.stats = { cracks: 0, sweeps: 0, sealed: 0, deepened: 0 };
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
    // Pink's hammer stone, the last of the end, sliding into the fork:
    // unswept it bends out of the house, swept it holds to the button.
    // Both forecast lines are the real physics from this exact state.
    state.end = 5;
    state.ice = iceForEnd(5);
    state.score = { pink: 4, blue: 3 };
    state.hammer = 'pink';
    state.thrown = { pink: 8, blue: 8 };
    state.sweeps = { pink: 2, blue: 1 };
    state.tier = 3;
    state.rival = RIVALS[2];
    state.ladderTrack = true;
    state.cracks = [makeCrack(620, 470, 1.2, 260, 0.58)];
    sceneStone('blue', 982, 292);
    sceneStone('pink', 1122, 472);
    sceneStone('blue', 942, 522);
    sceneStone('blue', 828, 248);
    sceneStone('pink', 742, 592);
    const hero = sceneStone('pink', 530, 430, 185, -42, 1);
    hero.scale = 1.18;
    hero.sweeperSpots = [{ along: -131, side: -101 }, { along: 365, side: -163 }];
    trailTo(hero, curvePoints(HACK.x, HACK.y, hero.x, hero.y, 40), 0.15);
    state.movingStone = hero;
    state.sweepingNow = true;
    state.forecasts = [
      {
        pts: forecast(world(), hero, false), color: '#ffb02e', chipFill: '#b97a10',
        dashed: true, active: false, label: '✕ NO SWEEP', labelAt: 0.72, labelDy: 62,
        verdict: 'bad',
      },
      {
        pts: forecast(world(), hero, true), color: '#22d3ee', chipFill: '#0e7490',
        dashed: false, active: true, label: '✓ SWEEP HOLD', labelAt: 0.52, labelDy: -52,
        verdict: 'good',
      },
    ];
    state.message = 'END 5 · FROST ICE — hammer stone at the fork · vs SABLE · RIVAL 3 OF 4';
    state.coach = 'SABLE: "Hold the line — sweep through the crack."';
  } else if (name === 'takeout') {
    state.end = 3;
    state.ice = iceForEnd(3);
    state.score = { pink: 2, blue: 2 };
    state.hammer = 'blue';
    state.thrown = { pink: 5, blue: 4 };
    state.sweeps = { pink: 3, blue: 2 };
    state.tier = 1;
    state.rival = RIVALS[0];
    state.rivalCard = {
      rival: RIVALS[0], x: 56, y: 176,
      record: 'TIER 1/4 · DEEPENS CRACKS',
    };
    const deepCrack = makeCrack(872, 386, 0.78, 300, 0.5);
    deepCrack.depth = 1; // Bruno spent his ice edit: deflection x2
    state.cracks = [deepCrack];
    state.iceEditUsed = { pink: false, blue: true };
    state.scout = 'SCOUT · BRUNO plans: SMASH TAKEOUT — groove deepened ×2';
    state.coach = 'BRUNO: "Deepen it. Let the groove do the work."';
    sceneStone('blue', 1052, 300);
    sceneStone('pink', 1012, 462);
    sceneStone('blue', 782, 562);
    sceneStone('pink', 736, 248);
    const hit = sceneStone('blue', 932, 406, 430, 96, -1);
    trailTo(hit, curvePoints(862, 376, hit.x, hit.y, 4, 10), 2);
    const hero = sceneStone('pink', 828, 360, 300, 30, 1);
    hero.scale = 1.18;
    trailTo(hero, curvePoints(HACK.x, HACK.y, hero.x, hero.y, -30), 0.3);
    state.movingStone = hero;
    state.sweepingNow = false;
    burst(872, 386, '#7feaff', 44, 300);
    burst(872, 386, '#ffffff', 24, 210);
    for (const p of state.particles) { p.x += p.vx * 0.16; p.y += p.vy * 0.16; }
    state.message = 'END 3 · GLASS ICE — takeout cracks it, Bruno deepens · vs BRUNO · RIVAL 1 OF 4';
  } else if (name === 'late') {
    // SEAL decision frame: pink to throw, four cracks down, the option cards
    // open on the corridor crack with real-physics mini previews. Aim was
    // searched so SEAL ends on the button and DEEPEN bends out (see tests).
    state.end = 7;
    state.ice = iceForEnd(7);
    state.score = { pink: 5, blue: 5 };
    state.hammer = 'pink';
    state.thrown = { pink: 6, blue: 7 };
    state.sweeps = { pink: 1, blue: 2 };
    state.tier = 4;
    state.rival = RIVALS[3];
    const corridor = makeCrack(820, 470, 0.62, 280, 0.52);
    state.cracks = [
      makeCrack(720, 300, 0.5, 250, 0.44),
      corridor,
      makeCrack(986, 296, 0.9, 210, 0.4),
      makeCrack(636, 528, -0.4, 220, 0.38),
    ];
    sceneStone('pink', 1010, 338);
    sceneStone('blue', 1130, 470);
    sceneStone('pink', 1020, 600);
    sceneStone('blue', 896, 322);
    sceneStone('blue', 784, 230);
    const last = sceneStone('pink', 600, 300);
    last.scale = 1.18;
    trailTo(last, curvePoints(HACK.x, HACK.y, last.x, last.y, -40), 0.25);
    state.movingStone = null;
    state.sweepingNow = false;
    state.aim = { angle: 0.098, power: 470, spin: 1, charging: false, chargeDir: 1 };
    state.phase = 'aim';
    openIcePanel(corridor);
    state.scout = 'SCOUT · VESPER plans: GAMBLE SMASH — will deepen if you seal';
    state.coach = 'VESPER: "Seal it, then. I dare you."';
    state.message = 'END 7 · DEEP BLUE ICE — seal or deepen? · vs VESPER · RIVAL 4 OF 4';
  } else if (name === 'final') {
    state.end = 8;
    state.ice = iceForEnd(8);
    state.score = { pink: 7, blue: 5 };
    state.hammer = 'blue';
    state.thrown = { pink: 8, blue: 8 };
    state.sweeps = { pink: 0, blue: 1 };
    state.stats = { cracks: 11, sweeps: 14, sealed: 2, deepened: 1 };
    state.tier = 4;
    state.rival = RIVALS[3];
    state.ladderLine = '4 RIVAL SKIPS DEFEATED — CHAMPION';
    state.rivalCard = {
      rival: RIVALS[3], x: 896, y: 512,
      record: 'TIER 4/4 · DEFEATED 7–5',
    };
    state.cracks = [
      makeCrack(756, 326, 0.58, 260, 0.46),
      makeCrack(916, 496, -0.55, 270, 0.5),
      makeCrack(1012, 286, 0.95, 200, 0.4),
    ];
    sceneStone('blue', 1102, 322);
    sceneStone('blue', 1124, 456);
    sceneStone('pink', 962, 478);
    const last = sceneStone('pink', 1028, 386);
    last.scale = 1.18;
    trailTo(last, curvePoints(HACK.x, HACK.y, last.x, last.y, 58), 0.2);
    last.trailBoost = 1.7;
    sceneStone('pink', 928, 296);
    sceneStone('blue', 612, 284);
    sceneStone('pink', 548, 536);
    sceneStone('blue', 756, 612);
    state.phase = 'final';
    state.message = 'PINK takes it 7–5 · vs VESPER · RIVAL 4 OF 4 — sealed flat, held the line.';
    state.coach = 'VESPER: "You sealed my line. Fair play."';
  }
}

const shot = params.get('shot');
if (shot) setupScene(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  draw(g, state, shot ? 1000 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
