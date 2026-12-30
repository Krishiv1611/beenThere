# Small trials before we chose our proof, December 30, 2026

These are trials to see if the measuring works. **They are not results for the entry.** The scripts stood in `private/trial/scripts` on one laptop.

| Trial | What came out | What it means |
|---|---|---|
| **Planted faults** (task 087f65): 12 of 69 possible faults in `src/lib/gate.ts` and `src/lib/family.ts`, one at a time, family and core tests only | 9 noticed, 3 not. A copy without a fault passed. 58 s with 4 copies side by side, so all 69 take about 6 minutes | Not noticed, all in `family.ts`: line 87 (which films signed back go with a deleted answer), line 113 (whose link is closed last when a page is deleted), line 139 (when IRIS's words are shown). Look at these first |
| **Failures for hours** (task ea5459): `npm run test:online`, one round | Every mode: 20 of 20 simulated judges reached Rosa's film. One round took 90 s | About 40 rounds an hour. Sign-Speak and the storage are stand-ins |
| 300 question pairs that Quora's people labelled, among 8 other films. Pairs: [QQP](https://gluebenchmark.com/tasks), development part, family words only | Different question, but that film offered as the answer: 54 of 150 (first rule 129, word rule 43). Same question, film offered first: 78 of 150 (first rule 140, word rule 57) | Works without us writing a question. These pairs are now seen |
| 40 questions from [StoryCorps' list](https://storycorps.org/participate/great-questions/) to the sample family with five films | "Never told" 34, "may have told you" 4, a film as the answer 2, and both fit in our own reading | Works. These 40 are now seen |
| Accessibility rules (axe) on rivals' public pages | Ours: 0 rules broken on 3 pages. Four rivals: 0, 0, 1 and 1 | Rivals are as good here, so it proves nothing. Dropped |
| A fresh copy on Windows: `npm ci` and `npm test` | Installed. **1 of 71 tests failed** | See below |

## Broken in a fresh Windows copy

`tests/signer-guide.test.ts`, "the mail can be sent as it is", fails when Git changes line endings on checkout (`core.autocrlf=true`, common on Windows). The test looks for `\n---\n` and the file then has `\r\n`. The app itself is not touched, but a judge who runs `npm test` there sees a failure, while README says 71 tests. Not repaired in this step.

Linux was not tried: Docker is not running on this laptop. The test of 640 against 1280 pixels was not tried: there is no API key here.
