# Crack the Ice, Sweep the Line — 8-End Curling · 4 Ice Types

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/honeyboo7/nuomici-crack-the-ice/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/honeyboo7/nuomici-crack-the-ice/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

NO SWEEP bends out of the house. SWEEP HOLD runs straight to the button.
That fork is the whole game: a heavy takeout fractures the sheet, the
glowing groove stays for the rest of the end, and every later stone that
crosses it bends — unless you spend one of your three sweeps to hold
the line.

**8 ends · 8 stones a side · 4 ice types** — Club, Glass, Frost and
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

The AI skip searches real throws through the same physics — draws,
takeouts, guards and freezes — and prices the crack a takeout would
leave behind, so it sometimes refuses the smash and draws instead.
Every stone you throw is that same choice: clear their counting stone
now, or keep the sheet clean for your hammer stone.

## Play

Open `game/index.html` in a desktop browser, or `node serve.ts` and
visit http://localhost:8080. Mouse aims, hold to charge power, A/D
sets curl, hold S (or the mouse) while your stone slides to sweep,
M mutes, R restarts. No network requests, no build step.

A make.fun entry.
