// Builds the three gear queries (`inventory.gear`, `gear.view`, `gear.statLabels`) over the supplied readers.

import { gearAnswer } from './answers.js';
import { gearView } from './view.js';
import { GEAR } from '../stats.js';
import { membersOf } from '../../validate-parts/party.js';
import { partyNames } from '../carry-parts/party-names.js';

/** The gear queries. `mountsOf(tools)` reads the mount rows and `loadOf(state, tools)` the reader's load picture (queries-parts/own-load.js). */
export function createGearQueries({ kit = () => false, empty = () => false, condOf, carryOf, penalty, mountsOf, loadOf, names = () => '', owners = () => [] }) {
    // The travelling roster ({ members: [{ id, name }] }), or null when NPC State does not answer (then nobody who holds things reads as gone).
    const rosterOf = (_state, tools) => {
        let travelling = null;
        try { travelling = tools?.query?.('people.travelling', { withAway: true }); } catch { travelling = null; }
        return Array.isArray(travelling) ? { members: membersOf((name, args) => tools?.query?.(name, args), { withAway: true }) } : null;
    };
    // The party's names: a mount whose `where` names one of them travels with the party.
    const crewOf = (_state, tools) => partyNames((name, args) => tools?.query?.(name, args));
    return {
        'inventory.gear': (state, args, tools) => gearAnswer(state, args, { condOf, penalty, picture: loadOf(state, tools) }),
        'gear.view': (state, args, tools) => gearView(state, args, { kit, empty, condOf, carryOf, penalty, picture: loadOf(state, tools), mounts: mountsOf(tools), roster: rosterOf(state, tools), names: id => names(state, tools, id), owners: () => owners(state, tools), crew: crewOf(state, tools) }),
        // The seven stat names of the built-in RPG's sheet, in order: a fallback, so a module that runs its own stats answers instead while it is on.
        'gear.statLabels': Object.assign(() => [...GEAR.stats], { fallback: true }),
    };
}
