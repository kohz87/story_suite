// The skills module's prompt blocks: the change-line grammars (format blocks the code reads) for skill, train, hit, heal and rest, and the two
// teaching paragraphs (wording): skills, and wounds and strain. The `~ lesson` line has no grammar and no block (it is not taught). Pure data.
// Step (b) joins the two teaching paragraphs with a line break, as the module's static text does now.

const block = (id, title, kind, text) => Object.freeze({ id, module: 'skills', title, kind, text });

export const SKILLS_PROMPT_BLOCKS = Object.freeze([
    block('skills.line.skill', 'Skill line (read by the code)', 'format',
        '+ skill <name> | cost: free|straining|very straining | rank: <rank> | desc: <a few words>'),
    block('skills.line.train', 'Train line (read by the code)', 'format',
        '~ train <skill> | sessions: <n>'),
    block('skills.teach.skills', 'Skills: how they grow', 'wording',
        'Skills grow only from use. Name the skill on every check. A new skill appears when the story teaches it: write it with its strain cost (free, straining or very straining).'),
    block('skills.line.hit', 'Hit line (read by the code)', 'format',
        '~ hit <who> | steps: <n> | why: <cause>'),
    block('skills.line.heal', 'Heal line (read by the code)', 'format',
        '~ heal <who> | steps: <n>'),
    block('skills.line.rest', 'Rest line (read by the code)', 'format',
        '~ rest <who> | kind: night or short'),
    block('skills.teach.wounds', 'Wounds and strain: how they work', 'wording',
        'Wounds and strain: a blow is a hit line; a skill try costs its strain by itself; a night\'s rest clears strain, a short one takes a step off. Wounds heal with days.'),
]);
