# Fog Runner — guidelines for Junie

Project: an arcade game for a Cloud9 fan booth. The player is one small light on a top-down map of a five-a-side arena game and must reach a goal while the real players of a real Cloud9 Kia game move around them, replayed from GRID position data. Enemy players and towers see a fixed radius; being seen ends the run. Three levels per session, then initials and today's top 10. Arrow keys or a gamepad.

Layout
- pipeline/ (Python 3, numpy/scipy): turns GRID series files into levels. Runs on a remote machine, never needs to run locally.
- web/src/engine.ts: the rules (pure, no DOM). render.ts draws on one 1920x1080 canvas. audio.ts is WebAudio synthesis only. main.ts is the booth state machine.
- server/server.mjs: plain Node http server (no dependencies) that serves web/dist and the daily scoreboard at /api/scores.
- tests/: vitest unit tests (tests/*.test.ts), Playwright booth tests (tests/e2e).

Rules
- TypeScript strict, no framework, no runtime dependencies. Node 20+ built-ins only on the server.
- GRID data and anything derived from it (pipeline/out, web/public/data) are never committed (licence). Tests that need level data skip cleanly when it is absent.
- Original art only: no Riot names, champion art, icons or logos anywhere in the game.
- Booth first: arrow keys or a gamepad only, readable from two metres, every screen leads back to the attract loop without a key press.
- Do not run npm install, builds or tests on this machine. Write the code and the tests; say which commands to run (they run on a remote sandbox).
- Keep functions small and named plainly. No dead code, no console debugging left behind.
