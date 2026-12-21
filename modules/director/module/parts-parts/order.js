// Story Director v2: the parts in their fixed order.

import { part as tracker } from '../../../time/tracker/index.js';
import { part as time } from '../../../time/index.js';
import { part as atlas } from '../../../atlas/atlas/index.js';
import { part as chronicle } from '../../../world/chronicle/index.js';
import { part as world } from '../../../world/world/index.js';
import { part as away } from '../../../people/away/away-part.js';
import { part as cast } from '../../../cast/cast/index.js';
import { part as names } from '../../../cast/names/index.js';
import { part as pulse } from '../../../world/pulse/effects.js';
import { part as encounters } from '../../../world/encounters/index.js';
import { part as arc } from '../../../arc/index.js';
import { part as ripples } from '../../../world/ripples/index.js';
import { part as ready } from '../../ready/index.js';
import { part as notebook } from '../../notebook/index.js';
import { part as notebookCall } from '../../notebook-call/index.js';
import { part as lives } from '../../lives/index.js';
import { part as screens } from '../../screens/index.js';


/** The parts in their fixed order: [id, part]. The order is the static prompt's and the tail's order. `ready` is first: its one kept line must be within the module's four; `notebook` (its secrets) comes next; `notebookCall` (the made-up secret call after a reply) has no prompt line. `lives` comes after the chronicle: its draw reads the day the world's step left. */
export const PARTS = Object.freeze([['ready', ready], ['notebook', notebook], ['tracker', tracker], ['time', time], ['atlas', atlas], ['chronicle', chronicle], ['world', world], ['away', away], ['cast', cast], ['names', names], ['pulse', pulse], ['encounters', encounters], ['arc', arc], ['ripples', ripples], ['lives', lives], ['notebookCall', notebookCall], ['screens', screens]]);
