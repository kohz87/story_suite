// The receipt of a change: the summary line the next reply is told and the data for the reply card.
import { signed } from '../npc-meters-config.js';

export const sentence = parts => parts.filter(Boolean).map(part => (/[.!?]$/.test(part) ? part : `${part}.`)).join(' ');

// `pace`: the reader's words when pacing held the event (src/relationship-pacing.js pacingNote), else ''.
function changeText(name, moved, pace = '') {
    if (!moved.length) return pace ? `${name}: nothing changed (${pace})` : '';
    const why = item => (item.stop ? `, at the ${item.stop}` : '');
    return `${name}: ${moved.map(item => `${item.label.toLocaleLowerCase()} ${item.before} → ${item.after}${item.held && !pace ? ` (held at ${item.after}${why(item)}; ${signed(item.asked - item.before)} asked)` : item.saved && !pace ? ` (${item.saved} saved towards the next point)` : ''}`).join(', ')}${pace ? ` (${pace})` : ''}`;
}

// The receipt: stage, ladder and note lines are what the next reply is told (narrate when a stage or
// a rung moved); the numbers are for the reply's card.
export function result({ name, key, moved, settled, problems, created, disposition, milestone = null, pace = '', dayRule = 0, rest = null }) {
    const notes = [...settled.stages.map(move => move.text), ...settled.ranks.map(move => move.text), ...settled.unlocked.map(note => note.text)];
    // (nothing moved because the approach is worn: the summary says so)
    const numbers = changeText(name, moved, pace || (!moved.length && rest?.again ? `${rest.again}: it counts less` : ''));
    const marked = milestone ? `${name}: milestone “${milestone.name}”` : '';
    const summary = sentence(notes.length
        ? [...notes, marked, numbers, settled.held]
        : [marked || numbers || (created ? `${name}: meters started` : `${name}: nothing moved`), marked ? numbers : '', settled.held, disposition ? `${name} is ${disposition}` : '']);
    return {
        summary,
        narrate: settled.stages.length > 0 || settled.ranks.length > 0,
        data: {
            name,
            key,
            created,
            changes: moved.map(({ meter, before, after, held, stop, saved, kept, gate }) => ({ meter, before, after, held, ...(stop ? { stop } : {}), ...(saved ? { saved } : {}), ...(gate ? { gate } : {}), ...(pace && kept !== undefined ? { kept } : {}) })),
            stages: settled.stages.map(({ meter, from, to }) => ({ meter, from, to })),
            ...(settled.ranks.length ? { ranks: settled.ranks.map(({ from, to }) => ({ from, to })) } : {}),
            ...(milestone ? { milestone: milestone.key } : {}),
            ...(dayRule ? { dayRule } : {}),
            // (a moment past the day's full ones, or a repeated approach, counted at a part: what it gave and what is saved, how many counted in full, which repeat it is)
            ...(rest && Object.keys(rest.given).length ? { rest } : {}),
            unlocked: settled.unlocked.map(note => note.id),
            problems,
        },
    };
}
