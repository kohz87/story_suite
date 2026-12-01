// One skill of the You tab: its name and rank tag, a meter toward the next rank, the short description, the Strain tag (amber, when it costs
// Strain) and the practice as "x / 100". Draws one meter view-model from ui/select/you-skills.js.
import { h } from '../../kit/dom.js';

/** → the skill's row element. */
export function skillMeter(skill) {
  const pct = Math.min(100, Math.max(0, Number.isFinite(skill.pct) ? Math.round(skill.pct) : 0));
  return h('div', { class: 'you-skill', dataset: { skill: skill.id } },
    h('div', { class: 'you-sk-top' },
      h('b', null, skill.name),
      skill.rank ? h('span', { class: 'you-rk', title: skill.word || null }, skill.rank) : null),
    h('div', { class: 'you-meter', role: 'meter', 'aria-label': `${skill.name}, ${skill.label}`, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) },
      h('i', { style: { width: `${pct}%` } })),
    h('div', { class: 'you-sk-foot' },
      h('small', { class: 'you-sk-what' }, skill.description, skill.strain ? h('em', { class: 'you-strain' }, skill.description ? ` · ${skill.strain}` : skill.strain) : null),
      h('small', { class: 'you-sk-num' }, skill.label)));
}
