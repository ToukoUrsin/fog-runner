# How Fog Runner was built with Junie

Fog Runner was built by AI agents (Claude) run by Touko Ursin. Claude Code wrote the data pipeline, the game engine and the booth loop. Junie, JetBrains' coding agent, then took four jobs a booth game needs before it can face a crowd. Each job was a written brief (`docs/junie-tasks.md`), run headless through the Junie CLI with Claude Opus 5.5 as its model and `.junie/AGENTS.md` as the project rules. Junie wrote code and tests only; every result was then built and tested on a clean remote machine with `./ci.sh`, reviewed, and committed as "Junie Task N". Full logs: `docs/junie-logs/`.

| Task | What Junie built | What it found |
|---|---|---|
| 1. Scoreboard server | `tests/server.test.ts`: the real server in a child process; top 10, 18 kinds of bad input, body size limits, a rate limit that ignores forged IP headers, restart and UTC-midnight rollover, 11 path-escape attempts. A test clock to jump past midnight. | The initials picker allowed digits the server would reject; fixed. Score files are now written atomically and a damaged file reads as an empty board. |
| 2. Booth staff keys | Shift+R twice returns to the attract loop from any screen; held three seconds on attract it clears this device's board only. Playwright checks that nothing reaches the server. | Jumping back mid-level left the background drone playing; fixed. |
| 3. Gamepad and colour-safe sight | `web/src/pad.ts` (stick dead zone, d-pad, A), polled every frame into the same input path as the arrow keys; prompts change to pad wording. Dashed rings on every sight circle that thicken as the runner gets close, so the zones read by shape, not only red. Unit and Playwright tests with a faked pad. | Pointed out that the project rules still said "arrow keys only"; updated. |
| 4. Pipeline tests and parity | A pytest suite for the route search and the tier rules on synthetic maps, and `tests/parity.test.ts`, which replays every shipped level's route in the TypeScript engine. | The pipeline counted arrival 5 to 21 frames later than the game does. Arrival is now measured the way the game counts it, for every level. |

What worked: short briefs that name the files, the tests to write and what must not change; a rules file Junie reads every time; and keeping all builds and tests off the agent's machine so each result is checked the same way.
