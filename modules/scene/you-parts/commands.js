// The commands that write {{user}}'s look: `scene.you` (the reader or a module) and the `~ you` capture kind. Pure.

import { YOU_PARTS, YOU_SHORT_CHARS, YOU_SHORT_OLD } from '../constants.js';
import { lookOf } from '../you-look.js';
import { changeYou } from './change.js';
import { bornFrom } from './age.js';
import { readCap, youParts, youText } from './text.js';

const ALWAYS_REFUSED = 'What is always true of you is yours to set, not the story\'s, so "always" was not used.';

/**
 * `scene.you({ rank?, wearing?, condition?, position?, body?, always? })`: {{user}}'s standing, what they wear, how they are, their position, their lasting body and the lasting note (`always`: the reader's own command alone), from the reader (the pencils on Home) or a
 * module, never the story (it writes `~ you`). A part that is given replaces that part, '' clears it; a part left out stays.
 */
export function setYou(ctx, payload = {}) {
    if (ctx.cause === 'story') ctx.fail('REFUSED', 'The story writes your look with a ~ you line.');
    const parts = {};
    for (const part of YOU_PARTS) {
        const value = payload?.[part];
        if (value === undefined || value === null) continue;
        if (part === 'always' && (ctx.cause !== 'ui' || (ctx.caller ?? null) !== null)) ctx.fail('REFUSED', 'Only the reader sets what is always true of their character.');
        if (typeof value !== 'string') ctx.fail('INVALID', `Your ${part} must be text.`);
        parts[part] = youText(value, readCap(part));
    }
    if (!Object.keys(parts).length) ctx.fail('INVALID', 'Say what you wear or how you are.');
    const read = lookOf(parts);
    return changeYou(ctx, read.parts, { problems: read.problems });
}

/**
 * `~ you rank: F-rank, Adventurer Guild | wearing: oilskin coat, boots | condition: tired and cold` (or `+ you`): {{user}}'s
 * standing, what they wear and how they are,
 * descriptive only (no mechanics read it). Either part alone is fine and the other stays; an empty one clears its part. Kept as
 * `scene.you = { rank, wearing, condition }`, each part written on its own, and `you` is one of the scene's `scratch` fields, so a
 * later reply's write replays after the reply that first wrote one is deleted (SPEC §2.2).
 * A reply marked `youBody` may also write `body:` (lasting: a move never clears it) and `age:` (the first one gives `born`, you-parts/age.js).
 * `always:` is never the story's: it is left out with a Problem, and a line with nothing else is refused.
 */
export function captureYou(ctx, line) {
    if (line?.op !== '~' && line?.op !== '+') {
        ctx.fail('INVALID', `"${line?.op} you" is not a change the scene understands; use ~ you rank: … | wearing: … | condition: ….`);
    }
    const fallback = `~ you ${[`${line?.name ?? ''}${line?.text ? ` - ${line.text}` : ''}`, ...Object.entries(line?.labels ?? {}).map(([label, value]) => `${label}: ${value}`)].join(' | ')}`;
    // A reply marked `youLook` (turn/rule-marks.js): clothes that are not gear are a lasting `outfit`, the passing `look` is kept, and
    // `wearing` (what is equipped) is the gear's, not the story's. A reply captured before the mark keeps reading the line as it did.
    const lasting = ctx.carrier?.rules?.includes('youLook') === true;
    const { age, always, ...said } = youParts(line?.raw ?? fallback, { lasting, keeps: ctx.carrier?.rules?.includes('youBody') === true });
    // A reply marked `lookRoom` keeps more of the outfit and the look; an older one is cut where it was.
    const cap = ctx.carrier?.rules?.includes('lookRoom') === true ? YOU_SHORT_CHARS : YOU_SHORT_OLD;
    const read = lasting ? lookOf(said, { story: true, cap }) : { parts: said, problems: [] };
    const aged = age === undefined ? null : bornFrom(age, ctx.read('scene')?.you?.born, (name, args) => ctx.query(name, args));
    if (aged?.problem) read.problems.push(aged.problem);
    if (always !== undefined) read.problems.push(ALWAYS_REFUSED);
    // An age that agrees with the kept birth date changes nothing, and is no refusal.
    if (!Object.keys(read.parts).length && !(aged && !aged.problem)) {
        ctx.fail('INVALID', read.problems.join(' ') || 'The you line names no part of your look (write "~ you rank: F-rank | wearing: a grey coat | condition: tired").');
    }
    return changeYou(ctx, read.parts, { dropRank: true, problems: read.problems, born: aged?.born ?? null, again: aged?.again === true });
}
