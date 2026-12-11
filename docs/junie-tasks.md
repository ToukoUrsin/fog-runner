# Tasks for Junie

## Task 1: scoreboard server tests and hardening
server/server.mjs keeps today's top 10 for the booth. Write tests/server.test.ts (vitest; start the server on a free port in a child process with DATA_DIR set to a temp folder) that prove:
- GET /api/scores returns today's list sorted high to low, at most 10.
- POST accepts exactly three letters A-Z (uppercased) and an integer score 0-6000; anything else is a 400 and is not stored.
- The 31st POST from one IP inside a minute is a 429.
- Scores persist to DATA_DIR/scores-YYYY-MM-DD.json and survive a server restart; a new UTC day starts an empty board.
- A body over 1 KB or invalid JSON is a 400, never a crash; /healthz answers 200.
- Static files: /, a missing file (404), and a path with ".." cannot leave WEB_ROOT.
Fix whatever the tests find in server.mjs. Keep it dependency-free.

## Task 2: booth operator keys
At a booth the staff need two things without a mouse or a reload: a hidden key combo (hold Shift and press R twice within a second) that returns to the attract loop from any screen, and the same combo held for three seconds on the attract screen to clear today's board on this device only (localStorage fallback board; the server board is never cleared from the browser). Add it to web/src/main.ts, show a small on-screen confirmation, and add a Playwright check in tests/e2e/booth.spec.ts.
