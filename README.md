# Fog Runner

**Could you have made it?** Fog Runner drops you into a real Cloud9 Kia game at the second it went wrong. One small light on a dark map, ten real pros moving exactly as they did, replayed from GRID position data. Red is what the enemy can see. Reach the goal before you are seen.

Three levels a run, under three minutes, then your initials on today's board. Arrow keys or a gamepad. Made for a fan booth: readable from two metres, and every screen leads back to the attract loop on its own.

## The featured level

100 Thieves vs Cloud9 Kia, game 5, LTA North Split 3, 5 September 2025. At 28:31 you stand where Loki stood. At 29:29 Quid, River, FBI and Eyla catch him; 100 Thieves end the game at 30:28. In Fog Runner you get the same 20 seconds with the same nine other players on the map, and a goal at the south pit. A route exists: the level search found one that arrives in 20.4 s. In 400 runs by a casual bot, 29% made it.

## How the levels are made

1. **Data.** 745 League of Legends series from GRID (1,741 games, 9,299,735 player position samples).
2. **Moments.** In 142 Cloud9 Kia games the pipeline finds the deaths that started a collapse (two more Cloud9 deaths within 45 s, or an enemy dragon, Baron, Elder or inhibitor within 60 s) and Cloud9's own Baron, Elder and Atakhan takes. Each becomes a level: start where that Cloud9 player stood, reach a pit or home before you are seen. 2,458 moments considered, 2,121 simulated, 173 finalists.
3. **Proof.** Each finalist is searched with full knowledge of the future (every enemy's real path) for a route that reaches the goal unseen. A level ships only if such a route exists; the featured level's route starts exactly at the pro's position.
4. **Difficulty.** Casual, sharp and random bots play every level hundreds of times; their win rates set the tier.

The game ships 129 levels from 41 real series (tier 1: 40, tier 2: 42, tier 3: 47), each with its proven route. Every number here comes from `scripts/measure.py` (output: `numbers.json`).

## Proof that it works

- `tests/parity.test.ts` replays every shipped level's proven route inside the game engine and checks it reaches the goal within one frame of the pipeline's arrival time (130 levels).
- `pipeline/tests` (pytest): the route search, unseen routes, goal radius, tiers and the featured pick, on synthetic data.
- Engine, input, server and scoreboard unit tests (vitest), and Playwright booth tests: a soak run, walk-away back to attract, operator keys and a gamepad-only run.
- `./ci.sh` runs all of it.

## Built with JetBrains Junie

Four of the features were written by the Junie CLI, run headless on this repo with Claude Opus 5.5 as its model and `.junie/AGENTS.md` as its guidelines: the scoreboard server tests and hardening, the booth operator keys, gamepad input with colour-safe sight rings, and the pipeline tests with the Python/TypeScript parity check (which found that the pipeline counted arrival 5-21 frames late; fixed). The task texts are in `docs/junie-tasks.md` and the logs in `docs/junie-logs/`.

## Run it

```
npm install
pipeline/run_data.sh        # needs GRID series files; writes web/public/data
npm run build && npm start  # http://localhost:8080
```

## Honest limits

- Sight is a fixed radius per player and per tower; there are no wards, bushes or walls of vision.
- Tower positions are approximate.
- Player positions come from GRID samples and are interpolated between them.

## Licence and data

Fog Runner is a free, non-commercial fan game. Code: MIT (see LICENSE). Fonts: Inter and IBM Plex Mono, SIL Open Font License. GRID data and anything derived from it are not in this repository (data licence); the game shows only the levels built from it. All art is original; no Riot Games names, art or icons are used.

Built by AI agents (Claude) run by Touko Ursin.
