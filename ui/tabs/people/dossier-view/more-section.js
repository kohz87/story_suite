// Builds the More section: Also called (aliases), Born (the profile's age line), Home, then the reader's custom fields as one box each ("label" over "value").
import { h } from '../../../kit/dom.js';
import { sectionHead, factBox, factGrid } from './blocks.js';

/** The custom field boxes from `rows` ([label, value] pairs); pairs without a label or a value are skipped. */
export function customBoxes(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter(r => Array.isArray(r) && r[0] && r[1] !== null && r[1] !== undefined && r[1] !== '')
    .map(([label, value]) => factBox(String(label), String(value)));
}

/** The section for `d`, or null when none of its boxes has text. */
export function moreSection(d) {
  const p = d.profile ?? {};
  const grid = factGrid([
    factBox('Also called', p.aliases ?? null),
    factBox('Born', p.age ?? null),
    factBox('Home', p.home ?? null),
    ...customBoxes(p.custom),
  ]);
  return grid ? h('section', { class: 'dsec', dataset: { section: 'more' } }, sectionHead('More'), grid) : null;
}
