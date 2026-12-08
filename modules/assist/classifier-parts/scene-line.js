// The classifier's view of the story just before the reader's message: where, when, the weather and how the last reply ended.
// Read from the view and the chat, never stored (the answer is what is stored, as before).

import { stripBlock, withoutReasoning } from '../../../core/capture.js';
import { defuseMacros } from '../../../core/turn/text.js';
import { timeOfDay } from '../../cast/cast/domain-parts/time.js';
import { clip } from '../common.js';

/** How much of the last reply's end goes in (code points) before the prompt's budget shortens it. */
const QUOTE_CHARS = 400;
const PART_CHARS = 80;
const LEAD = 'The story just before the message:';

const asked = (view, name) => { try { return view?.query?.(name, {}) ?? null; } catch { return null; } };
const word = value => String(value ?? '').replace(/\s+/g, ' ').trim();

/** The story text of a reply: no <Changes> block, no hidden comment, no change line (+ - ~ ?), one space between words. */
export function storyText(mes) {
    const body = stripBlock(withoutReasoning(String(mes ?? '')))
        .replace(/<!--[\s\S]*?(?:-->|$)/g, ' ')
        .split(/\r?\n/).filter(line => !/^\s*[+\-~?]/.test(line)).join(' ');
    return word(body);
}

/** `text` cut from its start to at most `max` code points at a word boundary, "…" first; whole when it fits. */
function tailQuote(text, max) {
    const points = Array.from(word(text));
    if (points.length <= max) return points.join('');
    if (max < 2) return '';
    let tail = points.slice(points.length - (max - 1));
    // Drop the first (cut) word unless the cut fell exactly on a word start.
    if (!/\s/u.test(points[points.length - max])) {
        const space = tail.findIndex(char => /\s/u.test(char));
        tail = space < 0 ? [] : tail.slice(space + 1);
    } else tail = tail.slice(tail[0] === ' ' ? 1 : 0);
    return tail.length ? `…${tail.join('')}` : '';
}

/** → { place, time, weather, reply }: what is known about the scene for `view`, `chat` and the reader's message at `index` ('' for unknown). */
export function sceneOf(view, chat, index) {
    const minutes = asked(view, 'time.now')?.minutes;
    let reply = '';
    for (let at = index - 1; at >= 0; at -= 1) {
        const message = chat?.[at];
        if (!message || message.is_user || message.is_system) continue;
        reply = storyText(message.mes);
        break;
    }
    return {
        place: clip(word(asked(view, 'scene.place')?.name), PART_CHARS),
        time: timeOfDay(Number.isSafeInteger(minutes) ? minutes : null),
        weather: clip(word(asked(view, 'scene.weather')?.text), PART_CHARS),
        reply,
    };
}

/** The context line (with its newline) within `room` characters, the quote shortened first; '' when nothing is known or nothing fits. */
export function sceneLine(scene, room = Infinity) {
    const known = [scene?.place, scene?.time, scene?.weather].map(word).filter(Boolean);
    const head = known.length ? `${LEAD} ${known.join(', ')}.` : LEAD;
    const build = quote => (quote ? `${head} "${defuseMacros(quote).replace(/"""/g, "'''")}"\n` : (known.length ? `${head}\n` : ''));
    const full = word(scene?.reply);
    let max = Math.min(QUOTE_CHARS, Array.from(full).length);
    for (;;) {
        const line = build(max > 0 ? tailQuote(full, max) : '');
        if (line.length <= room || max <= 0) return line.length <= room ? line : '';
        max -= Math.max(1, Math.ceil((line.length - room) / 2));
    }
}
