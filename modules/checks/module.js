// The checks module as the host registers it (core/modules-list.js): the checks part as one module of its own, id `checks`, so a check works with
// or without skills, RPG or not. `hidden` keeps it out of the Add-ons installed list (it is part of the suite, not an add-on).

import { part } from './index.js';
import { applyCheck } from './capture.js';
import { SUITE_VERSION } from '../../core/version.js';

export const CHECKS_MODULE_ID = 'checks';

const { grammar, heads } = part.kinds.check; // `grammar` is a function: read when the prompt is built, so a reader's edit applies

/** The module, built once. */
export const checksModule = Object.freeze({
    id: CHECKS_MODULE_ID,
    name: 'Checks',
    version: SUITE_VERSION,
    hidden: true,
    domains: part.domains,
    commands: part.commands,
    queries: part.queries,
    context: part.context,
    promptBlocks: part.promptBlocks,
    capture: Object.freeze({
        kinds: Object.freeze({ check: Object.freeze({ grammar, heads: [...heads] }) }),
        apply: applyCheck,
    }),
    settings: part.settings,
});
