// Composes the You tab: the lasting note when there is one, the Skills heading with one Edit for all of them, then every skill as a meter (two columns
// when the tab is wide), then the Trackers shown in You. No equipment here (the Bag's), and no condition (the card above shows it). Draws the `selectYou` view-model.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { skillMeter } from './skill-meter.js';
import { youAlways } from './you-always.js';
import { expectingRow } from '../../sheets/expecting-row.js';
import { startRow } from '../../sheets/start-row.js';
import { youTrackers } from './you-trackers.js';

/** ctx = { onEdit() | null (opens the Skills Edit window; none while Skills is off), onTrackers() | null (opens the Trackers window), and what the note's row asks (you-always.js) }. */
export function youTab(vm = {}, ctx = {}) {
  const skills = Array.isArray(vm.skills) ? vm.skills : [];
  return h('section', { class: 'you-tab', dataset: { tab: 'you' } },
    youAlways(vm.always, ctx),
    expectingRow(vm.expecting, ctx),
    h('div', { class: 'you-sh' },
      h('h3', { class: 'you-sct' }, 'Skills'),
      ctx.onEdit ? button({ label: 'Edit', className: 'you-edit', onClick: () => ctx.onEdit() }) : null),
    startRow(vm.start),
    skills.length
      ? h('div', { class: 'you-skills' }, skills.map(skillMeter))
      : vm.start?.length ? null : h('p', { class: 'you-note' }, ctx.onEdit ? 'No skills yet. Add one with Edit, or the story will teach you.' : 'No skills yet. The story will teach you.'),
    youTrackers(vm.trackers, ctx.onTrackers ?? null));
}
