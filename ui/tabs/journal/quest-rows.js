// Builds the Journal's Quests block body: the focused quest set off with its summary and reward, then one row for each other quest; a tap opens the quest sheet.
import { h } from '../../kit/dom.js';

const joined = (...parts) => parts.map(part => String(part ?? '').trim()).filter(Boolean).join(' · ');

/**
 * The body for `journal.quests` (null when there is none). The focus quest (journal.focusId) is the block on top; with none in focus every quest is a row.
 * ctx = { editQuest(quest) }.
 */
export function questRows(journal = {}, ctx = {}) {
  const quests = Array.isArray(journal.quests) ? journal.quests : [];
  if (!quests.length) return null;
  const rpg = journal.rpg !== false;
  const focus = quests.find(q => q.id === journal.focusId) ?? null;
  const open = q => () => ctx.editQuest?.(q);
  const late = q => (q.due?.state === 'late' ? 'late' : null);
  const due = q => (q.due ? (late(q) ? `overdue · ${q.due.date}` : q.due.date) : '');
  const label = q => ({ 'aria-label': `Open ${q.title}`, dataset: { quest: q.id } });
  const sub = focus ? joined(focus.summary || focus.step, rpg ? focus.reward : '', due(focus)) : '';
  return [
    ...(focus ? [h('button', { type: 'button', class: ['jnl-focus', late(focus)], ...label(focus), onClick: open(focus) },
      h('b', null, focus.title), sub ? h('small', null, sub) : null)] : []),
    ...quests.filter(q => q !== focus).map(q => h('button', { type: 'button', class: 'jnl-nrow', ...label(q), onClick: open(q) },
      h('span', { class: 'jnl-ntitle' }, q.title),
      h('small', { class: ['jnl-nwhen', late(q)] }, joined(rpg ? q.reward : '', due(q))))),
  ];
}
