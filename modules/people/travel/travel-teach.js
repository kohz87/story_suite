// The narrator's teaching for the "travelling with you" mark (pure): the two lines are taught while NPC State holds someone alive, so a story
// can bring a companion along from the first reply that has one. A chat with no people sends the prompt it always did.

export const TRAVEL_TEXT = Object.freeze({
    static: 'Who travels with you is kept in NPC State: someone travels with you until the story says they stay behind. Write ~ npc Name | with you: yes when they come along, and ~ npc Name | with you: no when they stay behind.',
    grammar: '~ npc Name | with you: yes/no (who travels with you: they fight on your side and show first under Here)',
});

/** Whether the lines are taught: the people store holds someone who is not dead. */
export function travelTaught(state) {
    const npcs = state?.domains?.people?.npcs;
    return Object.values(npcs && typeof npcs === 'object' ? npcs : {}).some(npc => npc && typeof npc === 'object' && npc.lifeState !== 'deceased');
}
