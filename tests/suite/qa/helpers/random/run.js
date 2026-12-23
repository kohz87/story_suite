// Random chats, one run: the steps played one after another on the real host, the rules checked after each: a rebuild and a reload equal the live
// chat, a swipe back and a deleted last reply give the state from before, a refused edit changes nothing, a reply's counts are what its lines say
// (ledger.js), and the state holds its own rules (rules.js). Randomness, IDs included, follows the seed, so a run repeats exactly.
import { seedCrypto } from '../seeded.js';
import { firstDiff } from '../retell.js';
import { ghostsOf } from './ghosts.js';
import { countsOf, unexplained } from './ledger.js';
import { written } from './lines.js';
import { playStep, repliesOf } from './play.js';
import { brokenRule } from './rules.js';
import { toldAgain } from './told-again.js';
import { openWorld } from './world.js';

// What the pages read, beside the state: a reload must answer them the same.
const PAGES = ['atlas.view', 'inventory.bagGroups', 'inventory.loads', 'inventory.wallet', 'skills.list', 'mounts.list', 'scene.present', 'director.time', 'director.threads', 'atlas.trip'];
const plain = value => JSON.parse(JSON.stringify(value ?? null));
const differs = (a, b) => { const found = firstDiff(a, b); return found && `${found.path}: ${JSON.stringify(found.live)} became ${JSON.stringify(found.told)}`.slice(0, 600); };
const picture = host => plain({ state: host.head(), pages: Object.fromEntries(PAGES.map(name => [name, host.sdk.query(name, {})])) });
// A reply as itself: which one (its first line names it) and which swipe of it.
const nameOf = (host, index) => `${host.ctx.chat[index].mes.split('\n')[0]}#${host.ctx.chat[index].swipe_id ?? 0}`;

// (a Re-read numbers its changes on: the revs are no part of what it reads)
const unnumbered = value => JSON.parse(JSON.stringify(value, (key, each) => (['rev', 'revs', 'pulse', 'pulseQuiet'].includes(key) ? undefined : each)));
const receiptsOn = (host, index) => host.ctx.chat[index]?.extra?.storySuite?.receipts?.length ?? 0;

/**
 * Plays `steps`. → { failure: { rule, message, step } | null, stats }. `reloadEvery`: a reload is compared after every so many steps (and after the
 * last); `story`: the chat is also told again from its texts at the end (told-again.js; steps drawn with `story`).
 */
export async function runChat(steps, { seed = 1, reloadEvery = 4, story = false } = {}) {
    const restore = seedCrypto(seed), { warn, info } = console;
    console.warn = console.info = () => {};
    const stats = { steps: 0, idle: 0, lines: 0, refusedLines: 0, commands: 0, refusedCommands: 0 };
    let host = null, n = 0, set = false, step = null, failure = null;
    const fail = (rule, message) => { failure ??= { rule, message, step: n }; };
    const kept = new Map();      // a reply's name → the state it had when last seen
    let altered = false;         // a reply deleted or edited before now: a Re-read of another may rightly count anew
    let mended = false;          // a delete, an edit or a Re-read before now: a later reply's change may rightly no longer apply (REPLAY.md)
    try {
        host = await openWorld();
        for (step of steps) {
            const before = picture(host);
            const played = await playStep(host, step, n);
            host = played.host;
            stats.steps += 1;
            if (played.idle) { stats.idle += 1; n += 1; continue; }
            const now = picture(host), replies = repliesOf(host), last = replies.at(-1);
            // (a setting changed, or an earlier reply gone or read anew, since the reply was read may read it another way: told-point.js, REPLAY.md)
            if (['reply', 'swipe'].includes(step.do)) set = false;
            if (['setting', 'deleteMiddle', 'swipeBack', 'deleteLast'].includes(step.do) || (['editReply', 'reread'].includes(step.do) && played.index !== last)) set = true;
            if (step.do === 'reread' && played.index === last && !set) { const diff = differs(unnumbered(before), unnumbered(now)); if (diff) fail('reread', diff); }
            // (a Re-read of any reply, whatever was set since, leaves what the Bag and the purse hold)
            if (step.do === 'reread' && !altered) { const diff = differs(countsOf(before.state), countsOf(now.state)); if (diff) fail('recount', diff); }
            if (step.do === 'editReply' && played.result?.ok) { const ghosts = ghostsOf(host, played.index); if (ghosts) fail('ghost', `${ghosts}: on the map, and nothing names it`); }
            if (['deleteMiddle', 'editReply'].includes(step.do)) altered = true;
            if (['rebuild', 'reload'].includes(step.do)) { const diff = differs(before, now); if (diff) fail(step.do, diff); }
            if (['reply', 'swipe'].includes(step.do)) {
                const prior = plain(host.store.at(last - 2));
                // (what the code settles between two replies, a cue or a due day, is written on the reply before: its receipts say so)
                const reply = nameOf(host, last - 2), was = kept.get(reply), noted = receiptsOn(host, last - 2);
                const moved = was?.receipts === noted && differs(was.state, prior);
                if (moved) fail('earlier', moved);
                kept.set(reply, { state: prior, receipts: noted });
                const sid = host.ctx.chat[last].extra?.storySuite?.sid;
                const rows = host.turn.problems().filter(row => row.kind === 'notUsed' && row.sid === sid), refused = rows.filter(row => row.code !== 'NOT_USED').map(row => row.line);
                stats.lines += step.lines.length;
                stats.refusedLines += refused.length;
                const odd = unexplained(prior, now.state, step.lines, refused, written, rows.filter(row => row.code === 'NOT_USED').map(row => row.line));
                if (odd) fail('ledger', odd);
            }
            if (step.do === 'swipeBack' || step.do === 'deleteLast') {
                const was = kept.get(nameOf(host, last));
                const diff = was && differs(was.state, now.state);
                if (diff) fail(step.do, diff);
            }
            if (Object.hasOwn(played, 'result') && !['reread', 'editReply'].includes(step.do)) {
                stats.commands += 1;
                if (!played.result?.ok) {
                    stats.refusedCommands += 1;
                    const diff = differs(before, now);
                    if (diff) fail('refused', `${played.result?.message}: ${diff}`);
                } else if (step.do === 'purse' && countsOf(now.state).coin !== step.coin) fail('ledger', `the purse was set to ${step.coin} and holds ${countsOf(now.state).coin}`);
            }
            if (['deleteMiddle', 'editReply', 'reread', 'reload'].includes(step.do)) { kept.clear(); mended ||= step.do !== 'reload'; }
            if (step.do !== 'setting') kept.set(nameOf(host, last), { state: now.state, receipts: receiptsOn(host, last) });
            const broken = brokenRule(host, { mended });
            if (broken) fail(broken.rule, broken.message);
            if (!mended && host.store.problems().length) fail('skipped', host.store.problems()[0].message);
            host.store.rebuild();
            const rebuilt = differs(now, picture(host));
            if (rebuilt) fail('rebuild', rebuilt);
            if (!failure && (n % reloadEvery === reloadEvery - 1 || n === steps.length - 1)) {
                const cold = await openWorld(host);
                try { const diff = differs(now, picture(cold)); if (diff) fail('reload', diff); } finally { cold.close(); }
            }
            if (failure) break;
            n += 1;
        }
        if (!failure && story) { const diff = await toldAgain(host); if (diff) fail('told', diff); }
    } catch (error) {
        fail('thrown', error?.stack ?? String(error));
    } finally {
        host?.close();
        restore();
        Object.assign(console, { warn, info });
    }
    return { failure, stats };
}
