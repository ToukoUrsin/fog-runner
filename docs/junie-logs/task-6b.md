# Junie CLI log, task-6b

Headless run of the Junie CLI on this repo (task text: docs/junie-tasks.md). Colour codes stripped, local paths shortened.

```text
Junie 26.11.4 (4231.3)
- Opened file
tests/server.test.ts
The test file for the booth scoreboard server was opened, and its contents were partly truncated in the output.
- Opened file
server/server.mjs
The server file was opened, showing its header comments and a route handler, but part of the file was truncated in the output.
- Found "api/scores|RATE_|429|rate limit" 
.junie/AGENTS.md [6—10]
AI_SHOWCASE.md [5—9]
docs/junie-logs/task-1.md [21—26]
docs/junie-logs/task-1.md [81—86]
docs/junie-logs/task-1.md [93—97]
...
25 files more
- Opened file
web/src/scores.ts
The file at web/src/scores.ts was opened in full, but part of its content was truncated in the displayed output.
- Edited files
Updated tests/server.test.ts
The test file tests/server.test.ts was updated with multiple edits that introduce a shared rate-limit constant, split the bad-input 400 tests into batches on fresh servers, and adjust the rate-limit test and its assertions to use that constant.
- Opened file
ci.sh
The `ci.sh` script was opened, showing it runs type checks, builds, and unit and browser tests on a clean machine, with browser tests running only when data exists.
- TASK RESULT
I fixed all 7 failures in `tests/server.test.ts`. All 7 were mistakes in the test file; I haven't run the tests, because the rules say not to here.
### Changes
- **Rank test:** it expected the wrong number. A run walking right for 130 frames scores less than the 140-frame run and more than the 120-frame one, so it ranks 2nd, and the server's answer of 2 was right. The test now expects 2 and also checks the 140 > 130 > 120 order, so a mistake like this would show up clearly.
- **Six validation tests getting 429:** the server was right here too. That test block sent 36 POSTs (2 accepted runs and 34 bad cases) to one server from one address, and the limit is 30 a minute. POSTs 31–36 (the last six cases) were correctly refused. The bad cases now go to fresh servers in batches of up to 30, all sharing the same scores folder. So the final "stores none of the rejected runs" check still covers every case.
- **Shared constant:** a `RATE_MAX_POSTS = 30` constant in the test file, matching the server's limit, now sets both the batch size and the rate-limit test.
- **Rate limit unchanged:** `server/server.mjs` still allows 30 POSTs per address per minute and counts bad requests too, so nobody can flood it with 20 KB junk bodies. That fits a real booth: a fan run takes minutes, and the booth's queue of unsent runs sends one at a time and waits 30 seconds after a 429.
### Verification
- Commands to run on the remote sandbox:
  - `npm run typecheck`
  - `npx vitest run tests/server.test.ts`
  - or the whole `./ci.sh`
### Notes
- The test names now sit under "cases 1 to 30" and "cases 31 to 34" inside the validation block.
# FILES
Updated tests/server.test.ts
exit done
```
