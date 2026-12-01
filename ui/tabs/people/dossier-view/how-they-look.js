// Builds the How they look section: Appearance (the profile's looks), Wears (what they have on now, when they are here) and Keepsake (the profile's keepsake rows, "label: value").
import { h } from '../../../kit/dom.js';
import { sectionHead, factBox, factGrid } from './blocks.js';

/** The keepsake rows as one line, "label: value" each, joined with semicolons; '' when there are none. Rows that are not [label, value] pairs are skipped. */
export function keepsakeText(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter(Array.isArray)
    .map(([label, value]) => [label, value].filter(part => part !== null && part !== undefined && part !== '').join(': '))
    .filter(Boolean)
    .join('; ');
}

/** The section for `d`, or null when there is nothing on how they look. */
export function looksSection(d) {
  const p = d.profile ?? {};
  const wears = d.now && Object.hasOwn(d.now, 'where') ? (d.now.wearing || null) : null;
  const grid = factGrid([
    factBox('Appearance', p.looks ?? null, { className: 'wide' }),
    factBox('Wears', wears),
    factBox('Keepsake', keepsakeText(p.keepsakes) || null),
  ]);
  return grid ? h('section', { class: 'dsec', dataset: { section: 'looks' } }, sectionHead('How they look'), grid) : null;
}
