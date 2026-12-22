// The pulse's two commands: the roll for the reply being written and the quiet-scene flag.

import { slotValue, toSlot } from '../../../../core/slot.js';
import { fightOn, foesLeftover, foesSignature } from '../../../cast/cast/entries.js';
import { ask, sceneOf } from '../../../time/tracker/scene.js';
import { drawsFrom } from '../tables.js';
import { STALE_REPLIES } from './limits.js';
import { TAIL_CHARS, BRIEF_CHARS, worldLine } from './lines.js';
import { skipReason, restedSince } from './skip.js';
import { isInt } from './shared-guards.js';
import { modeOf, settingsOf } from './settings.js';
import { RESULTS_MAX, resultsOf } from './results.js';
import { rollEntry } from './roll.js';
import { WORD_KINDS, askedFor, isWord, wordEntry } from './word.js';
import { catchUp } from '../../../director/catch-up.js';

const CLUE_CHARS = 400;
const CATCH_UP_GAP = 4;

/** `director.pulse { at }` (cause `system`, from the hook; refused from a click): the roll for the reply being written, recorded. With `word: 1` it gives way to the Director's own request and to a word of someone you know (word.js; `sources`: a test's). */
export function pulseCommand(ctx, payload = {}, sources = undefined) {
    if (ctx?.cause === 'ui') return ctx.fail('REFUSED', 'The world pulse is rolled by Story Director itself.');
    const at = payload?.at;
    if (!(isInt(at) && at >= 0)) return ctx.fail('INVALID', 'director.pulse: "at" must be the chat\'s length (a whole number).');
    const mode = modeOf(settingsOf(ctx.settings));
    if (mode === 'off') return { summary: '', narrate: false, data: { skipped: 'off' } };
    const read = name => { try { return typeof ctx.read === 'function' ? ctx.read(name) : null; } catch { return null; } };
    // Read, and drafted only where it is written (below, and the effect's step): with a draft open every question of the roll would copy it again.
    const director = read('director') ?? ctx.draft('director');
    const state = { domains: { director, scene: read('scene'), arc: read('arc'), cast: read('cast'), dataModules: read('dataModules') } };
    const query = typeof ctx.query === 'function' ? (name, args) => ctx.query(name, args) : null;
    // The draws come first and always: a skip or a step-down never shifts them.
    const draw = drawsFrom(ctx.rng);
    const before = resultsOf(director).filter(entry => entry.at !== at);
    const v2 = payload?.pulse === 2;
    const recent = before.filter(entry => entry.kind && entry.kind !== 'SKIP' && !isWord(entry)).slice(-3);
    const clock = isInt(director.time?.minutes) ? director.time.minutes : null;
    const last = before.at(-1);
    const scene = sceneOf(query, state);
    // Only a step that carries `age` (every new reply) knows a leftover Foes slot; an older reply re-read keeps the rule it was written under.
    const foes = foesSignature(state);
    const stale = payload?.age === 1 && foesLeftover(state, before, STALE_REPLIES);
    const fight = fightOn(query, state, { leanOn: !stale });
    const quiet = slotValue(director.pulseQuiet)?.on === true;
    const jumpMinutes = isInt(last?.clock) && isInt(clock) ? clock - last.clock : null;
    const skipped = skipReason({
        fight, rested: restedSince(state, last?.clock, clock), quiet, clock, jumpMinutes,
        asked: payload?.word === 1 && askedFor(read('ready'), { at, sid: ctx.reply?.sid ?? null }),
    });
    // (`catchup: 1`, a reply written since: a jump of a month or more is caught up in the skip's place, told unless a fight or a quiet scene holds it; only
    // the clock's move since a step at most CATCH_UP_GAP messages back, the reply just before, never the time a pulse switched off let go by)
    const own = isInt(last?.at) && at - last.at <= CATCH_UP_GAP ? jumpMinutes : null;
    const caught = skipped ? catchUp({ ctx, query, payload, at, clock, jump: own, tell: !fight && !quiet, max: CLUE_CHARS }) : null;
    caught?.mark();
    // A skipped reply still closes the rumours that are over (they would stay in the narrator's chronicle note otherwise).
    if (skipped && ask(query, 'chronicle.events', { open: true }, []).some(event => event?.rumour)) { try { ctx.call('chronicle.rumor', { at, expire: true }); } catch { /* the skip goes on */ } }
    const word = !skipped && payload?.word === 1 ? wordEntry(before, { ctx, state, query, payload, at, clock }, sources) : null;
    const { cue = '', told = '', ...entry } = skipped ? { kind: 'SKIP', skipped, text: '' } : word ?? rollEntry({ ctx, director, state, query, scene, draw, at, clock, mode, reach: [1, 2, 3, 4].includes(payload?.reach) ? payload.reach : 0, persona: typeof payload?.persona === 'string' ? payload.persona : '', v2, invents: settingsOf(ctx.settings).invents !== false, recent });
    const draft = ctx.draft('director');
    // (`caught: 1`: the skip was caught up in a line, for the Director screen)
    draft.pulse = toSlot({ results: [...resultsOf(draft).filter(item => item.at !== at), { at, clock, ...entry, ...(caught?.line ? { caught: 1 } : {}), ...(payload?.age === 1 && foes ? { foes } : {}) }].slice(-RESULTS_MAX) });
    // The line rides the reply's own receipt as its [Happened] cue (a prelude: previewed for the prompt, stored with the generated reply), so
    // a swipe, a regenerate or a delete of the reply takes the roll and its effects back; a CALM or skipped roll tells nothing.
    // A schedule shift happens out of sight: from `unseen: 1` (every new reply) its line is not told, so the narrator does not cut away to show it; the shift itself still applies.
    const unseen = payload?.unseen === 1 && entry.kind === 'TASK_SHIFT';
    // (a clue's line is cut only at the slot's own length, so its `~ clue` ending stays whole)
    const line = caught?.line ? worldLine(caught.line, CLUE_CHARS, { user: true }) : skipped || unseen || entry.kind === 'CALM' ? '' : told ? worldLine(told, entry.of ? CLUE_CHARS : BRIEF_CHARS, { user: true }) : worldLine(entry.brief ?? entry.text, entry.brief ? BRIEF_CHARS : TAIL_CHARS);
    // `data.shown`: what the receipt lists (Inspector) when the summary is the narrator's instruction: the kind and intensity of what the narrator invents, never the brief itself; for a word, only that there was one.
    // A chance meeting also carries the cast's cue for the person met: the prelude is previewed on the head state, which has no meeting yet.
    return { summary: cue && line ? `${line}\n${cue}` : line, narrate: Boolean(line), data: { keep: true, kind: entry.kind, ...(caught?.line ? { shown: worldLine('Catch-up after a long skip') } : entry.brief && line ? { shown: worldLine(entry.text) } : told ? { shown: worldLine(WORD_KINDS[entry.kind]) } : {}), ...(entry.d20 ? { d20: entry.d20 } : {}), ...(skipped ? { skipped } : {}) } };
}

/** `director.pulse.quiet { on }` (the reader's): the quiet-scene flag, a slot written whole; while it is on every reply is skipped. */
export function quietCommand(ctx, payload = {}) {
    if (typeof payload?.on !== 'boolean') return ctx.fail('INVALID', 'director.pulse.quiet takes { on: true | false }.');
    ctx.draft('director').pulseQuiet = toSlot({ on: payload.on });
    return { summary: payload.on ? 'Quiet scene: the world pulse rests, and new threads are held back.' : 'Quiet scene is over: the world pulse goes on.', narrate: false, data: { on: payload.on } };
}
