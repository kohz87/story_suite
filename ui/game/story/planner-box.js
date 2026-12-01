// Builds the planner box: the arc the planner wrote and waits for a decision (premise, beats, people, threads), behind the spoiler switch, with Accept / Edit / Plan again / Discard.
// `draft` = { premise, beats: [text], people: [name], threads: [text] } or null; ctx = { shown, command(name, payload), setSpoiler(on) }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { spoilerGate } from './spoiler-gate.js';

const list = (items = []) => (items.length ? h('ul', { class: 'gplan-list' }, items.map(text => h('li', null, text))) : null);

/** Builds the box; with no draft it says that nothing is planned, and says so in its line. */
export function buildPlannerBox(draft = null, ctx = {}) {
  const shown = ctx.shown === true;
  const send = (name, payload = {}) => ctx.command?.(name, payload);
  const head = h('div', { class: 'gplan-head' }, h('b', null, 'A plan is waiting'),
    h('button', { type: 'button', class: 'gplan-switch', dataset: { act: 'plan-spoiler' }, 'aria-pressed': shown ? 'true' : 'false',
      onClick: () => ctx.setSpoiler?.(!shown) }, shown ? 'Hide the plan' : 'Show the plan'));
  if (!draft) return h('section', { class: 'gplan gplan-none', dataset: { card: 'planner' } }, head, h('p', { class: 'fine' }, 'Nothing is waiting. Plan arc now writes the next one.'));
  const body = spoilerGate(shown, () => h('div', { class: 'gplan-body' },
    h('p', null, draft.premise ?? ''),
    h('h4', { class: 'gsh' }, 'Beats'), list(draft.beats ?? []),
    h('p', { class: 'fine' }, `People: ${(draft.people ?? []).join(', ') || 'none'} · Threads: ${(draft.threads ?? []).join(', ') || 'none'}`)),
  { count: (draft.beats ?? []).length || null, label: 'The plan is hidden' });
  return h('section', { class: 'gplan', dataset: { card: 'planner' } }, head, body,
    h('div', { class: 'gplan-acts' },
      button({ label: 'Accept', tone: 'primary', dataset: { act: 'arc-accept' }, onClick: () => send('arc.accept') }),
      button({ label: 'Edit', dataset: { act: 'arc-edit' }, onClick: () => send('arc.edit', { text: draft.text ?? '' }) }),
      button({ label: 'Plan again', dataset: { act: 'arc-plan' }, onClick: () => send('arc.plan', { note: '' }) }),
      button({ label: 'Discard', tone: 'danger', dataset: { act: 'arc-discard' }, onClick: () => send('arc.discard') })));
}
