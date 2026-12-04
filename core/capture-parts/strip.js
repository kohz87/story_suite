// Story Suite v2: stripping what a message holds for Story Suite alone, for display and the prompt history: a reply's change blocks, and a greeting's start line.

import { dropLines, strayLines } from '../capture/stray.js';
import { findBlocks, commentParts, sectionTags, replacePairs, hiddenPairs } from '../capture/blocks.js';
import { trimEnd } from '../capture/lines.js';
import { findStartLines } from '../start-line-parts/find.js';

/**
 * `mes` without its <Changes> blocks (bare or hidden), for display and for the prompt history.
 * Whitespace left at the end is trimmed.
 */
export function stripBlock(mes, tag = 'Changes', { heads = null } = {}) {
    const given = String(mes ?? '');
    // `heads` (grammarHeads): the change lines written in the story near the block go too.
    const raw = heads ? dropLines(given, strayLines(given, heads, { tag }).taken) : given;
    // A hidden comment goes when it holds a block, or only the lines left in the story or a cut line.
    const ours = pair => {
        const body = raw.slice(pair.bodyStart, pair.bodyEnd);
        if (findBlocks(body, tag).length) return true;
        const parts = commentParts(raw, pair, tag);
        return parts.story.length > 0 || parts.cut !== null || body.includes(`<${sectionTags(tag).echo}>`)
            || parts.assist.length > 0 || parts.next.length > 0 || parts.head.has('discarded');
    };
    let text = replacePairs(raw, hiddenPairs(raw), pair => (ours(pair) ? '' : raw.slice(pair.start, pair.end)));
    const blocks = findBlocks(text, tag);
    for (const block of blocks.reverse()) text = text.slice(0, block.start) + text.slice(block.end);
    return trimEnd(text);
}

// Where a start comment opens, wherever it stands on its line (behind a "Name: " or instruct prefix too). (`~start-->` closes at once.)
const OPENER = /<!--[^\S\r\n]*~[^\S\r\n]*start(?!(?!-->)[\p{L}\p{N}_-])/giu;

// Every start comment as its own line shows it: closed by a "-->" on that line with no other "<!--" before it (`end` is after the "-->"), else `open`
// and running to the line's end. Nothing here reaches into another line.
function lineComments(text) {
    const found = [];
    let end = 0;
    for (const match of text.matchAll(OPENER)) {
        if (match.index < end) continue;
        const from = match.index + match[0].length;
        const rest = /[^\r\n]*/.exec(text.slice(from))[0];
        const close = rest.indexOf('-->');
        const open = close < 0 || /<!--/.test(rest.slice(0, close));
        end = from + (open ? rest.length : close + 3);
        const alone = !text.slice(text.lastIndexOf('\n', match.index) + 1, match.index).trim() && (open || !/^[^\n]*/.exec(text.slice(end))[0].trim());
        found.push({ start: match.index, end, alone, open });
    }
    return found;
}

// What goes from one message: its start comments (which may run over lines, as HTML comments do), with `first` its bare lines, and the one line of a
// start comment that nothing after it closes.
function messageLines(text, first) {
    const found = findStartLines(text).filter(line => line.form === 'comment' || (first && line.form === 'bare'));
    const unclosed = lineComments(text).filter(line => line.open && text.indexOf('-->', line.start + 4) < 0
        && !found.some(other => line.start < other.end && other.start < line.end));
    return [...found, ...unclosed].sort((a, b) => a.start - b.start);
}

/**
 * `mes` without its start lines (core/start-line.js): every comment that begins with `~ start`, and, with `first` (the text of message 0), every bare
 * `~ start` line. A comment that is never closed loses its own line only, from its "<!--". With `byLine`, for a prompt that may join many messages, no
 * comment is matched past its line's end, and bare lines are the caller's (turn/start-hide.js). A line that stood alone goes with its line break, and the
 * blank lines that leaves at the top or the end go too. Everything else, other HTML comments included, stays; a text with no start line comes back as it was.
 */
export function stripStartLine(mes, { first = false, byLine = false } = {}) {
    const given = String(mes ?? '');
    if (!/~\s*start/i.test(given)) return given;
    const found = byLine ? lineComments(given) : messageLines(given, first);
    let text = given;
    for (const line of found.reverse()) {
        let from = line.start, to = line.end;
        if (line.alone) {
            from = text.lastIndexOf('\n', from - 1) + 1;
            const end = text.indexOf('\n', to);
            to = end < 0 ? text.length : end + 1;
        }
        const before = text.slice(0, from), after = text.slice(to);
        text = before + after;
        if (!before.trim()) text = text.replace(/^(?:[ \t]*\r?\n)+/, '');
        if (!after.trim()) text = trimEnd(text);
    }
    return text;
}

/**
 * `message`'s text as every reader of the story takes it: without start lines. `chat` is SillyTavern's chat array; the bare form goes only from
 * its message 0, when that is not the reader's.
 */
export function startlessText(message, chat) {
    return stripStartLine(message?.mes, { first: Boolean(message) && message === chat?.[0] && !message.is_user });
}
