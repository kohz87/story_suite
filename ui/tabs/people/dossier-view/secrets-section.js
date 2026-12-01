// Builds the Secrets section: an opened secret shows its title and text; a locked one is a greyed bar that shows only the rule that opens it.
// A locked secret's title and text are never read, so an unopened secret is never revealed, even when the data carries them.
import { h } from '../../../kit/dom.js';
import { sectionHead } from './blocks.js';

/** One secret. An opened one: its rule as the head, then its title and text. A locked one: "Locked" and the opening rule, greyed. */
function secretBox(s) {
  if (s.open) {
    const text = [s.title, s.text].filter(Boolean).join('. ') || 'A secret';
    return h('div', { class: 'dsc open', dataset: { open: 'true' } },
      h('b', null, String(s.title ?? 'A secret')),
      h('span', { class: 'dsc-op' }, s.rule ? `✓ ${s.rule}` : '✓ Opened'),
      h('p', null, text));
  }
  return h('div', { class: 'dsc lock', dataset: { open: 'false' } },
    h('span', { class: 'dsc-lk' }, 'Locked'),
    h('p', null, s.rule ? String(s.rule) : 'Opens with the story'));
}

/** The section for `d`, or null when the dossier has no secrets at all. */
export function secretsSection(d) {
  const { opened = 0, total = 0, items = [] } = d.secrets ?? {};
  if (!total && !items.length) return null;
  const hidden = Math.max(0, total - opened);
  return h('section', { class: 'dsec', dataset: { section: 'secrets' } },
    sectionHead('Secrets', `${opened} opened · ${hidden} hidden`),
    h('div', { class: 'dsecs' }, items.filter(Boolean).map(secretBox)));
}
