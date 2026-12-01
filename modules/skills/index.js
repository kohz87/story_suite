// The skills module (core, one switch: Skills): the reader's skills (name, rank, practice toward the next rank, short description and Strain
// cost), the `+ skill`, `~ train` and `~ lesson` lines, and their commands and queries. Checks read the bonus and the practice through the
// commands and queries here; with the switch off, checks are checks without skills. Public face: the part.

import { SKILLS_FEATURE } from './feature.js';
import { initialSkills } from './state.js';
import { validateSkills } from './validate.js';
import { commands } from './commands.js';
import { queries } from './queries.js';
import { skillsTail } from './prompt-tail.js';
import { SKILL_GRAMMAR, SKILL_TEACHING, TRAIN_GRAMMAR, LESSON_GRAMMAR } from './prompt-text.js';

const KINDS = Object.freeze({
    skill: Object.freeze({ grammar: SKILL_GRAMMAR, heads: Object.freeze(['+ skill']), feature: SKILLS_FEATURE }),
    // (training counts the days the reply's time lines moved the clock, so it runs after the reply's other lines)
    train: Object.freeze({ grammar: TRAIN_GRAMMAR, heads: Object.freeze(['~ train']), feature: SKILLS_FEATURE, runsLast: true }),
    lesson: Object.freeze({ grammar: LESSON_GRAMMAR, heads: Object.freeze(['~ lesson']), feature: SKILLS_FEATURE }),
});

export const part = {
    domains: {
        skills: { initial: initialSkills, validate: slice => validateSkills(slice), counters: ['skills/*/points'] },
    },
    context: {
        feature: SKILLS_FEATURE,
        static: () => SKILL_TEACHING,
        tail: skillsTail,
        budget: 120,
    },
    commands,
    queries,
    kinds: KINDS,
    features: [{
        id: SKILLS_FEATURE,
        label: 'Skills',
        describe: 'Skills the reader has, each with a rank, practice toward the next rank and a strain cost. Checks add the rank and gear bonus and grow the skill from use; the story teaches new skills with a + skill line.',
        default: true,
    }],
};
