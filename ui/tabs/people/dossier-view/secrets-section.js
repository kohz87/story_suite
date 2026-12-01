// Builds the Secrets section: one box. An opened secret shows its title, the rule that opened it and its text; a locked one is a greyed bar over the rule that opens it.
// A locked secret's title and text are never read, so an unopened secret is never revealed, even when the data carries them.
import { h } from '../../../kit/dom.js';
import { sectionHead } from './blocks.js';

const opened = rule => (/^opened/i.test(rule) ? rule : ['Opened', rule].filter(Boolean).join(' · '));

/** One secret. An opened one: its title, "Opened · rule" and text. A locked one: a bar and the opening rule alone. */
function secretRow(s) {
  const rule = s.rule ? String(s.rule) : '';
  if (s.open) {
    return h('div', { class: 'dsc open', dataset: { open: 'true' } },
      h('b', null, String(s.title ?? 'A secret')),
      h('span', { class: 'dsc-op' }, opened(rule)),
      s.text ? h('p', null, String(s.text)) : null);
  }
  return h('div', { class: 'dsc lock', dataset: { open: 'false' } },
    h('i', { class: 'dsc-bar', role: 'img', 'aria-label': 'Locked' }),
    h('small', null, rule || 'Opens with the story'));
}

/** The section for `d`, or null when the dossier has no secrets at all. */
export function secretsSection(d) {
  const { opened: seen = 0, total = 0, items = [] } = d.secrets ?? {};
  if (!total && !items.length) return null;
  return h('section', { class: 'dsec', dataset: { section: 'secrets' } },
    sectionHead('Secrets', `${seen} opened · ${Math.max(0, total - seen)} hidden`),
    h('div', { class: 'db1 dsecs' }, items.filter(Boolean).map(secretRow)));
}
