// The skills module's prompt blocks: the change-line grammars (format blocks the code reads) for skill, train, hit, heal and rest, and the two
// teaching paragraphs (wording): skills, and wounds and strain. The `~ lesson` line has no grammar and no block (it is not taught). Pure data.
// The static prompt joins the two teaching paragraphs with a line break.

const block = (id, title, kind, text) => Object.freeze({ id, module: 'skills', title, kind, text });

export const SKILLS_PROMPT_BLOCKS = Object.freeze([
    block('skills.line.skill', 'Skill line (read by the code)', 'format',
        '+ skill <name> | rank: <rank> | desc: <a few words>; ~ skill <name> | name: <new name> | desc: <new words> (only when {{user}} asks to rename or reword a skill they have: only the part they ask for, never a new + skill; use the new name from then on)'),
    block('skills.line.train', 'Train line (read by the code)', 'format',
        '~ train <skill> | sessions: <n> | who: Name'),
    block('skills.teach.skills', 'Skills: how they grow', 'wording',
        'Skills grow only from use. Name the skill on every check. '
        + 'A new skill appears when the story teaches it, or the first time {{user}} uses a power of their own (one they find or name themselves). '
        + 'A skill or power does only what its description says. Rank makes it better at that one thing (surer, faster, longer, finer), never able to do new things; a new kind of use is a new skill the story teaches. Its limits hold at every rank.'),
    block('skills.line.practice', 'Practice line (read by the code)', 'format',
        '~ practice <skill> — <what was learned> | gain: 1|2|3 | who: Name'),
    block('skills.teach.practice', 'Skills: practice from use', 'wording',
        'Write ~ practice when {{user}} genuinely exercises a skill they have under real demand, with or without a roll (gain 1 a meaningful use or practice, 2 a real lesson or adaptation, 3 a rare breakthrough). Judge each distinct beat once: the same unchanged effort over several replies earns nothing more, and trivial or passive use earns nothing. Not for a skill this reply already rolled for. A roll in an earlier reply does not count as this one\'s. Before closing the block, check each skill {{user}} used: a kill, an escape or a find made with it is a meaningful use. After a time skip, write ~ train <skill> | sessions: <days spent practising> for each skill {{user}} practised over it, in place of ~ practice. For a named person travelling with {{user}}, write the same ~ practice or ~ train line with | who: Name.'),
    block('skills.line.hit', 'Hit line (read by the code)', 'format',
        '~ hit <who> | steps: <n> | why: <cause>'),
    block('skills.line.heal', 'Heal line (read by the code)', 'format',
        '~ heal <who> | steps: <n>'),
    block('skills.line.rest', 'Rest line (read by the code)', 'format',
        '~ rest <who> | kind: night or short'),
    block('skills.teach.wounds', 'Wounds and strain: how they work', 'wording',
        'Wounds and strain: a blow is a hit line; a hard try strains the one trying, a very hard one more; a night\'s rest clears strain, a short one takes a step off. Wounds heal with days.'),
]);
