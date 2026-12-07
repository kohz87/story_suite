// Choices and Inner chatter: their prompt blocks. The format heads stay code-owned; the wording (what kind of choices, how many; what a thought is) is editable.
// The default wording with its `[[max]]` and `[[chars]]` values composes to the grammar line the narrator has always been sent (prompt-grammar.js).

import { choiceValues, chatterValues } from './prompt-grammar.js';

// (the chatter cap is the reader's own setting, read through the module settings the prompt host hands over)
const chatterNow = settings => chatterValues(settings?.('story-block')?.chatterMax);

export const CHOICE_BLOCKS = Object.freeze([
    { id: 'scene.choice.format', module: 'scene', title: 'Choices: the line shape', kind: 'format', text: '? choice Climb the wall' },
    {
        id: 'scene.choice.wording', module: 'scene', title: 'Choices: what kind, how many', kind: 'wording', formatId: 'scene.choice.format', values: choiceValues,
        text: '(2 to [[max]] lines at the end: short next moves the reader\'s character could make, at most [[chars]] characters each; the reader picks, code never acts on them)',
    },
]);

export const CHATTER_BLOCKS = Object.freeze([
    { id: 'scene.chatter.format', module: 'scene', title: 'Inner chatter: the line shape', kind: 'format', text: '~ chatter Name:' },
    {
        id: 'scene.chatter.wording', module: 'scene', title: 'Inner chatter: what a thought is', kind: 'wording', formatId: 'scene.chatter.format', values: chatterNow,
        text: '…a short unspoken thought, one line for each NPC in the scene who has something on their mind, and always one for each companion travelling with {{user}} (an animal\'s is a feeling or an urge, not words), up to [[max]] (only NPCs in the scene, at most [[chars]] characters; nobody hears it, so the story never reacts to it)',
    },
]);
