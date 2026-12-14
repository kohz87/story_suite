// NPC State's relationships paragraph of the one-pass lines prompt (the approved NSD2 wording, core text in meters/npc-meters-prompt-parts/lines-text.js)
// as three blocks: the paragraph (its [[meters]] are the meters it names: the four built-in ones, then the reader's own with a rule), the approach
// sentence (its [[kinds]] are the approach kinds, sent while the anti-lever feature is on) and the meter rules sentence (its [[rules]] are the
// presets' own rules). The code adds the separating space before the approach and rules sentences, as lines-text.js does now. Pure data.

const block = (id, title, kind, text) => Object.freeze({ id, module: 'npc-state', title, kind, text });

export const NPC_RELATIONSHIP_PROMPT_BLOCKS = Object.freeze([
    block('npc-state.relationships', 'NPC State: relationships and meters', 'wording',
        'Relationships: when the scene changes how someone feels about {{user}}, write one line: ~ npc Name | trust: up | tension: down | impact: meaningful | why: what happened. Name each meter that moved ([[meters]]) and say up or down; never write a number. impact is one word for the whole line: ordinary (a kind word, most moments) | meaningful (a real favour, a shared secret) | major (saved from danger, a betrayal) | extreme (a life-changing turning point, very rare). Leave impact out for ordinary. why is one short sentence naming the cause. Desire moves only for explicit attraction or intimacy. A continuation or aftermath of something already written is no change; write no line. With someone travelling with {{user}}, a new moment of warmth, care, friction or fear in this reply is a change even when they and {{user}} already know each other well: write the line (ordinary unless it is more).'),
    block('npc-state.approach', 'NPC State: approaches (when the anti-lever feature is on)', 'wording',
        'Add | via: [[kinds]] when the move is one of those approaches; the same approach to the same person again soon gives less, then nothing; help and shared-danger always count. If they mind it, write trust: down or tension: up.'),
    block('npc-state.meter-rules', 'NPC State: the presets\' meter rules', 'format',
        'Meter rules: [[rules]].'),
]);
