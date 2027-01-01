// The skills module (core, one switch: Skills): the reader's skills (name, rank, practice toward the next rank, short description and Strain
// cost) and their condition (wounds and strain; companions' is in the people domain), the `+ skill`, `~ skill`, `~ train`, `~ lesson`, `~ hit`, `~ heal` and
// `~ rest` lines, and their commands and queries. Checks read the bonus and the practice through the
// commands and queries here; with the switch off, checks are checks without skills. Public face: the part.

import { SKILLS_FEATURE } from './feature.js';
import { initialSkills } from './state.js';
import { validateSkills } from './validate.js';
import { commands } from './commands.js';
import { queries } from './queries.js';
import { skillsTail } from './prompt-tail.js';
import { blockText } from '../../core/prompt-blocks/block-text.js';
import { SKILLS_PROMPT_BLOCKS } from './prompt-blocks.js';
import { namedPracticeStep } from './named-practice.js';
import { rolledSteps } from './rolled-step.js';
import { startSkillsHook } from './start-command.js';

const line = id => () => blockText(SKILLS_PROMPT_BLOCKS, id);

const KINDS = Object.freeze({
    skill: Object.freeze({ grammar: line('skills.line.skill'), heads: Object.freeze(['+ skill', '~ skill']), feature: SKILLS_FEATURE }),
    // (training counts the days the reply's time lines moved the clock, so it runs after the reply's other lines)
    train: Object.freeze({ grammar: line('skills.line.train'), heads: Object.freeze(['~ train']), feature: SKILLS_FEATURE, runsLast: true }),
    // (practice from use runs after the reply's checks: a skill a check already practised grows no more in this reply)
    practice: Object.freeze({ grammar: line('skills.line.practice'), heads: Object.freeze(['~ practice']), feature: SKILLS_FEATURE, runsLast: true }),
    // (the lesson line is not taught: its grammar is empty)
    lesson: Object.freeze({ grammar: () => '', heads: Object.freeze(['~ lesson']), feature: SKILLS_FEATURE }),
    hit: Object.freeze({ grammar: line('skills.line.hit'), heads: Object.freeze(['~ hit']), feature: SKILLS_FEATURE }),
    heal: Object.freeze({ grammar: line('skills.line.heal'), heads: Object.freeze(['~ heal']), feature: SKILLS_FEATURE }),
    rest: Object.freeze({ grammar: line('skills.line.rest'), heads: Object.freeze(['~ rest']), feature: SKILLS_FEATURE }),
});

export const part = {
    promptBlocks: SKILLS_PROMPT_BLOCKS,
    domains: {
        skills: { initial: initialSkills, validate: slice => validateSkills(slice), counters: ['skills/*/points', 'condition/wounds', 'condition/strain'] },
    },
    context: {
        feature: SKILLS_FEATURE,
        static: () => ['skills.teach.skills', 'skills.teach.practice', 'skills.teach.wounds'].map(id => blockText(SKILLS_PROMPT_BLOCKS, id)).join('\n'),
        tail: skillsTail,
        budget: 240,
    },
    commands,
    queries,
    kinds: KINDS,
    // (after a reply's lines: the ordinary skills its rolls teach, rolled-step.js, then practice for the skills it names, named-practice.js)
    // (`always`: a reply none of whose lines were kept still grows a skill it names)
    // (`chatStart`: the skills the greeting's start line gives)
    hooks: { chatStart: startSkillsHook, afterCapture: Object.assign((view, info) => { const commands = [...rolledSteps(view, info), ...(namedPracticeStep(view, info)?.commands ?? [])]; return commands.length ? { commands } : undefined; }, { always: true }) },
    features: [{
        id: SKILLS_FEATURE,
        label: 'Skills',
        describe: 'Skills the reader has, each with a rank, practice toward the next rank and a strain cost. Checks add the rank and gear bonus and grow the skill from use; the story teaches new skills with a + skill line.',
        default: true,
    }],
};
