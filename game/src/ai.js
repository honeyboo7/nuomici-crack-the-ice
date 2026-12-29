// The AI skip searches real throws through the same physics the player
// faces: it tries angles and weights, simulates the whole end state, and
// picks the throw whose result it likes best. Cracks count against a
// takeout unless the takeout is worth it, so the AI sometimes draws
// instead of smashing — exactly the choice the game is about.

import { HACK, HOUSE, STONE_R, clamp, dist } from './config.js';
import { makeStone, stepWorld, anyMoving, scoreEnd, countingStone } from './physics.js';

function cloneWorld(world) {
  const stones = world.stones.filter((s) => !s.dead).map((s) => ({
    ...s, trail: [], cracksHit: new Set(), moving: false, vx: 0, vy: 0,
  }));
  return { stones, cracks: [...world.cracks], ice: world.ice };
}

function evaluate(world, team) {
  const foe = team === 'pink' ? 'blue' : 'pink';
  const { team: scorer, points } = scoreEnd(world.stones);
  let value = 0;
  if (scorer === team) value += 60 + points * 42;
  if (scorer === foe) value -= 60 + points * 42;
  for (const s of world.stones) {
    if (s.dead) continue;
    const d = dist(s.x, s.y, HOUSE.x, HOUSE.y);
    if (d < HOUSE.r) value += (s.team === team ? 1 : -1) * (HOUSE.r - d) * 0.22;
    // A guard in front of the house is worth something late in the end.
    if (s.x > HOUSE.x - 330 && s.x < HOUSE.x - HOUSE.r && Math.abs(s.y - HOUSE.y) < 90) {
      value += s.team === team ? 7 : -7;
    }
  }
  return value;
}

// world: current state. Returns {angle, power, spin, kind} for the AI throw.
export function chooseThrow(world, team, rng, stonesLeft) {
  const foe = team === 'pink' ? 'blue' : 'pink';
  const foeBest = countingStone(world.stones, foe);
  const myBest = countingStone(world.stones, team);
  const baseAngle = Math.atan2(HOUSE.y - HACK.y, HOUSE.x - HACK.x);

  // Candidate intents: draw to the button, take out their counting stone,
  // or lay a guard. Weights are searched, not scripted.
  const intents = [];
  intents.push({ kind: 'draw', tx: HOUSE.x - 18, ty: HOUSE.y + (rng() - 0.5) * 60, powers: [285, 305, 325, 345] });
  if (foeBest && (!myBest || foeBest.d < myBest.d)) {
    intents.push({
      kind: 'takeout', tx: foeBest.stone.x, ty: foeBest.stone.y,
      powers: [470, 530, 590, 650],
    });
  }
  if (stonesLeft <= 3 && myBest && (!foeBest || myBest.d < foeBest.d)) {
    intents.push({ kind: 'guard', tx: HOUSE.x - 235, ty: HOUSE.y + (rng() - 0.5) * 40, powers: [235, 255, 275] });
  }
  intents.push({ kind: 'freeze', tx: HOUSE.x - 95, ty: HOUSE.y - 70, powers: [300, 320, 340] });

  let best = null;
  for (const intent of intents) {
    for (const spin of [1, -1]) {
      for (const power of intent.powers) {
        for (const off of [-0.045, -0.02, 0, 0.02, 0.045]) {
          const aim = Math.atan2(intent.ty - HACK.y, intent.tx - HACK.x) + off;
          const sim = cloneWorld(world);
          const stone = makeStone(team, HACK.x, HACK.y);
          stone.vx = Math.cos(aim) * power;
          stone.vy = Math.sin(aim) * power;
          stone.spin = spin;
          stone.moving = true;
          sim.stones.push(stone);
          const cracksBefore = sim.cracks.length;
          let guard = 0;
          while (anyMoving(sim.stones) && guard++ < 900) stepWorld(sim, 1 / 60, null);
          let value = evaluate(sim, team);
          // Fracturing the ice is a real cost: future stones bend.
          value -= (sim.cracks.length - cracksBefore) * 26;
          if (stone.x < 735 && !stone.touched) value -= 90; // hogged
          value += rng() * 4; // small human wobble between near-equal throws
          if (!best || value > best.value) {
            best = { value, angle: aim, power, spin, kind: intent.kind };
          }
        }
      }
    }
  }

  // Execution error so the AI is beatable.
  best.angle += (rng() - 0.5) * 0.016;
  best.power = clamp(best.power * (1 + (rng() - 0.5) * 0.045), 200, 720);
  best.angle = clamp(best.angle, baseAngle - 0.32, baseAngle + 0.32);
  return best;
}
