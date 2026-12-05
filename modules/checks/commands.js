// The checks module's commands, by their names: the player's actor setting and the roll every check makes (the pre-roll and the `? check` line
// both come through `checks.roll`) and taking back a roll the story never reached. Public face: the map of the handlers.

import { checksActor } from './actor-command.js';
import { checksRoll } from './roll-command.js';
import { checksUnreached } from './unreached.js';

export const commands = Object.freeze({ 'checks.actor': checksActor, 'checks.roll': checksRoll, 'checks.unreached': checksUnreached });
