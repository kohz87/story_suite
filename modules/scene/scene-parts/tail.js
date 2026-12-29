// The scene's tail lines for the prompt: place, who is present, the weather and {{user}}'s look. Pure.

import { cutPoints } from '../extras.js';
import { WEATHER_TAIL_CHARS } from '../constants.js';
import { youNote, wornWords } from '../you.js';
import { leadCondition } from '../you-parts/lead.js';

/** `text` cut to at most `max` code points at the last whole word (never mid-word), an ellipsis after it when it was longer. */
function wholeWords(text, max) {
    const cut = cutPoints(text, max);
    if (cut === text) return cut;
    const room = Array.from(cut).slice(0, -1).join('');
    const next = Array.from(text)[Array.from(room).length];
    const at = /\s/u.test(next ?? '') ? room.length : room.search(/\s\S*$/u);
    const kept = (at > 0 ? room.slice(0, at) : room).replace(/[\s,;:.\-–—]+$/u, '');
    return `${kept}…`;
}

// The condition's free text stays until the story writes it anew, so the narrator is asked for it (owner, 29 Dec: a condition of the first reply stood for days).
const aged = (told, written) => (written ? `${told} (as last written: when it no longer fits, write ~ you condition: … anew)` : told);

/**
 * The scene's tail lines: the place and who is present (nothing when both are empty). With `weather`
 * (the feature is on), the weather ends the Place line, cut to WEATHER_TAIL_CHARS code points. With `you` (the feature is
 * on), one more line says {{user}}'s rank, what they wear and their condition, whichever are set, and while wearing or condition is
 * empty a second line asks the narrator to write the empty ones (`youNote`). "wears" is built from what {{user}} has
 * equipped (each with its wear word), then the lasting outfit; the passing look follows as "looks". `age` (scene.age) leads the line; the lasting body follows the rank, and the lasting note (`always`) the body.
 * `lead` (you-parts/lead.js leadOf) puts the wounds and strain at the front of the condition.
 */
export function sceneTail(state, { weather = false, you = false, rankLabel = '', askLook = true, age = null, hidden = () => false, lead = null } = {}) {
    const scene = state?.domains?.scene;
    const lines = [];
    const place = scene?.place;
    if (place?.name) {
        const about = [place.kind, place.region].filter(Boolean);
        const sky = weather && typeof scene.weather?.text === 'string' && scene.weather.text ? `; ${wholeWords(scene.weather.text, WEATHER_TAIL_CHARS)}` : '';
        lines.push(`Place: ${place.name}${about.length ? ` (${about.join(', ')})` : ''}${sky}`);
    }
    // `hidden(name)`: someone listed who is not born yet on the story date (a clock set back); the narrator is not told of them.
    const present = (scene?.present ?? []).filter(name => !hidden(name));
    if (present.length) lines.push(`Present: ${present.join(', ')}`);
    if (you) {
        const text = part => (typeof scene?.you?.[part] === 'string' ? scene.you[part] : '');
        const wears = [wornWords(state), text('outfit'), text('wearing')].filter(Boolean).join(', ');
        const said = [...(Number.isInteger(age) ? [['age', String(age)]] : []), ...(rankLabel ? [[rankLabel, text('rank')]] : []), ['body', text('body')], ['always', text('always')], ['wears', wears], ['looks', text('look')], ['condition', aged(leadCondition(lead, text('condition')), text('condition'))], ['position', text('position')]].filter(([, words]) => words);
        // "{{user}}: Guild rank …; wears …; condition …" (the pack's word for the Rank, only with a pack that gives one), only the parts that are set.
        if (said.length) lines.push(`{{user}}: ${said.map(([word, text]) => `${word} ${text}`).join('; ')}`);
        // (Prompt diet: the ask for the look is made once per chat, on the reader's first message (`askLook` false after it), not on every reply until it is set.)
        const note = askLook ? youNote(scene?.you, rankLabel) : '';
        if (note) lines.push(note);
    }
    return lines;
}
