// The Diagnostics page fixture: the mock's two notes, this reply's numbers and the tools rows (play-strip/admin.html).
import { selectDiagnostics } from '../select/diagnostics.js';

export const DIAGNOSTICS = selectDiagnostics({
  problems: {
    items: [
      { module: 'story-block', code: 'TIME', message: 'The last reply’s time line was read as a clock time only; check the date', reply: 67 },
      { module: 'npc-state-delta', code: 'FILL', message: 'Sai’s background is still empty; a fill-in is queued', reply: 69 },
    ],
    rebuild: null,
  },
  sent: { total: 8940 },
  reply: { changeLines: { read: 23, of: 23 }, helpers: ['NPC State refresh'] },
});
