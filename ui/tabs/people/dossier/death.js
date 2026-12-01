// Builds the Death section that leads a deceased or presumed-dead person's dossier: how, when, where, certainty, Mark alive and the reference line.
import { h } from '../../../kit/dom.js';
import { button } from '../../../kit/controls.js';
import { kvList, pageSection } from '../../../kit/page.js';
import { can } from '../../../runtime/can.js';
import { sectionHead } from '../dossier-view/blocks.js';

const CERTAINTY = Object.freeze({ confirmed: 'Confirmed', presumed: 'Presumed' });

/** Builds the section, or null when the person has no death record. Mark alive sends `npc.markAlive` with the person id; the reference line is the exact text the narrator gets. */
export function deathSection(d, ctx = {}) {
  const x = d.death;
  if (!x) return null;
  const rows = [['How', x.how], ['When', x.when ? [x.when, h('small', null, ' (the reply that recorded it)')] : null], ['Where', x.where ? [x.where, h('small', null, ' (where they were)')] : null], ['Certainty', CERTAINTY[x.certainty] ?? x.certainty]];
  return h('section', { class: 'dsec', dataset: { section: 'death' } }, sectionHead('Death'),
    h('div', { class: 'db1 ddeath' }, [
      kvList(rows),
      can(ctx, 'npc.markAlive') ? h('div', { class: 'brow' }, button({ label: 'Not dead? Mark alive', dataset: { act: 'mark-alive' }, onClick: () => ctx.port?.command?.('npc.markAlive', { personId: d.id }) })) : null,
      pageSection(`When the story mentions ${d.name}`,
        h('p', { class: 'remline' }, x.referenceLine),
        h('p', { class: 'fine' }, 'The exact line the narrator gets whenever the name or an alias comes up. Gender is frozen at death; only you can change it, in Edit. The dead get their own reference lines, so living people mentioned in the same scene never push them out.')),
    ].filter(Boolean)));
}
