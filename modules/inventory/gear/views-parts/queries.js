// Builds the three gear queries (`inventory.gear`, `gear.view`, `gear.statLabels`) over the supplied readers.

import { gearAnswer } from './answers.js';
import { gearView } from './view.js';
import { GEAR } from '../stats.js';
import { membersOf, pcOf } from '../../validate-parts/party.js';
import { partyNames } from '../carry-parts/party-names.js';

/** The gear queries. `mountsOf(tools)` reads the mount rows and `loadOf(state, tools)` the reader's load picture (queries-parts/own-load.js). */
export function createGearQueries({ kit = () => false, empty = () => false, condOf, carryOf, penalty, mountsOf, loadOf, names = () => '', owners = () => [] }) {
    // The party module's roster ({ members: [{ id, name }], pc }), or null when no party module answers and no party domain is held.
    const rosterOf = (state, tools) => {
        const query = (name, args) => tools?.query?.(name, args), party = state?.domains?.party ?? null;
        // (no party module answering and no party domain: there is no roster to leave, so nobody who holds things reads as gone)
        let answers = false;
        // (the RPG answers party.actors with null once every Character is gone, but party.levels still lists those who left: that is a roster too)
        try { answers = Array.isArray(query('party.actors')) || (Array.isArray(query('party.levels')) && query('party.levels').length > 0); } catch { answers = false; }
        if (!answers && !party) return null;
        return { members: membersOf(query, party), pc: pcOf(query, party) };
    };
    // The party's names: a mount whose `where` names one of them travels with the party.
    const crewOf = (state, tools) => partyNames((name, args) => tools?.query?.(name, args), state?.domains?.party ?? null);
    return {
        'inventory.gear': (state, args, tools) => gearAnswer(state, args, { condOf, penalty, picture: loadOf(state, tools) }),
        'gear.view': (state, args, tools) => gearView(state, args, { kit, empty, condOf, carryOf, penalty, picture: loadOf(state, tools), mounts: mountsOf(tools), roster: rosterOf(state, tools), names: id => names(state, tools, id), owners: () => owners(state, tools), crew: crewOf(state, tools) }),
        // The seven stat names of the built-in RPG's sheet, in order: a fallback, so a module that runs its own stats answers instead while it is on.
        'gear.statLabels': Object.assign(() => [...GEAR.stats], { fallback: true }),
    };
}
