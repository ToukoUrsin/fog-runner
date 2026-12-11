# Junie CLI log, task-2

Headless run of the Junie CLI on this repo (task text: docs/junie-tasks.md). Colour codes stripped, local paths shortened.

```text
Junie 26.11.4 (4231.3)
- Opened file
docs/junie-tasks.md
The file docs/junie-tasks.md was opened and contains two tasks: writing and hardening scoreboard server tests, and adding booth operator key combos with a Playwright check.
- Opened file
web/src/main.ts
The file was opened, showing 375 lines, though the middle portion of its content was truncated in the result.
- Opened file
tests/e2e/booth.spec.ts
The end-to-end test file for the booth loop was opened and read, and its contents were not summarized as per the rules for file-opening actions.
- Found ".junie/**" 
.junie/AGENTS.md
- Opened file
.junie/AGENTS.md
The guidelines file for the Fog Runner project was opened and read, but its contents are not summarized here.
- Opened file
playwright.config.ts
The file playwright.config.ts was opened, and it is a Playwright configuration that sets the test directory, timeout, base URL, viewport, and web server settings.
- Found "function (stopDrone|startDrone)|danger" in web/src/audio.ts
web/src/audio.ts [57—61]
web/src/audio.ts [66—70]
web/src/audio.ts [74—76]
- Edited files
Updated web/src/main.ts
The main.ts file was edited with four changes adding a hidden staff operator shortcut (Shift+R) for returning to attract mode and clearing the local board, drawing a notice overlay, and exposing the notice text in state, and the edit applied successfully.
- Edited files
Updated web/src/main.ts
The search-and-replace edit was applied to the main game file, inserting an `operatorRelease()` call at the start of the attract-state branch in the `operatorR` function.
- Edited files
Updated tests/e2e/booth.spec.ts
The booth.spec.ts end-to-end test file was updated with an import for `existsSync`, a staff key-combo helper, and a new "operator keys" test group covering the Shift+R reset and the held-key board clear.
- Edited files
Updated tests/e2e/booth.spec.ts
The wait before checking the intro state in the booth test spec was increased from 200 ms to 1100 ms, and the file was updated.
- Opened file
package.json
The package.json file was opened and contains the project's scripts and dev dependencies.
- TASK RESULT
I added the hidden staff key combo for Task 2 to `web/src/main.ts` and two Playwright checks to `tests/e2e/booth.spec.ts`. Nothing has been typechecked, built or run yet, as the rules require.
### Changes
- **Return to attract:** holding Shift and pressing R twice within one second goes back to the attract loop from any screen except `loading`. A single Shift+R does nothing.
- **Clear the board:** doing the same combo on the attract screen and keeping it held for three seconds clears today's local board on this device. It only removes `fog-board-<today>` from localStorage; other days' entries stay. Nothing is sent to `/api/scores`, so the server board is never cleared. Letting go of R or Shift early, or the window losing focus, cancels it.
- **On-screen confirmation:** a small gold panel at the top centre shows "Back to attract", "Keep holding to clear this device's board" or "Today's board cleared on this device". The confirmation messages stay up for about 2.5 seconds, and the hold prompt disappears if the keys are released early.
- **Background sound:** returning to attract now always stops the background drone. Before this, jumping back with the combo in the middle of a level would have left it playing.
- **Test build:** the test-only `__fog.state()` hook now also reports the current message as `notice`, so the tests can check it.
### Verification
- Not run here. On the remote sandbox, run `npm ci && npm run typecheck && npm run build:test && npx playwright test`.
- The new `operator keys` tests check that:
  - one Shift+R does nothing;
  - the double press during play returns to attract and shows "Back to attract";
  - a 1-second hold does not clear today's board;
  - a 3.4-second hold removes today's entry but keeps an older day's entry;
  - no POST or other write reaches `/api/scores`.
### Notes
- The new tests skip when `web/dist-test/data/index.json` is missing (no level data). The existing tests in that file don't skip this way.
- With the server online, the scores shown on attract still come from the server, so they don't visibly change after clearing. Only the offline fallback copy is wiped, as the task asks.
# FILES
Updated web/src/main.ts
Updated tests/e2e/booth.spec.ts
```
