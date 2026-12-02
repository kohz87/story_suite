// The budgets' current use: how much of each limit the last reply and the next reply's prompt took. Shown as "used / limit" on Diagnostics › This reply and next to each limit on Settings › Budgets.

// The four budgets, in the order the page lists them. `key` is the settings key (host.* or people), `name` the words, `unit` how a figure reads.
const BUDGETS = [
  { key: 'tailBudget', name: 'Notes per reply', unit: 'tokens', color: '#f0b84a' },
  { key: 'contextShare', name: 'Share of the context', unit: '%', color: '#5aa0ff' },
  { key: 'maxChangeLines', name: 'Change lines per reply', unit: 'lines', color: '#c08aff' },
  { key: 'peopleBlockBudget', name: 'People block', unit: 'tokens', color: '#7fd18f' },
];

const fmt = n => Number(n).toLocaleString('en-US');
const num = value => (Number.isFinite(Number(value)) && value !== null && value !== '' ? Math.round(Number(value)) : null);

// One figure with its unit: "1,200 tokens", "35%", "23 lines". Null (not known yet) reads as a dash.
function figure(n, unit) {
  if (n === null) return '—';
  if (unit === '%') return `${fmt(n)}%`;
  return unit === 'lines' ? `${fmt(n)} lines` : `${fmt(n)} tokens`;
}

/**
 * `sent`: the next reply's figures (ui/select/tools.js selectSent: `used` = the notes' tokens, `total` = the whole prompt Story Suite
 * takes, `room` = the tokens the prompt may take, or null when the context size is not known), or null with no chat.
 * `reply`: the newest story reply's change lines (ui/select/diagnostics-reply.js: `changeLines: { read, of }`), or null with none.
 * `people`: the NPC State block the last reply was sent with (modules/people/runtime/runtime-injection.js injectionPreview():
 * `{ sending, estimatedTokens }`), or null when NPC State gives no preview.
 * `limits`: the settings now in force: { tailBudget, contextShare, maxChangeLines, peopleBlockBudget }.
 * → [{ key, name, unit, used, limit, pct, color, text }] in the page's order. `used` is null when it is not known yet (no chat, no reply,
 * no preview); `pct` is the bar's width (0 to 100); `text` is "used / limit" in the unit ("1,200 tokens / 1,500 tokens", "35% / 40%").
 */
export function budgetUse({ sent = null, reply = null, people = null, limits = {} } = {}) {
  const room = num(sent?.room);
  const used = {
    tailBudget: num(sent?.used),
    contextShare: room && num(sent?.total) !== null ? Math.round((num(sent.total) / room) * 100) : null,
    maxChangeLines: num(reply?.changeLines?.of),
    peopleBlockBudget: people ? (people.sending ? num(people.estimatedTokens) : 0) : null,
  };
  return BUDGETS.map(({ key, name, unit, color }) => {
    const limit = num(limits?.[key]);
    const got = used[key];
    const pct = got !== null && limit > 0 ? Math.min(100, (got / limit) * 100) : 0;
    return { key, name, unit, used: got, limit, pct, color, text: `${figure(got, unit)} / ${figure(limit, unit)}` };
  });
}
