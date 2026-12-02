// The skills module's commands, by their names: the reader's learn, edit and whole-list apply, and the practice, training and lesson a check or a line makes.
// Wounds and strain are condition-commands.js. Public face: the map of the handlers.

import { applySkills } from './apply-command.js';
import { learnSkill } from './learn-command.js';
import { editSkill } from './edit-command.js';
import { practiceSkill } from './practice-command.js';
import { trainSkill } from './train-command.js';
import { lessonSkill } from './lesson-command.js';
import { conditionCommands } from './condition-commands.js';

export const commands = Object.freeze({
    'skills.apply': applySkills,
    'skills.learn': learnSkill,
    'skills.edit': editSkill,
    'skills.practice': practiceSkill,
    'skills.train': trainSkill,
    'skills.lesson': lessonSkill,
    ...conditionCommands,
});
