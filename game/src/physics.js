// Stone physics, crack deflection and scoring. Pure logic, no DOM:
// the same step function drives live play, the forecast lines and the AI search.

import { HOUSE, HOG_X, BACK_X, SHEET, STONE_R, clamp, dist } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 1, moving: false, dead: false, touched: false,
    trail: [], cracksHit: new Set(),
  };
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// A crack is a glowing groove segment. A stone crossing it is guided toward
// the groove's direction: the bend is deterministic and forecastable, and
// sweeping mostly cancels it.
export function makeCrack(x, y, angle, length, strength) {
  const dx = Math.cos(angle) * length / 2;
  const dy = Math.sin(angle) * length / 2;
  return {
    x1: x - dx, y1: y - dy, x2: x + dx, y2: y + dy,
    angle, strength, born: performance.now(),
    depth: 0,        // 0 = fresh groove, 1 = deepened (deflection x2)
    sealed: false,   // sealed flat: no deflection for the rest of the end
  };
}

// SEAL / DEEPEN boundary rules, enforced here so live play, the AI and the
// tests all share one definition:
//  1. each team may edit the ice once per end, on its own aiming turn;
//  2. a crack with a stone resting on it is BLOCKED;
//  3. no retroactive effect — settled stones never move;
//  4. a crack deepens at most once (deflection x2, never x4);
//  5. a sealed crack is gone for the rest of the end; cracks clear each end.
export function crackBlocked(crack, stones) {
  return stones.some(
    (s) => !s.dead && distToSegment(s.x, s.y, crack) < STONE_R,
  );
}

export function applyIceEdit(world, crack, action, team) {
  if (!world.iceEditUsed) world.iceEditUsed = { pink: false, blue: false };
  if (!world.iceEdits) world.iceEdits = { sealed: 0, deepened: 0 };
  if (world.iceEditUsed[team]) return { ok: false, reason: 'already-used' };
  if (!world.cracks.includes(crack)) return { ok: false, reason: 'no-such-crack' };
  if (crack.sealed) return { ok: false, reason: 'sealed' };
  if (action === 'deepen' && crack.depth >= 1) return { ok: false, reason: 'already-deep' };
  if (crackBlocked(crack, world.stones)) return { ok: false, reason: 'blocked' };
  if (action === 'seal') {
    crack.sealed = true;
    world.iceEdits.sealed++;
  } else if (action === 'deepen') {
    crack.depth = 1;
    world.iceEdits.deepened++;
  } else {
    return { ok: false, reason: 'bad-action' };
  }
  world.iceEditUsed[team] = true;
  return { ok: true, action };
}

// Preview an ice edit with the real physics: clone the crack list with the
// edit applied to a copy, then forecast the same stone through it. The live
// world is untouched, so the option cards never lie.
export function previewIceEdit(world, crack, action, stone, swept = false) {
  const cracks = world.cracks.map((c) => {
    if (c !== crack) return c;
    const copy = { ...c };
    if (action === 'seal') copy.sealed = true;
    if (action === 'deepen') copy.depth = 1;
    return copy;
  });
  return forecast({ stones: world.stones, cracks, ice: world.ice }, stone, swept);
}

function distToSegment(px, py, c) {
  const vx = c.x2 - c.x1, vy = c.y2 - c.y1;
  const len2 = vx * vx + vy * vy;
  const t = clamp(((px - c.x1) * vx + (py - c.y1) * vy) / len2, 0, 1);
  return dist(px, py, c.x1 + vx * t, c.y1 + vy * t);
}

// Advance every moving stone by dt. `sweeping` is the team currently sweeping
// (or null). Returns events: {type:'hit'|'crack'|'wall', ...} for sound/FX.
export function stepWorld(world, dt, sweeping) {
  const events = [];
  const { stones, cracks, ice } = world;
  const sub = 4;
  const h = dt / sub;

  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (s.dead || !s.moving) continue;
      let sp = speedOf(s);
      if (sp <= 0) { s.moving = false; continue; }
      const swept = sweeping === s.team;
      const ux = s.vx / sp, uy = s.vy / sp;

      // Curl: lateral acceleration, stronger as the stone slows.
      const curlAcc = ice.curl * s.spin * clamp(1.15 - sp / 620, 0.15, 1) * (swept ? 0.45 : 1);
      s.vx += -uy * curlAcc * h;
      s.vy += ux * curlAcc * h;

      // Friction.
      sp = speedOf(s);
      const dec = ice.friction * (swept ? 0.55 : 1);
      const nsp = Math.max(0, sp - dec * h);
      if (nsp === 0) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      s.vx *= nsp / sp; s.vy *= nsp / sp;

      s.x += s.vx * h;
      s.y += s.vy * h;

      // Crack grooves bend the path.
      for (const c of cracks) {
        if (c.sealed || s.cracksHit.has(c)) continue;
        if (distToSegment(s.x, s.y, c) < STONE_R + 6) {
          s.cracksHit.add(c);
          const bend = Math.min(0.95, c.strength * (c.depth ? 2 : 1))
            * (swept ? 0.18 : 1) * clamp(speedOf(s) / 340, 0.45, 1);
          let dir = c.angle;
          // Guide along the groove whichever way the stone is travelling.
          if (Math.cos(dir) * s.vx + Math.sin(dir) * s.vy < 0) dir += Math.PI;
          const cur = Math.atan2(s.vy, s.vx);
          let delta = dir - cur;
          while (delta > Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
          const na = cur + delta * bend;
          const keep = speedOf(s) * (swept ? 0.995 : 0.97);
          s.vx = Math.cos(na) * keep;
          s.vy = Math.sin(na) * keep;
          events.push({ type: 'deflect', x: s.x, y: s.y, team: s.team });
        }
      }

      // Boards.
      const top = SHEET.y + STONE_R, bot = SHEET.y + SHEET.h - STONE_R;
      if (s.y < top) { s.y = top; s.vy = Math.abs(s.vy) * 0.45; }
      if (s.y > bot) { s.y = bot; s.vy = -Math.abs(s.vy) * 0.45; }
      if (s.x > BACK_X) {
        const impact = Math.abs(s.vx);
        s.x = BACK_X; s.vx = -Math.abs(s.vx) * 0.35;
        if (impact > ice.crackAt + 90) {
          cracks.push(makeCrack(BACK_X - 60, s.y, Math.PI / 2 + (s.vy > 0 ? 0.4 : -0.4), 190, 0.4));
          events.push({ type: 'crack', x: BACK_X - 60, y: s.y });
        }
      }
      if (s.x < SHEET.x + STONE_R) { s.x = SHEET.x + STONE_R; s.vx = Math.abs(s.vx) * 0.3; }
    }

    // Stone-stone collisions (equal mass, restitution 0.92).
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i], b = stones[j];
        if (a.dead || b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d === 0 || d >= STONE_R * 2) continue;
        const nx = dx / d, ny = dy / d;
        const push = (STONE_R * 2 - d) / 2;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        const imp = rel * 0.96;
        a.vx -= imp * nx; a.vy -= imp * ny;
        b.vx += imp * nx; b.vy += imp * ny;
        a.moving = speedOf(a) > 4; b.moving = speedOf(b) > 4;
        a.touched = true; b.touched = true;
        events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, impulse: rel });

        // A heavy takeout fractures the ice where the stones met. A spot
        // that is already fractured does not fracture again, so one pile-up
        // cannot carpet the sheet in grooves.
        const cx0 = (a.x + b.x) / 2, cy0 = (a.y + b.y) / 2;
        const alreadyBroken = cracks.some(
          (c) => Math.hypot((c.x1 + c.x2) / 2 - cx0, (c.y1 + c.y2) / 2 - cy0) < 95,
        );
        if (rel > ice.crackAt && !alreadyBroken) {
          const ang = Math.atan2(ny, nx) + (rel > ice.crackAt + 140 ? 0.85 : 0.62);
          const len = clamp(150 + (rel - ice.crackAt) * 0.55, 150, 290);
          const str = clamp(0.34 + (rel - ice.crackAt) / 520, 0.34, 0.58);
          const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
          cracks.push(makeCrack(cx, cy, ang, len, str));
          events.push({ type: 'crack', x: cx, y: cy, impulse: rel });
        }
      }
    }
  }

  for (const s of stones) {
    if (!s.dead && s.moving && speedOf(s) < 5) { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => !s.dead && s.moving);
}

// Forecast: clone the moving stone and run the same physics forward.
// Returns sampled points; stops at the first predicted collision.
export function forecast(world, stone, swept) {
  const ghost = { ...stone, trail: [], cracksHit: new Set(stone.cracksHit) };
  const sim = { stones: [ghost], cracks: [...world.cracks], ice: world.ice };
  const pts = [{ x: ghost.x, y: ghost.y }];
  for (let i = 0; i < 520; i++) {
    stepWorld(sim, 1 / 60, swept ? ghost.team : null);
    if (i % 4 === 0) pts.push({ x: ghost.x, y: ghost.y });
    if (!ghost.moving) break;
    for (const o of world.stones) {
      if (o === stone || o.dead) continue;
      if (dist(ghost.x, ghost.y, o.x, o.y) < STONE_R * 2) {
        pts.push({ x: ghost.x, y: ghost.y, hit: true });
        return pts;
      }
    }
  }
  pts.push({ x: ghost.x, y: ghost.y });
  return pts;
}

// Real curling scoring: only the team closest to the button scores, one
// point per stone closer than the opponent's best.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => !s.dead && dist(s.x, s.y, HOUSE.x, HOUSE.y) < HOUSE.r + STONE_R * 0.4)
    .map((s) => ({ team: s.team, d: dist(s.x, s.y, HOUSE.x, HOUSE.y) }))
    .sort((a, b) => a.d - b.d);
  if (!inHouse.length) return { team: null, points: 0 };
  const winner = inHouse[0].team;
  let points = 0;
  for (const s of inHouse) {
    if (s.team !== winner) break;
    points++;
  }
  return { team: winner, points };
}

export function countingStone(stones, team) {
  let best = null;
  for (const s of stones) {
    if (s.dead || s.team !== team) continue;
    const d = dist(s.x, s.y, HOUSE.x, HOUSE.y);
    if (d < HOUSE.r + STONE_R * 0.4 && (!best || d < best.d)) best = { stone: s, d };
  }
  return best;
}

export { HOG_X };
