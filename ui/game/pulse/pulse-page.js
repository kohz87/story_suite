// Builds the Pulse and checks page: World pulse and Recent pulses on the left; Checks, Check numbers and Recent checks on the right (one column on a phone).
// vm = the view-model of ui/select/game-pulse.js; ctx = { setSetting(key, value), onReset(rows), memo }.
import { h } from '../../kit/dom.js';
import { pageHead, sectionLabel } from '../page-head.js';
import { buildWorldPulse } from './world-pulse.js';
import { buildRecentPulses } from './recent-pulses.js';
import { buildChecksCard } from './checks-card.js';
import { buildCheckNumbers } from './check-numbers.js';
import { buildRecentChecks } from './recent-checks.js';

const WORDING = 'Wording (when to call a check, how to tell each result): Settings › Prompts and card › Checks. The ? check line shape is fixed.';

/** Builds the page from the view-model above. */
export function buildPulsePage(vm = {}, ctx = {}) {
  return h('section', { class: 'gpage gpulse', dataset: { page: 'pulse' } },
    pageHead('Pulse and checks'),
    h('div', { class: 'gcols' },
      h('div', { class: 'gcol' },
        sectionLabel('World pulse'), buildWorldPulse(vm.pulseRows ?? [], ctx),
        vm.pulse?.quiet ? h('p', { class: 'ghint', role: 'status' }, 'Quiet scene: no pulse until the scene changes.') : null,
        sectionLabel('Recent pulses'), buildRecentPulses(vm.recentPulses ?? [], { shown: vm.shown === true })),
      h('div', { class: 'gcol' },
        sectionLabel('Checks'), buildChecksCard(vm.checkRows ?? [], ctx),
        sectionLabel('Check numbers', 'the code rolls; you set the numbers'), buildCheckNumbers(vm.numbers ?? {}, { ...ctx, memo: ctx.memo ?? {} }),
        h('p', { class: 'ghint' }, WORDING),
        sectionLabel('Recent checks'), buildRecentChecks(vm.recentChecks ?? []))));
}
