// Builds the More section: Also called (aliases), Born (the stored birth date with the age; the age alone is labelled Age), Home, Level, then the reader's custom fields as one box each ("label (your field)" over "value").
import { h } from '../../../kit/dom.js';
import { sectionHead, factBox, factGrid } from './blocks.js';

/** The custom field boxes from `rows` ([label, value] pairs); pairs without a label or a value are skipped. */
export function customBoxes(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter(r => Array.isArray(r) && r[0] && r[1] !== null && r[1] !== undefined && r[1] !== '')
    .map(([label, value]) => factBox(`${label} (your field)`, String(value)));
}

/** The section for `d`, or null when none of its boxes has text. */
export function moreSection(d) {
  const p = d.profile ?? {};
  const grid = factGrid([
    factBox('Also called', p.aliases ?? null),
    p.born ? factBox('Born', p.age ? `${p.born} (${p.age})` : p.born) : factBox('Age', p.age ?? null),
    factBox('Home', p.home ?? null),
    factBox('Level', p.level ?? null),
    ...customBoxes(p.custom),
  ]);
  return grid ? h('section', { class: 'dsec', dataset: { section: 'more' } }, sectionHead('More'), grid) : null;
}
