// The Diagnostics page's view-model: what needs you (in plain words), this reply's numbers and the tools to look under the hood.


// The tools rows, in the page's order: `key` is the action the page sends (ui/settings/diagnostics-page.js), `label`/`hint` the words.
export const DIAGNOSTIC_TOOLS = [
  { key: 'sent', label: 'Show what’s sent', hint: 'the full prompt for the next reply' },
  { key: 'calls', label: 'Model calls', hint: 'every call: what it asked, what came back, how long' },
  { key: 'receipts', label: 'Receipts by reply', hint: 'every change each reply made' },
  { key: 'worldlog', label: 'World log', hint: 'events, news and the cast planner' },
  { key: 'chatdata', label: 'Export or import a chat’s state', hint: 'backup and restore' },
];

const text = value => String(value ?? '').trim();
const isReplanned = item => item?.code === 'REPLANNED';

/** One problem as a line for the reader: its own words, or a plain fallback. */
function needOf(item) {
  return { text: text(item.message) || 'Something in this chat needs a look', reply: Number.isInteger(item.reply) ? item.reply : null, module: text(item.module) };
}

// What the Director does by itself, in counts alone (director.ready.status, director.ready.newsStatus, director.notebookCall.status, director.lives.status): no name, title or id may stand
// here. One line for each switch that is on.
const people = n => `${n} ${n === 1 ? 'person' : 'people'}`;
const DIRECTOR_LINES = {
  secrets: n => `Director: on. ${people(n('met'))} with secrets met, ${n('ready')} ready. Asked ${n('asked')}, told ${n('told')}, held ${n('held')}, missed ${n('missed')}.`,
  news: n => `World news: on. ${n('waiting')} waiting. Asked ${n('asked')}, told ${n('told')}, held ${n('held')}, missed ${n('missed')}, dropped ${n('dropped')}.`,
  notebook: n => `Made-up secrets: on. ${n('made')} written, ${n('told')} told. This session: ${n('calls')} calls, ${n('stored')} saved, ${n('failed')} failed.`,
  lives: n => `Background lives: on. ${people(n('moved'))} moved on, ${n('told')} told.`,
};
// The pulse's beats of background lives whose marks stand, once any was told.
const beatCount = (counts, name) => (Number.isSafeInteger(counts[name]) ? counts[name] : 0);
const livesBeats = counts => (['did', 'before', 'heart'].some(name => beatCount(counts, name) > 0)
  ? ` Also told: ${beatCount(counts, 'did')} of what you did, ${beatCount(counts, 'before')} from before, ${beatCount(counts, 'heart')} ${beatCount(counts, 'heart') === 1 ? 'change' : 'changes'} of heart.` : '');
function directorLines(answers) {
  return Object.entries(DIRECTOR_LINES).flatMap(([key, line]) => {
    const counts = answers?.[key];
    if (!counts) return [];
    const text = line(name => (Number.isSafeInteger(counts[name]) ? counts[name] : 0));
    if (key === 'lives') return [`${text}${livesBeats(counts)}`];
    return [key === 'secrets' && Number.isSafeInteger(counts.signs) ? `${text} Signs shown ${counts.signs}.` : text];
  });
}

/**
 * `answers`: { problems: selectProblems() output (ui/select/tools.js: { items, rebuild }), sent: selectSent() output or null (its `total` is the prompt size),
 * reply: { changeLines: { read, of } | null, helpers: [names that ran] } | null, director: { secrets, news, notebook, lives } (the Director's status answers, each null while its switch is off) }.
 * → { needs: { count, items: [{ text, reply, module, rebuild? }] }, reply: { promptTokens, changeLines, helpers }, director: [lines], tools: DIAGNOSTIC_TOOLS }.
 * `needs.count` is what the "Needs you (n)" heading shows: the problems to look at, the planned-again notes not counted, and a rebuild entry.
 */
export function selectDiagnostics(answers) {
  const a = answers ?? {};
  const problems = a.problems ?? { items: [], rebuild: null };
  const items = (Array.isArray(problems.items) ? problems.items : []).filter(item => !isReplanned(item)).map(needOf);
  if (problems.rebuild) items.push({ text: text(problems.rebuild.title) || 'A chat part needs rebuilding', reply: null, module: text(problems.rebuild.module), rebuild: true });
  const sent = a.sent ?? null;
  const lines = a.reply?.changeLines ?? null;
  return {
    needs: { count: items.length, items },
    reply: {
      promptTokens: Number.isFinite(sent?.total) ? sent.total : null,
      changeLines: lines && Number.isFinite(lines.read) && Number.isFinite(lines.of) ? { read: lines.read, of: lines.of } : null,
      helpers: Array.isArray(a.reply?.helpers) ? a.reply.helpers.map(text).filter(Boolean) : [],
    },
    director: directorLines(a.director),
    tools: DIAGNOSTIC_TOOLS,
  };
}
