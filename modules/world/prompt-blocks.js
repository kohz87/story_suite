// Story Director's world prompt blocks: the schedule's pacing and cues, the While-away cues, the change instruction of the v1 note, the World pulse sentence,
// the Chronicle's world and faction lines and its two fixed paragraphs, and the [Earlier days] sentence. The code-read tags ([World], [Earlier days],
// the change envelope) are values, not wording, so the reader's text never holds them.

const block = (id, title, kind, text, values) => Object.freeze({ id, module: 'story-director', title, kind, text, ...(values ? { values } : {}) });

// The change block's envelope as the code reads it (the v1 note's <Director> block).
const ENVELOPE = '<Director>…</Director>';

export const WORLD_PROMPT_BLOCKS = Object.freeze([
    block('story-director.world.change-instruction', 'Change lines of the note (v1)', 'wording', [
        'End your reply with one [[envelope]] block of change lines, one per line:',
        '+ kind Key — summary | label: value (new; kind: agenda, event, hook, quest, clock, beat or secret)',
        '~ Key — label: value (change only what changed)',
        '- Key — reason (resolved)',
        '! Key — what happened (a due item fired)',
        'Fields: now, then, on, due, leg, arrive, shown, encounter; a quest (a job {{user}} accepted, not an errand; a job only offered: + hook with giver, reward; done or failed: - it): type, giver, goal, reward, step, due, difficulty. Dates go only in on, due and arrive, with a clock time.',
        'Write only changes, never the whole list. Never write actions for {{user}}.',
    ].join('\n'), () => ({ envelope: ENVELOPE })),
    block('story-director.world.npc-plans', 'NPC plans line', 'wording',
        'NPC State keeps who each NPC is: agenda lines give only what they plan and when.'),
    block('story-director.world.pacing', 'Pacing: the schedule', 'wording',
        'Pacing: the world keeps its schedule and the scene keeps its flow. Bring a due item in only where it fits: on-screen if {{user}} is there to see it, otherwise later as news, signs or aftermath. Never cut into or bend the current scene for a beat, and never decide what {{user}} does. What cannot fit yet happens off-screen (!) or slips (~ on: later).'),
    block('story-director.world.encounter-cue', 'Pacing: a due fight', 'wording',
        'A due fight starts when the scene reaches it: show the foes appear and stop at the first blow; the fight is resolved outside the story.'),
    block('story-director.world.away-cue', 'While away: outcomes', 'wording',
        'Show what came of them as news, signs or aftermath, not as scenes {{user}} lived through.'),
    block('story-director.world.away-record', 'While away: record each', 'wording',
        'Record each with ! Key — what came of it.'),
    block('story-director.world.away-arrival', 'While away: an arrival', 'wording',
        'An arrival: ~ Key — now: where it is.'),
    block('story-director.world.away-deadline', 'While away: a passed deadline', 'wording',
        'A passed deadline: - Key — failed, or ~ Key — due: later if it still stands.'),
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
    block('story-director.pulse.static', 'World pulse', 'wording',
        'World pulse: "World this reply" in the note is a small thing that happens around {{user}}; weave it in lightly, never resolve it for {{user}}.'),
]);
