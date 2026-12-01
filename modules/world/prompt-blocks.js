// Story Director's world prompt blocks: the World pulse sentence, the Chronicle's world and faction lines and its fixed paragraphs, and the
// [Earlier days] sentence. The code-read tags ([World], [Earlier days]) are values, not wording, so the reader's text never holds them.
// The v1 note's change instruction, pacing and While-away cues stay constants: v2 never sends the first two, and the While-away recap is
// stored in replayed state, which must not hold a reader's wording. The due-fight cue is sent in the tail only, so it is a block.

const block = (id, title, kind, text, values) => Object.freeze({ id, module: 'story-director', title, kind, text, ...(values ? { values } : {}) });

export const WORLD_PROMPT_BLOCKS = Object.freeze([
    block('story-director.kind.world', 'World line', 'format',
        '+ world Name — what is changing in the wider world | state: looming|ongoing|resolved | place | factions (~ world Name — what changed; - world Name — how it ended). Write + world when anyone reports or shows news from beyond the scene (war, raids, monsters moving, trade cut off, disaster, law or price change); ~ world when news moves an existing event on. A hook is a lead to follow; news can be both.'),
    block('story-director.kind.faction', 'Faction line', 'format',
        '+ faction Name — who they are, what they want | area | stance: toward {{user}} (~ faction Name to change it; - faction Name when gone). Write + faction when a group with its own aims acts or is named as acting and is not yet known; ~ faction when its stance toward {{user}} changes after what {{user}} did, or its aims or area change; - faction when it is gone or broken up (wiped out, disbanded), never ~.'),
    block('story-director.chronicle.world-lines', 'World lines: what they are for', 'wording',
        "World lines are for what changes the wider world (a war, a plague, a calamity, a power rising or falling), never the scene's own business; a faction line for a power that shapes it. Code keeps their dates."),
    block('story-director.chronicle.events-under', 'World lines: events under way', 'wording',
        'Events under [[tag]] are under way: when time and place allow, let one move on and write its ~ world line.', () => ({ tag: '[World]' })),
    block('story-director.chronicle.world-teaching', 'World lines: standing conditions', 'wording',
        "A world line may also change the standing conditions where it happens: add `| conditions: +name, -name` (+ sets one, - lifts it), using only names from the pack's list of world conditions; the place or region on the line says where it holds. Only for what happens in this scene; write at most one world line in a reply."),
    block('story-director.backlog.cue', 'Earlier days: what the lines are', 'wording',
        'Lines under [[tag]] are what happened on past days, each with how long ago it was (counted by code): let people remember them as dated, and never invent other days.', () => ({ tag: '[Earlier days]' })),
    block('story-director.world.encounter-cue', 'Pacing: a due fight', 'wording',
        'A due fight starts when the scene reaches it: show the foes appear and stop at the first blow; the fight is resolved outside the story.'),
    block('story-director.pulse.static', 'World pulse', 'wording',
        'World pulse: "World this reply" in the note is a small thing that happens around {{user}}; weave it in lightly, never resolve it for {{user}}.'),
]);
