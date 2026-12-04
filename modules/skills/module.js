// The skills module as the host registers it (core/modules-list.js): id `skills`, one switch (Skills). Hidden from the Add-ons installed list:
// it is part of the suite, not an add-on. Its one capture handler dispatches by line kind (line-dispatch.js).

import { part } from './index.js';
import { applySkillsLine } from './line-dispatch.js';
import { SUITE_VERSION } from '../../core/version.js';

export const SKILLS_MODULE_ID = 'skills';

/** The module, built once. */
export const skillsModule = Object.freeze({
    id: SKILLS_MODULE_ID,
    name: 'Skills',
    version: SUITE_VERSION,
    hidden: true,
    domains: part.domains,
    commands: part.commands,
    queries: part.queries,
    context: part.context,
    promptBlocks: part.promptBlocks,
    features: part.features,
    hooks: part.hooks,
    capture: Object.freeze({
        kinds: Object.freeze(Object.fromEntries(Object.entries(part.kinds).map(([kind, spec]) => [kind, Object.freeze({ ...spec, heads: [...spec.heads] })]))),
        apply: applySkillsLine,
    }),
});
