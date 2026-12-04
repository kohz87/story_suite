// The budgets' current use: how much of each limit the last reply and the next reply's prompt took. Shown next to each limit on Settings › Budgets and as the items of the bar under Settings and Diagnostics (ui/select/budget-bar.js).

// The four budgets, in the order the page lists them. `key` is the settings key (host.* or people), `name` the words (the unit is in the name), `color` the bar.
const BUDGETS = [
  { key: 'tailBudget', name: 'Notes per reply (tokens)', unit: '', color: '#f0b84a' },
  { key: 'contextShare', name: 'Share of the context', unit: '%', color: '#5aa0ff' },
  { key: 'maxChangeLines', name: 'Change lines per reply', unit: '', color: '#c08aff' },
  { key: 'peopleBlockBudget', name: 'People block (tokens)', unit: '', color: '#7fd18f' },
];

const fmt = n => Number(n).toLocaleString('en-US');
const num = value => (Number.isFinite(Number(value)) && value !== null && value !== '' ? Math.round(Number(value)) : null);
const figure = (n, unit) => (n === null ? '—' : `${fmt(n)}${unit}`);

/**
 * `sent`: the next reply's figures from ui/select/tools.js selectSent: `used` (the notes' tokens), `total` (the whole prompt Story Suite
 * takes, its own modules' prompts included), `room` (the tokens the prompt may take, or null when the context size is not known) and
 * `people` (the NPC State dossier's tokens only: the one limit it has, injectBudgetTokens, caps just that; the one-pass capture text is not counted). Null with no chat.
 * `reply`: the newest story reply's change lines (ui/select/diagnostics-reply.js: `changeLines: { read, of }`), or null with none.
 * `limits`: the settings now in force: { tailBudget, contextShare, maxChangeLines, peopleBlockBudget }.
 * → [{ key, name, unit, used, limit, pct, color, text }] in the page's order. `used` is null while it is not known (no chat, no room, no reply);
 * `pct` is the bar's width (0 to 100); `text` is compact, "used / limit" ("551 / 1,500", "35% / 40%", "23 / 150"), a dash for what is unknown.
 * The unit is in each name, so the line stays short enough for a phone.
 */
export function budgetUse({ sent = null, reply = null, limits = {} } = {}) {
  const room = num(sent?.room);
  const total = num(sent?.total);
  const used = {
    tailBudget: num(sent?.used),
    contextShare: room && total !== null ? Math.round((total / room) * 100) : null,
    maxChangeLines: num(reply?.changeLines?.of),
    peopleBlockBudget: sent ? num(sent.people ?? 0) : null,
  };
  return BUDGETS.map(({ key, name, unit, color }) => {
    const limit = num(limits?.[key]);
    const got = used[key];
    const pct = got !== null && limit > 0 ? Math.min(100, (got / limit) * 100) : 0;
    return { key, name, unit, used: got, limit, pct, color, text: `${figure(got, unit)} / ${figure(limit, unit)}` };
  });
}
