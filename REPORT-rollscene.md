# Report: rollscene

## What changed
- `modules/assist/classifier-parts/prompt.js`: the dc line replaced with the owner's wording; `PROMPT_BUDGET` 800 -> 950; `classifierPrompt(message, skills, companions, scene)` puts the scene line after the companions line and before the message. The head is untouched otherwise (first and identical for every message). `MESSAGE_LIMIT` unchanged.
- New `modules/assist/classifier-parts/scene-line.js` (3 exports): `sceneOf(view, chat, index)` reads `scene.place`, `time.now` (day part by the cast module's `timeOfDay`: night/dawn/morning/midday/afternoon/evening), `scene.weather`, and the last non-user reply before the reader's message; `storyText` strips reasoning, the Changes block, hidden comments (also an unclosed one), lines starting with + - ~ ?, and collapses whitespace; `sceneLine(scene, room)` builds `The story just before the message: <place>, <time>, <weather>. "…<last ~400 code points>"`. Unknown parts are left out; with none, the line starts with the quote; no reply means no quote; nothing known means no line. Macros are defused (`defuseMacros`) and `"""` becomes `'''`.
- `create.js` passes `sceneOf(view, messages, index)` (a swipe reads the reply before the reader's message).
- Budget order: the quote is shortened first (then dropped); head and message are never cut.
- Docs: CHANGELOG line, detail entry, `docs/codemap/jobs.json`, `npm run codemap`.

## Tests
- New `tests/modules/assist/classifier-scene.test.js` (6 tests): full line with no leaks (Changes block, comment, change lines), unknown parts and empty cases, long reply cut at a word with leading "…", macro/quote defusing, budget order, and beforeGenerate (including swipe).
- Updated `classifier.test.js` (budget 950, prompt now includes the scene) and `rollchain-prompt.test.js` (new dc line pinned, scene line in the party prompt).
- `tests/modules/assist`: 163 pass, 0 fail. `npm run test:suite`: 7980 tests, 7977 pass, 0 fail, 2 skipped, 1 todo (run before a last export-only tidy; assist tests re-run after it). `npm run check` ok; `git diff --check` clean. No static-prompt golden change was needed.

## Prompt size (tokens = chars/4)
- Typical (1 own skill, 1 companion, short message, 400-char quote): 428 -> 546.
- Worst (3 own skills, 6 companions with 12 skills each, 800-char message, 400-char quote): 728 -> 845 (limit 950).
- The "before" figures already include the longer dc line (about +30 tokens); the old head was 356 tokens, the new one 386.

## Notes
- Replay: unchanged. The prompt is built from the view and chat at send time; only the answer is stored (precheck receipt), so no rule mark is needed.
- Unsure: in practice the quote never needs shortening (worst case is 845 of 950); the shortening is a safety net. A `weather` line only appears when the weather feature is on (the query is absent otherwise). Reply lines beginning with `-`, `+`, `~`, `?` are dropped as the spec says, so a prose line starting with a dash is lost from the quote.
