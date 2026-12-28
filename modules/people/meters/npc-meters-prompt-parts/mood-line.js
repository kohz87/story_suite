// The line that tells the story model the moods of the people in the scene and how to play them (owner-approved wording, 28 Dec): the combined mood the code
// reads from the three axes, with what it is about.
import { clean, readLeaf } from '../npc-meters-config.js';
import { moodReason, moodState, normalizeMood } from '../npc-mood.js';

const PEOPLE_MAX = 6;
const AXES = ['v', 'a', 'd'];
const RULE = 'Let it show in how they speak, how much they move, and whether they lead, hold firm or give way. It eases with time or when its cause is settled.';

/** "Moods now: Kel: frightened (the cave-in); … " for `records` ({ name, mood }), the strongest first, or '' when nobody's mood is away from their usual one. */
export function moodLine(records) {
    const felt = [];
    for (const [order, record] of records.entries()) {
        const mood = normalizeMood(readLeaf(record.mood));
        // Their usual mood is who they are, already told by their personality; only a mood that something moved is news.
        const off = mood ? Math.max(...AXES.map(axis => Math.abs(mood[axis] - (mood.rest?.[axis] ?? 0)))) : 0;
        if (!off || AXES.every(axis => mood[axis] === 0)) continue;
        const why = clean(moodReason(mood), 80);
        felt.push({ off, order, text: `${record.name}: ${moodState(mood)}${why ? ` (${why})` : ''}` });
    }
    const told = felt.sort((a, b) => b.off - a.off || a.order - b.order).slice(0, PEOPLE_MAX).map(item => item.text);
    return told.length ? `Moods now: ${told.join('; ')}. ${RULE}` : '';
}
