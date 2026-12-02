# REPORT-FIX (P1, round 2: findings of P1-check.md)
1. Code map sentences for hidden-words.js and inspect-hidden.test.js said "join words": reworded in docs/codemap/jobs.json, `npm run codemap` run (docs/codemap.md regenerated).
2. reply-view.js JSDoc: "join words and" removed.
3. modules/people/adapter/create.js: stale `people.travelling` doc comment deleted.
Merged origin/next first (clean, codemap regenerated, not hand-merged).
Tests: inspect-hidden passes; `npm run check` ok; git diff --check clean. Round 1 findings (see REPORT-FIX-prev-1026.md) stay fixed.
