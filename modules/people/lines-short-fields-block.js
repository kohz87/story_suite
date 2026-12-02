// NPC State's wording for keeping the dossier fields short (owner approved 2 Dec 09:31, reworded 09:58), as one wording block of the one-pass NPC CHANGES
// rules (lines-prompt-blocks.js takes it into the rules in order). Pure data: the block is read through the prompt blocks, never edited in code.

export const SHORT_FIELDS_PROMPT_BLOCK = Object.freeze({
    id: 'npc-state.lines.short-fields',
    module: 'npc-state',
    title: 'NPC State: short dossier fields',
    kind: 'wording',
    text: 'Keep each dossier field short: Personality, Speech and Background in two or three short sentences; Mannerisms as a short list, one item per line. When something changes, rewrite the field instead of adding to it.',
});
