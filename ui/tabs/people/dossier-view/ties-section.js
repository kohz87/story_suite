// Builds the Ties section: one box per known tie (its round portrait, name and line). A tie with a person id is a button that opens that dossier through openPerson.
import { h } from '../../../kit/dom.js';
import { tieDisc } from '../dossier/tie-disc.js';
import { sectionHead } from './blocks.js';

/** One tie's box. */
function tieBox(t, openPerson) {
  const body = [tieDisc(t, 'a'), h('span', { class: 'dtx' }, h('b', null, String(t.name ?? '')), t.line ? h('p', null, String(t.line)) : null)];
  return t.personId
    ? h('button', { type: 'button', class: 'db1 dtie', dataset: { personId: String(t.personId) }, onClick: () => openPerson?.(t.personId) }, body)
    : h('div', { class: 'db1 dtie' }, body);
}

/** The section for `d`, or null with no ties. `opts.openPerson(id)` opens a tie's dossier (a tie without an id is not a button). */
export function tiesSection(d, { openPerson } = {}) {
  const ties = (Array.isArray(d.ties) ? d.ties : []).filter(t => t && t.name);
  if (!ties.length) return null;
  return h('section', { class: 'dsec', dataset: { section: 'ties' } }, sectionHead('Ties', String(ties.length)), h('div', { class: 'dgrid dties' }, ties.map(t => tieBox(t, openPerson))));
}
