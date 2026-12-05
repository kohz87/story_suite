// Story Suite v2: a greeting's start line that changed after the start was already made, before the first reply: a first reply that failed or was deleted
// leaves the start (the clock, the place and what the first turn prepared on them) on the greeting's record. Those steps are taken back, so chat-start.js
// and the beforeGenerate hooks make them again from the line as it now reads. The reader's own actions on the greeting stay.

import { lastCarrier } from '../persist.js';
import { resolveStartLine, startInputs } from '../start-line.js';
import { INIT_PREFIX } from '../registry/registry-checks-parts/names.js';
import { startMinutes } from '../../modules/time/tracker/time.js';

const SEED = 'director.seed';
const PLACE = 'scene.startPlace';
const KEYS = ['name', 'kind', 'region'];
const samePlace = (a, b) => Boolean(a && b) && KEYS.every(key => (a[key] ?? '') === (b[key] ?? ''));

// Whether the start the greeting's receipts made differs from the one its line gives now.
function changed(view, seed, placed) {
    const inputs = startInputs((name, args) => view.query(name, args));
    const wanted = resolveStartLine(view.chat.greeting, inputs);
    const fromLine = Boolean(seed?.data?.greeting) || Boolean(placed);
    // (no usable line: only a start that an earlier line made is undone)
    if (!wanted.greeting) return fromLine;
    const { months } = inputs.calendar.config;
    const minutes = startMinutes(inputs.calendar, { ...wanted.greeting, month: months[wanted.greeting.month - 1]?.name });
    if (seed && seed.data?.minutes !== minutes) return true;
    let home = null;
    try { home = view.query('packs.start', {})?.scene?.place ?? null; } catch { home = null; }
    if (placed) return !samePlace(placed.data, wanted.place ?? home);
    // (no start place was set: a line naming another one counts while the scene still stands at the pack's start, so a place set by hand is left alone)
    return Boolean(wanted.place) && !samePlace(wanted.place, home) && samePlace(view.state?.domains?.scene?.place, home);
}

/**
 * `view()` is the turn's, `info` the reply's (chat-start.js). While no reply follows the greeting, a start made on its record that its line no longer
 * gives is taken off it. → true when it was (the caller makes the start again). A cut that cannot be replayed is told and leaves the record as it was.
 */
export function takeBackStart({ store, view, chat, problem }, info) {
    if (!store?.truncate || info.writesGreeting === true || !chat?.[0] || chat[0].is_user || chat[0].is_system || lastCarrier(chat) !== 0) return false;
    const own = store.receipts().filter(entry => entry.index === 0).map(entry => entry.receipt);
    const seed = own.find(receipt => receipt.type === SEED);
    const placed = own.find(receipt => receipt.type === PLACE);
    if ((!seed && !placed) || !changed(view(), seed, placed)) return false;
    const steps = receipt => receipt.cause === 'system' && !String(receipt.type).startsWith(INIT_PREFIX);
    try {
        store.truncate(0, Math.min(...own.filter(steps).map(receipt => receipt.rev)), { keep: receipt => !steps(receipt) });
    } catch (error) {
        problem({ code: 'START_KEPT', message: `The new start line could not be applied; the story keeps its earlier start. ${error?.message ?? error}` });
        return false;
    }
    return true;
}
