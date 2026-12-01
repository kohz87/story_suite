// Choices and Inner chatter: their prompt blocks. The format heads stay code-owned; the wording (what kind of choices, how many; what a thought is) is editable.
// Their default values come from prompt-grammar.js, so the default text composes to the grammar line kinds.js has always sent.

export const CHOICE_BLOCKS = Object.freeze([
    { id: 'scene.choice.format', module: 'scene', title: 'Choices: the line shape', kind: 'format', text: '? choice Climb the wall' },
    {
        id: 'scene.choice.wording', module: 'scene', title: 'Choices: what kind, how many', kind: 'wording',
        text: '(2 to [[max]] lines at the end: short next moves the reader\'s character could make, at most [[chars]] characters each; the reader picks, code never acts on them)',
    },
]);

export const CHATTER_BLOCKS = Object.freeze([
    { id: 'scene.chatter.format', module: 'scene', title: 'Inner chatter: the line shape', kind: 'format', text: '~ chatter Name:' },
    {
        id: 'scene.chatter.wording', module: 'scene', title: 'Inner chatter: what a thought is', kind: 'wording',
        text: '…a short unspoken thought, one line for each NPC in the scene who has something on their mind, up to [[max]] (only NPCs in the scene, at most [[chars]] characters; nobody hears it, so the story never reacts to it)',
    },
]);
