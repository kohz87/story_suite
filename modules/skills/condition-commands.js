// The wounds and strain commands of the skills module, by name: a hit, a heal, a rest, a check's strain and healing by time. Merged into the
// skills module's commands (commands.js). Public face: the map.

import { hitReader } from './condition-hit-command.js';
import { healReader, restReader } from './condition-rest-command.js';
import { strainFromTry } from './condition-strain-command.js';
import { healByTime } from './condition-time-command.js';

export const conditionCommands = Object.freeze({
    'skills.hit': hitReader,
    'skills.heal': healReader,
    'skills.rest': restReader,
    'skills.strain': strainFromTry,
    'skills.timeHeal': healByTime,
});
