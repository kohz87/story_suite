// The Diagnostics page fixture: the mock's two notes, this reply's numbers and the tools rows (play-strip/admin.html).
import { selectDiagnostics } from '../select/diagnostics.js';
import { budgetBar } from '../select/budget-bar.js';

export const DIAGNOSTICS = selectDiagnostics({
  problems: {
    items: [
      { module: 'story-block', code: 'TIME', message: 'The last reply’s time line was read as a clock time only; check the date', reply: 67 },
      { module: 'npc-state-delta', code: 'FILL', message: 'Sai’s background is still empty; a fill-in is queued', reply: 69 },
    ],
    rebuild: null,
  },
  sent: { used: 551, total: 8940, room: 24000, people: 2100 },
  reply: { changeLines: { read: 23, of: 23 }, helpers: ['NPC State refresh'] },
});

// The budget bar under Settings and Diagnostics: Notes near its limit, the rest well within.
export const BUDGET_BAR = budgetBar({
  sent: { used: 1250, total: 8940, room: 24000, people: 3400 }, reply: { changeLines: { read: 6, of: 12 }, helpers: [] },
  limits: { tailBudget: 1500, contextShare: 40, maxChangeLines: 150, peopleBlockBudget: 4000 },
});
