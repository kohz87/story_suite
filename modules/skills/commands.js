// The skills module's commands, by their names: the reader's learn and whole-list apply, and the practice, training and lesson a check or a line makes.
// Wounds and strain are condition-commands.js; unroll takes back what a roll the story never reached had done. Public face: the map of the handlers.

import { applySkills } from './apply-command.js';
import { learnSkill } from './learn-command.js';
import { practiceSkill } from './practice-command.js';
import { trainSkill } from './train-command.js';
import { useSkill } from './use-command.js';
import { practiseNamed } from './named-practice.js';
import { lessonSkill } from './lesson-command.js';
import { conditionCommands } from './condition-commands.js';
import { unrollSkill } from './unroll-command.js';
import { rolledSkill } from './rolled-step.js';
import { rewordSkill } from './reword-command.js';
import { START_SKILLS, startSkills } from './start-command.js';

export const commands = Object.freeze({
    'skills.apply': applySkills,
    'skills.learn': learnSkill,
    'skills.practice': practiceSkill,
    'skills.train': trainSkill,
    'skills.use': useSkill,
    'skills.named': practiseNamed,
    'skills.lesson': lessonSkill,
    'skills.unroll': unrollSkill,
    'skills.rolled': rolledSkill,
    'skills.reword': rewordSkill,
    [START_SKILLS]: startSkills,
    ...conditionCommands,
});
