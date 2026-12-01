// Builds the Pulse and checks page: World pulse and Recent pulses on the left; Checks, Check numbers and Recent checks on the right (one column on a phone).
// vm = { pulseRows, pulse, recentPulses, checkRows, checkNumberRows (or null), recentChecks, shown }; ctx = { setSetting(key, value), onReset() }.
import { h } from '../../kit/dom.js';
import { pageHead, sectionLabel } from '../page-head.js';
import { buildWorldPulse } from './world-pulse.js';
import { buildRecentPulses } from './recent-pulses.js';
import { buildChecksCard } from './checks-card.js';
import { buildCheckNumbers } from './check-numbers.js';
import { buildRecentChecks } from './recent-checks.js';

/** Builds the page from the view-model above. */
export function buildPulsePage(vm = {}, ctx = {}) {
  return h('section', { class: 'gpage gpulse', dataset: { page: 'pulse' } },
    pageHead('Pulse and checks', 'How the world moves between replies, and how a check is rolled and read.'),
    h('div', { class: 'gcols' },
      h('div', { class: 'gcol' },
        buildWorldPulse(vm.pulseRows ?? [], vm.pulse ?? {}, ctx),
        sectionLabel('Recent pulses'), buildRecentPulses(vm.recentPulses ?? [], { shown: vm.shown === true })),
      h('div', { class: 'gcol' },
        buildChecksCard(vm.checkRows ?? [], ctx),
        buildCheckNumbers(vm.checkNumberRows ?? null, ctx),
        buildRecentChecks(vm.recentChecks ?? []))));
}
