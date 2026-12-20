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

// The Director's secrets, in counts alone (director.ready.status): no name, title or id may stand here. Null while its switch is off.
function directorLine(counts) {
  if (!counts) return null;
  const n = key => (Number.isSafeInteger(counts[key]) ? counts[key] : 0);
  return `Director: on. ${n('met')} ${n('met') === 1 ? 'person' : 'people'} with secrets met, ${n('ready')} ready. Asked ${n('asked')}, told ${n('told')}, held ${n('held')}, missed ${n('missed')}.`;
}

/**
 * `answers`: { problems: selectProblems() output (ui/select/tools.js: { items, rebuild }), sent: selectSent() output or null (its `total` is the prompt size),
 * reply: { changeLines: { read, of } | null, helpers: [names that ran] } | null, director: director.ready.status's counts or null }.
 * → { needs: { count, items: [{ text, reply, module, rebuild? }] }, reply: { promptTokens, changeLines, helpers }, director: line | null, tools: DIAGNOSTIC_TOOLS }.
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
    director: directorLine(a.director),
    tools: DIAGNOSTIC_TOOLS,
  };
}
