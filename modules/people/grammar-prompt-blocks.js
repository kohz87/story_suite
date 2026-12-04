// NPC State's change-line grammars, as format blocks the code reads: the milestone line (the one kind the notes and milestones feature adds),
// the away line (taught only while someone is away) and the notes lines (lie, know, taste, tie; sent only while the notes feature is on). Their text is the grammar line the host sends. Pure data.

const block = (id, title, text) => Object.freeze({ id, module: 'npc-state', title, kind: 'format', text });

export const NPC_GRAMMAR_PROMPT_BLOCKS = Object.freeze([
    block('npc-state.line.milestone', 'Milestone line (read by the code)',
        '+ milestone Name — the turning point that just happened between you (once, when a bond changes for good; e.g. + milestone Person A — a promise was kept)'),
    block('npc-state.line.away', 'Away line (read by the code)',
        '+ away Name — what they are doing | back: date (~ away Name to change it; ! away Name — where they got to; - away Name when they are back)'),
    block('npc-state.line.lie', 'Lie line (read by the code)',
        '~ lie Name | to: {{user}} | said: the false claim (write it when a listed person lies to {{user}}; a lie {{user}} tells stays in the story; | caught: yes once the story exposes it; e.g. ~ lie Person A | to: {{user}} | said: I was home all night)'),
    block('npc-state.line.know', 'Know line (read by the code)',
        '~ know Name | about: Other | fact: what they learned | how: saw or heard (write it when a listed person, never {{user}}, learns something about another person; what {{user}} learns stays in the story; | secret: yes if kept hidden, later | told: yes; e.g. ~ know Person A | about: Person B | fact: owns a spare key | how: heard | secret: yes)'),
    block('npc-state.line.taste', 'Taste line (read by the code)',
        '~ taste Name | likes: or dislikes: an item | from: why (write it when someone shows a like or dislike; e.g. ~ taste Person A | likes: an item | from: asked for more)'),
    block('npc-state.line.tie', 'Tie line (read by the code)',
        '~ tie Name | with: Other | tag: +kin, +partner, +friend, +ally, +mentor, +serves, +rival, +enemy or +owes (-tag drops it; write it when a bond between two people starts or ends; mentor, serves and owes read Name to Other; e.g. ~ tie Person A | with: Person B | tag: +serves)'),
]);
