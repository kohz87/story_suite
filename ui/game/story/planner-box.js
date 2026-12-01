// Builds the planner box: the arc the planner wrote and waits for a decision (title, premise, beats, people, threads), behind the spoiler switch, with Accept / Edit / Plan again / Discard.
// `draft` = { tag, title, premise, beats: [text], people: [name], threads: [text], text } (only `tag` while the plan is hidden); ctx = { shown, command(name, payload), onEdit(draft) }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { spoilerGate } from './spoiler-gate.js';

/** Builds the box for a waiting plan. While the plan is hidden it can still be accepted, planned again or discarded; there is nothing to edit unread. */
export function buildPlannerBox(draft, ctx = {}) {
  const shown = ctx.shown === true;
  const send = (name, payload = {}) => ctx.command?.(name, payload);
  const body = spoilerGate(shown, () => h('div', { class: 'gplan-body' },
    h('div', { class: 'gplan-head' }, h('b', null, draft.title ?? ''), h('span', { class: 'pill2' }, draft.tag)),
    draft.premise ? h('p', { class: 'ghint' }, draft.premise) : null,
    draft.beats?.length ? h('ol', { class: 'gbeats' }, draft.beats.map(beat => h('li', null, beat))) : null,
    h('p', { class: 'ghint' }, `People: ${(draft.people ?? []).join(', ') || 'none'} · Threads: ${(draft.threads ?? []).join(', ') || 'none'}`)),
  { label: 'The plan is hidden; you can accept or discard it without reading.' });
  const act = (words, id, run, primary = false) => button({ label: words, className: primary ? 'gbtn gp' : 'gbtn', dataset: { act: id }, onClick: run });
  return h('div', { class: 'gplan', dataset: { card: 'planner' } }, body,
    h('div', { class: 'gacts' },
      act('Accept', 'arc-accept', () => send('arc.accept'), true),
      shown ? act('Edit', 'arc-edit', () => ctx.onEdit?.(draft)) : null,
      act('Plan again', 'arc-plan', () => send('arc.plan', { note: '' })),
      act('Discard', 'arc-discard', () => send('arc.discard'))));
}
