# Crack the Ice, Sweep the Line — 4 Rival Skips · 4 Ice Types

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/honeyboo7/nuomici-crack-the-ice/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/honeyboo7/nuomici-crack-the-ice/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

NO SWEEP bends out of the house. SWEEP HOLD runs straight to the button.
That fork is the whole game: a heavy takeout fractures the sheet, the
glowing groove stays for the rest of the end, and every later stone that
crosses it bends — unless you spend one of your three sweeps to hold
the line.

**8 ends · 8 stones a side · 4 rival skips · 4 ice types** — Club, Glass, Frost and
Deep Blue ice rotate every two ends, each with its own friction, curl
and fracture threshold, so the weight that cracks Frost ice slides
harmlessly on Glass. Real curling scoring, hammer exchanges, hog-line
removals and a tied-match extra end.

## The hook: the ice remembers

- **CRACK** — throw past the CRACK tick on the power meter and connect:
  the collision fractures a groove into the sheet where the stones met.
  Light draws never wound the ice.
- **BEND** — the groove guides later stones along its direction. The
  bend is deterministic, and the forecast line you aim with is the same
  physics simulation, so you can read exactly what the crack will do.
- **SWEEP** — three sweep charges per end. Sweeping cuts friction and
  curl and mostly cancels a crack's bend: the cover screenshot is that
  decision, both forecast lines drawn from the same sliding stone.

Screenshots from three ladder matches: T1 Bruno (END 3) · T3 Sable (END 5) · T4 Vesper (END 7 & final).

## The ladder: four skips, four attitudes to the crack

Win a match to unlock the next tier (progress is saved locally). Every
rival searches real throws through the same physics — draws, takeouts,
guards and freezes — but each prices a fresh fracture differently, so
the same position produces four different games:

- **BRUNO, THE WRECKER** (tier 1) — smashes first, reads the groove
  later. Barely prices the crack he leaves behind.
- **WALLACE, THE WALL** (tier 2) — guards the house early and often,
  dares you to crack it open.
- **SABLE, THE SURGEON** (tier 3) — light hands, clean sheet. Prices
  a fracture so high she will draw around your counting stone rather
  than wound the ice.
- **VESPER, THE GAMBLER** (tier 4) — full-weight takeouts and lives
  with the bend; the loosest execution, the heaviest hand.

Every stone you throw is that same choice: clear their counting stone
now, or keep the sheet clean for your hammer stone.

## Play

Open `game/index.html` in a desktop browser, or `node serve.ts` and
visit http://localhost:8080. Mouse aims, hold to charge power, A/D
sets curl, hold S (or the mouse) while your stone slides to sweep,
M mutes, R restarts. No network requests, no build step.

A make.fun entry.
