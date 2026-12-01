// The skills module's commands, by their names: the reader's learn and edit, and the practice, training and lesson a check or a line makes.
// Public face: the map of the five handlers.

import { learnSkill } from './learn-command.js';
import { editSkill } from './edit-command.js';
import { practiceSkill } from './practice-command.js';
import { trainSkill } from './train-command.js';
import { lessonSkill } from './lesson-command.js';

export const commands = Object.freeze({
    'skills.learn': learnSkill,
    'skills.edit': editSkill,
    'skills.practice': practiceSkill,
    'skills.train': trainSkill,
    'skills.lesson': lessonSkill,
});
