// Builds the Who they are section from the profile: Personality, Wants (the profile's goal), Voice and Background, each in its own box.
import { h } from '../../../kit/dom.js';
import { sectionHead, factBox, factGrid } from './blocks.js';

/** The section for `d`, or null when the profile has none of the four. */
export function whoSection(d) {
  const p = d.profile ?? {};
  const grid = factGrid([
    factBox('Personality', p.personality ?? null),
    factBox('Wants', p.goal ?? null),
    factBox('Voice', p.speech ?? null),
    factBox('Background', p.background ?? null, { className: 'wide' }),
  ]);
  return grid ? h('section', { class: 'dsec', dataset: { section: 'who' } }, sectionHead('Who they are'), grid) : null;
}
