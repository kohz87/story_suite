// Builds the rows of the Journal's Leads and Done blocks from the offers not taken and the quests that are over.
import { h } from '../../kit/dom.js';
import { journalRow } from './journal-row.js';
import { can } from '../../runtime/can.js';

const OUTCOME = Object.freeze({ done: 'done', failed: 'failed', gaveup: 'given up', declined: 'declined', lapsed: 'lapsed' });
const HOW_TO_TAKE = 'You take a lead by saying so in the story. An offer lapses at its deadline, or 2 days later if you spoke of it.';
const joined = (...parts) => parts.map(part => String(part ?? '').trim()).filter(Boolean).join(' · ');

/** One row for each lead: its pay (RPG only), else when it lapses ("open" without a date); the detail says who, where, what was heard and how to take it. */
export function leadRows(leads = [], { rpg = true } = {}) {
  return leads.map((lead, i) => {
    const pay = rpg ? lead.reward ?? '' : '';
    const lapses = lead.lapses ? `lapses ${lead.lapses}` : '';
    return journalRow({
      id: `lead-${i}`, title: lead.title, value: pay || lapses || 'open',
      detail: [joined(lead.from, lead.where, pay ? lapses : ''), lead.summary, HOW_TO_TAKE],
    });
  });
}

/** One row for each closed quest: how it ended; the detail has the reason, the pay (RPG only) and Remove. ctx = { command, refresh }. */
export function doneRows(journal = {}, ctx = {}) {
  const rpg = journal.rpg !== false;
  return (journal.closed ?? []).map((quest, i) => {
    const send = () => ctx.command?.('quest.delete', { id: quest.id })?.then?.(() => ctx.refresh?.());
    return journalRow({
      id: quest.id || `done-${i}`, title: quest.title, value: OUTCOME[quest.outcome] ?? quest.outcome,
      detail: [
        joined(quest.detail, rpg ? quest.paid : ''),
        quest.id && can(ctx, 'quest.delete') ? h('button', { type: 'button', class: 'jnl-act', 'aria-label': `Remove ${quest.title}`, onClick: send }, 'Remove') : null,
      ],
    });
  });
}
