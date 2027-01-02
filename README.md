# Crack the Ice, Sweep the Line — Seal or Deepen · 4 Rival Skips

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/honeyboo7/nuomici-crack-the-ice/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/honeyboo7/nuomici-crack-the-ice/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

NO SWEEP bends out of the house. SWEEP HOLD runs straight to the button.
That fork is the whole game: a heavy takeout fractures the sheet, the
glowing groove stays for the rest of the end, and every later stone that
crosses it bends — unless you spend one of your three sweeps to hold
the line.

**8 ends · 8 stones a side · seal or deepen · 4 rival skips** — Club, Glass, Frost and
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
- **SEAL / DEEPEN** — once per end, on your aiming turn, click a crack
  and rewrite it: seal it flat so it bends nothing, or deepen it so the
  bend doubles. The option cards preview both futures with the same
  physics simulation before you commit.

## Seal / deepen boundary rules

1. Each team may edit the ice **once per end**, only on its own aiming
   turn; unused edits do not carry over.
2. A crack with a stone resting on it is **BLOCKED** — the cards grey
   out and say so.
3. **No retroactive effect**: sealing or deepening changes only stones
   that cross the groove afterwards; settled stones never move.
4. A crack deepens **at most once** (deflection ×2, never ×4); a sealed
   crack is gone for the rest of the end.
5. Cracks clear at the end of each end — the sheet is re-pebbled.

## Scout line

Before you throw, the scout pill reads the rival's real plan: their
top-1 throw from the same search that plays their turn, plus their
ice-edit intention. What it says is what they will do.

Screenshots from three ladder matches: T1 Bruno (END 3) · T3 Sable (END 5) · T4 Vesper (END 7 & final).

## The ladder: four skips, four attitudes to the crack

Win a match to unlock the next tier (progress is saved locally). Every
rival searches real throws through the same physics — draws, takeouts,
guards and freezes — but each prices a fresh fracture differently, so
the same position produces four different games:

| Skip | Crack price | Shot bias | Ice edit |
|---|---|---|---|
| BRUNO, THE WRECKER (tier 1) | barely prices it | takeout-heavy | **deepens** the crack nearest the house |
| WALLACE, THE WALL (tier 2) | prices it high | guard-heavy | **seals** the crack nearest the house |
| SABLE, THE SURGEON (tier 3) | prices it highest | draw / freeze | seals **only** a strong crack in the draw corridor |
| VESPER, THE GAMBLER (tier 4) | prices it low | full-weight takeouts | deepens **only when behind** |

Bruno smashes first and reads the groove later; Wallace guards the house
and dares you to crack it open; Sable would rather draw around your
counting stone than wound the ice; Vesper lives with the bend.

Every stone you throw is that same choice: clear their counting stone
now, or keep the sheet clean for your hammer stone.

## Play

Open `game/index.html` in a desktop browser, or `node serve.ts` and
visit http://localhost:8080. Mouse aims, hold to charge power, A/D
sets curl, hold S (or the mouse) while your stone slides to sweep,
click a crack while aiming to seal/deepen it (keys 1 / 2, Esc closes),
M mutes, R restarts. No network requests, no build step.

A make.fun entry.
