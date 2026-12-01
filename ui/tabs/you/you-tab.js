// Composes the You tab: the condition first, then the Skills heading with one Edit for all of them, then every skill as a meter (two columns
// when the tab is wide). No equipment here: that is the Bag's. Draws the `selectYou` view-model.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { conditionSection } from './condition-block.js';
import { skillMeter } from './skill-meter.js';

/** ctx = { onEdit() } (opens the Skills Edit sheet). */
export function youTab(vm = {}, ctx = {}) {
  const skills = Array.isArray(vm.skills) ? vm.skills : [];
  return h('section', { class: 'you-tab', dataset: { tab: 'you' } },
    conditionSection(vm.condition),
    h('div', { class: 'you-sh' },
      h('h3', { class: 'you-sct' }, 'Skills'),
      button({ label: 'Edit', className: 'you-edit', onClick: () => ctx.onEdit?.() })),
    skills.length
      ? h('div', { class: 'you-skills' }, skills.map(skillMeter))
      : h('p', { class: 'you-note' }, 'No skills yet. The story teaches them as you go; Edit adds one.'));
}
