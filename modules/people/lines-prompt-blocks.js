// NPC State's one-pass rules (the "NPC CHANGES" paragraphs of the static prompt, core/core-prompts-lines-parts/rules.js) and the travelling
// sentence, as prompt blocks in the order the rules are sent. One is sent only with a feature on (see NPC_LINES_FLAGS). The default text is
// byte for byte the rules' text. Pure data.

import { SHORT_FIELDS_PROMPT_BLOCK } from './lines-short-fields-block.js';

const block = (id, title, text) => Object.freeze({ id, module: 'npc-state', title, kind: 'wording', text });

export const NPC_LINES_PROMPT_BLOCKS = Object.freeze([
    block('npc-state.lines.header', 'NPC State: how to write the lines',
        'NPC CHANGES. Write your complete in-character reply first, exactly as you otherwise would; nothing below changes the story, its length or its voice. Then put every change to a named person in your <Changes> block, one line each, as described below. There is no other block; never write JSON, and never mention these lines in the story. Write a line only for something that happened in this reply. A line that is wrong is refused by itself and shown on the changes card; the others still count.'),
    block('npc-state.lines.goal-status', 'NPC State: goal and status',
        'goal and status describe what someone is after and what they are doing now; condition is how they are, in a few words (a nosebleed, soaked, tipsy). Write them only when they changed in this reply, or for a person who is away from the scene. Never restate an unchanged one. When one has ended, write it as "clear" (goal: clear). Never write "Unknown".'),
    block('npc-state.lines.mood', 'NPC State: mood (when on)',
        'mood is one plain word for how someone feels now (~ npc Pella Breck | mood: alarmed). Write it when it changed in this reply, for someone who appears in it. Never restate an unchanged mood and never write numbers.'),
    block('npc-state.lines.memory-field', 'NPC State: the memory line',
        'memory is one short line for something this person will remember from this reply that moved no meter (~ npc Dora Vint | memory: Astra brought back Colvin\'s body). Write it only for a real event they took part in or saw.'),
    block('npc-state.lines.where', 'NPC State: where someone is',
        'Do not write who is present; the scene says. Write where: only for a named person who is somewhere other than the scene, and only when the reply tells you where (~ npc Name | where: the harbour office). Never write where for someone in the scene, and never "Unknown".'),
    block('npc-state.lines.not-written', 'NPC State: what is not written',
        'Do not write habits, tics, personality, speech style or how someone decides. They are written later from several scenes. The one exception is a change you can see in this reply: write ~ npc Name | look: what changed (clothes, a wound) as the full current look in one sentence. When they take another form (another body, or a part such as wings or a tail), write | form: Form name | look: that form\'s look in one sentence, even if they change back later in this reply (then add a second line with | form: own); when they return to their own body, write | form: own. A look: is only the body they are in now; never describe another form in the same look. When they now look a different age than before (they grew, aged or were changed), add | looks: about that age (e.g. ~ npc Ys | look: taller, longer-limbed, … | looks: ~14). When their place in the story changes (they grew up, took a new job, were promoted, or who they are was revealed), write ~ npc Name | role: two or three words (~ npc Mira | role: guild apprentice). If the story states a person\'s gender, age or birthday outright, write it (gender: female) once.'),
    SHORT_FIELDS_PROMPT_BLOCK,
    block('npc-state.lines.abilities-keepsakes', 'NPC State: abilities and keepsakes',
        'abilities and keepsakes: when this reply shows a named person learn something new, or use a power of their own for the first time (a companion\'s or creature\'s inborn gift too), or a time skip in this reply covers years in which they learned it, write ~ npc Name | learns: <ability> — <one line>, with its rank in brackets when it is above Novice (e.g. ~ npc Mira | learns: Shield wall (Apprentice) — drilled with the guard). When this reply shows them gain or lose something they keep, write ~ npc Name | keepsake: + <name> — <one line> or ~ npc Name | keepsake: - <name>. Write one only when it happens in this reply; code ignores one the person already has.'),
    block('npc-state.lines.new-people', 'NPC State: new people',
        'New people: the first time a named person appears who is not in the list above, write + npc Name | role | look. role is two or three words (the harbour clerk). look is one short phrase of what you wrote about their appearance, at most 100 characters; leave it out for someone from the character card. If their role means trained skills they already have, add | knows: one to three short ability names (+ npc Brakka | old trapper | grey braid, two fingers missing | knows: Tracking, Snares, Skinning). Leave it out for someone with no trained skill. That is all. Do not write their background, speech, mannerisms, secrets or anything else here; the full profile is filled in from the story afterwards. Never write + npc for a person already listed, and never for the player or the character you play. A title alone (the guard) is not a person until the story gives a name.'),
    block('npc-state.lines.changed-only', 'NPC State: only what changed',
        'Write only what changed in this reply. Never write "keep", an empty value, a summary of the relationship (except toward: when it changes), or a field again with the same value. Match people by the names in the list above; a person already listed with only a title who now has a name is the same person: use the listed name.'),
    block('npc-state.lines.memories', 'NPC State: memories',
        'Memories: the words of a line you write (why:, a lie, a milestone) are saved as that person\'s memory. Do not write them again. Only for a moment no line covers (a confession, a promise, a shared joke) write ~ memory Name | what happened in one past-tense sentence. At most two a reply. Never repeat or reword a memory already stored.'),
    block('npc-state.lines.death', 'NPC State: death',
        'Death: when the story shows that a named person died, or someone in it reports their death as fact (the body was found), write ~ npc Name | died | how: one sentence on how they died, naming who did it and with what when the story says. Not for "almost", a rumour or a wound. Write one line for each person who died, also when several die in one reply or a time skip or summary covers their deaths. This is final: never write that person as alive, present or speaking afterwards. Never write died for someone whose death you are unsure of.'),
    block('npc-state.lines.other-names', 'NPC State: other names',
        'Other names: when the story calls a listed person by another name (a nickname, a title they go by), write ~ npc Name | aka: the other name, once; after that either name finds them. When a person takes or is given a new name to go by (named, renamed, a true name revealed), write ~ npc Old name | name: New name once instead: the new name becomes their name and the old one stays as another name.'),
    block('npc-state.lines.toward', 'NPC State: how someone sees the reader',
        'How they see {{user}}: when this reply changes what a person thinks of {{user}} (a milestone, a betrayal, growing close, a falling-out), write ~ npc Name | toward: who {{user}} is to them now, one sentence in their eyes (e.g. ~ npc Mira | toward: The one person she trusts to watch her back). Not for small shifts.'),
    block('npc-state.lines.travelling', 'NPC State: travelling with the reader',
        'Travelling with {{user}}: when someone sets out to travel with {{user}}, write ~ npc Name | with you: yes, and when they stay behind or part ways, ~ npc Name | with you: no. Until then they travel with {{user}} and fight on {{user}}\'s side. Being in the same scene is not travelling.'),
]);

/** The blocks sent only while a feature is on: block id → the flag that turns it on (buildLinesRules' `moodWord`). */
export const NPC_LINES_FLAGS = Object.freeze({ 'npc-state.lines.mood': 'moodWord' });
