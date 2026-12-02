// The away paragraph of NPC State's prompt (away/away-prompt.js TEXT.static), taught only while someone is followed or away, as a wording block.
// Its grammar line is the format block `npc-state.line.away` in people/grammar-prompt-blocks.js. Pure data.

export const AWAY_PROMPT_BLOCKS = Object.freeze([
    Object.freeze({
        id: 'npc-state.away.teach', module: 'npc-state', title: 'Away: when someone leaves the scene', kind: 'wording',
        text: 'When someone leaves the scene for a while (above all the people this story follows), write an away line with what they do and when they should be back; write a step line when news of them comes; write - away Name when they return. Under [Elsewhere] each away person has a line: let their story move on, and when one is due back, bring them back.',
    }),
]);
