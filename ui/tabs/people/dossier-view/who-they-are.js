// Builds the Who they are section from the profile: Personality, Voice, Background and Habits, then Wants (the profile's goal), Likes, Dislikes and Knows when stored, each in its own box (the short ones last, so they pair).
import { h } from '../../../kit/dom.js';
import { sectionHead, sectionTitles, factBox, factGrid } from './blocks.js';

const listed = rows => (Array.isArray(rows) && rows.length ? rows.join('; ') : null);
const tastesOf = (rows, word) => listed((Array.isArray(rows) ? rows : []).filter(([label]) => label === word).map(([, item]) => item));

/** The section for `d`, or null when the profile has none of its boxes. */
export function whoSection(d) {
  const p = d.profile ?? {};
  const likes = tastesOf(p.tastes, 'Likes') ?? listed(p.likes);
  const grid = factGrid([
    factBox('Personality', p.personality ?? null),
    factBox('Voice', p.speech ?? null),
    factBox('Background', p.background ?? null),
    factBox('Habits', listed(p.habits)),
    factBox('Wants', p.goal ?? null),
    factBox('Likes', likes),
    factBox('Dislikes', tastesOf(p.tastes, 'Dislikes')),
    factBox('Knows', listed(p.knows)),
  ]);
  return grid ? h('section', { class: 'dsec', dataset: { section: 'who' } }, sectionHead(sectionTitles(d).who), grid) : null;
}
