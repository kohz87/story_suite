// Diagnostics › Model calls (owner, 3 Dec): the session's call log (core/diagnostics-parts/call-log.js) as rows for the list: what each call was for
// in plain words, the connection and model, how long, how it ended (tone and word), the sizes, and a summary of the last ten minutes.

const OUTCOMES = Object.freeze({
  ok: { tone: 'ok', word: 'ok' }, empty: { tone: 'warn', word: 'empty answer' }, timeout: { tone: 'bad', word: 'timed out' },
  failed: { tone: 'bad', word: 'failed' }, cancelled: { tone: 'warn', word: 'cancelled' }, busy: { tone: 'warn', word: 'not sent: busy' },
});
const WHO = [
  [/\(pre-roll\)/, 'Pre-roll check'], [/\(safety net\)/, 'After-reply reader'], [/\(repair/, 'Repair of a missing block'], [/\(fight setup\)/, 'Fight set-up'],
  [/\(rolls\)/, 'Rolls'], [/^models-test$/, 'Models page Test'], [/^Story reply$/, 'Story reply'], [/^NPC State/, null], [/arc/i, 'Arc planner'], [/cast/i, 'Off-screen cast'],
  [/world|chronicle|director/i, 'World and Director'],
];
const pad = n => String(n).padStart(2, '0');
const clock = at => { const d = new Date(at); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const secs = ms => (Number.isFinite(ms) ? (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`) : '—');
const count = n => Number(n).toLocaleString('en-US');

/** What a call was for, in plain words. */
export function callLabel(row) {
  const who = String(row?.who ?? ''), feature = String(row?.feature ?? '');
  // (the Director's cast calls name no feature: told by their own first words)
  if (/off-screen cast/i.test(String(row?.system ?? '').slice(0, 200))) return 'Off-screen cast';
  for (const [re, word] of WHO) if (re.test(who) || (word === 'Arc planner' && re.test(feature))) return word ?? who;
  return who ? who.replace(/^[a-z]/, c => c.toUpperCase()) : 'A model call';
}

/**
 * `rows`: callLog() (newest first); `problemsOnly`: only those that did not end ok. → { rows: [view], summary: { calls, problems, slowest } }.
 * A view: { id, time, label, connection, model, took, tone, word, sizes, limits, row (the kept call) }.
 */
export function selectModelCalls(rows, { problemsOnly = false, now = Date.now() } = {}) {
  const all = (Array.isArray(rows) ? rows : []).map(row => {
    const end = OUTCOMES[row.outcome] ?? OUTCOMES.failed;
    return {
      id: row.id, time: clock(row.at), label: callLabel(row), connection: row.profile ? row.profile : 'the chat\'s connection', model: row.model || '',
      took: secs(row.ms), tone: end.tone, word: end.word, problem: end.tone !== 'ok',
      sizes: `${count((row.system?.length ?? 0) + (row.prompt?.length ?? 0))} → ${count(row.answer?.length ?? 0)} chars`,
      limits: [row.maxTokens ? `max ${row.maxTokens} tokens` : '', row.timeoutMs ? `${secs(row.timeoutMs)} limit` : ''].filter(Boolean).join(' · '),
      row,
    };
  });
  const recent = all.filter(view => now - view.row.at <= 10 * 60 * 1000);
  const slowest = recent.filter(view => Number.isFinite(view.row.ms)).sort((a, b) => b.row.ms - a.row.ms)[0] ?? null;
  return {
    rows: problemsOnly ? all.filter(view => view.problem) : all,
    total: all.length, problems: all.filter(view => view.problem).length,
    summary: { calls: recent.length, problems: recent.filter(view => view.problem).length, slowest: slowest ? `${slowest.label} ${slowest.took}` : '' },
  };
}
