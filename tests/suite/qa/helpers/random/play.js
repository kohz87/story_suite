// Random chats, one step played on the host with the calls the interface makes: a message and its reply, SillyTavern's own events for a swipe, a
// delete and an edit, the Bag's Edit (its text typed over and planned as the window does), the map's place Edit, the skills' Edit and the settings' store.
import { bagText } from '../../../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../../../modules/inventory/bag-text-plan.js';
import { openWorld } from './world.js';
import { replyText } from './lines.js';

const READER = 'Rav';
const at = (list, pick) => list[Math.min(list.length - 1, Math.floor(pick * list.length))];
/** The replies a step can mean (the greeting is not one), oldest first. */
export const repliesOf = host => host.ctx.chat.map((message, index) => (index > 0 && !message.is_user ? index : -1)).filter(index => index > 0);

/** Who the Bag's Edit offers beside you: those travelling with you (ui/select/build.js). */
export const companyOf = host => (host.sdk.query('people.travelling', { withAway: true }) ?? []).filter(row => row?.id && row.name).map(({ id, name }) => ({ id, name }));

const ITEM = /^(.+?) \| (\d+) \|(.*)$/;
function typed(text, step) {
    const rows = text.split('\n');
    const items = rows.map((row, index) => (ITEM.test(row) ? index : -1)).filter(index => index >= 0);
    const heads = rows.map((row, index) => (/^\[/.test(row) && !/Equipment\]/.test(row) ? index : -1)).filter(index => index >= 0);
    if (step.change === 'add') rows.splice(heads[0] + 1, 0, `Spare lamp | ${step.qty} |`);
    if (step.change === 'add' || !items.length) return rows.join('\n');
    const index = at(items, step.pick), [, name, count, rest] = ITEM.exec(rows[index]);
    if (step.change === 'count') rows[index] = `${name} | ${step.qty} |${rest}`;
    if (step.change === 'rename') rows[index] = `${name.replace(/ \(marked\)$/, '')} of old | ${count} |${rest}`;
    if (step.change === 'weight') rows[index] = `${name} | ${count} |${rest.replace(/\| weight: \d+/, '')} | weight: ${step.qty}`;
    if (step.change === 'drop') rows.splice(index, 1);
    if (step.change === 'move') { const [row] = rows.splice(index, 1); const to = at(heads, step.to); rows.splice(to > index ? to : to + 1, 0, row); }
    return rows.join('\n');
}

// The Bag as the Edit window opens it and saves `change(text)`; null when the window would keep Save off or nothing changed.
async function saveBag(host, change) {
    const model = host.sdk.query('inventory.bagEdit', { people: companyOf(host) });
    const start = bagText(model, { reader: READER });
    const plan = planBagText(model, start, change(start.text), { reader: READER, people: model.people });
    return plan.errors.length || !plan.payload ? null : host.sdk.command('inventory.bagEdit', plan.payload, { cause: 'ui' });
}

function placeEdit(host, step) {
    const place = at(host.sdk.query('atlas.view', {}).places, step.pick);
    if (!place) return null;
    const fields = { at: { at: step.at }, name: { name: `${place.name} old` }, xy: { x: step.x, y: step.y }, kind: { kind: 'hall' } }[step.change];
    return host.sdk.command('atlas.edit', { place: place.id, ...fields }, { cause: 'ui' });
}

function skillEdit(host, step, n) {
    const skill = at(host.sdk.query('skills.list', {}) ?? [], step.pick);
    const write = `wr_${String(n).padStart(8, '0')}`;
    if (step.change === 'add' || !skill) return host.sdk.command('skills.apply', { write, skills: [{ name: 'Weaving', rank: step.rank, fresh: true }] }, { cause: 'ui' });
    if (step.change === 'remove') return host.sdk.command('skills.apply', { write, remove: [skill.id] }, { cause: 'ui' });
    return host.sdk.command('skills.apply', { write, skills: [{ id: skill.id, ...(step.change === 'rank' ? { rank: step.rank } : { name: `${skill.name} again` }) }] }, { cause: 'ui' });
}

/**
 * Plays `step` (number `n`) on `host`. → { host, index?, result? }: the host to go on with (a reload opens another), the reply it touched, and a
 * reader's command's answer. A step that finds nothing to act on does nothing (`idle`).
 */
export async function playStep(host, step, n) {
    const played = await play(host, step, n);
    await played.host.settled?.();
    return played;
}

async function play(host, step, n) {
    const { st, ctx } = host;
    const replies = repliesOf(host), last = replies.at(-1);
    const idle = { host, idle: true };
    const story = `Reply ${n}: the story goes on.`;
    switch (step.do) {
        case 'reply': await host.send(`Message ${n}.`, replyText(story, step.lines)); return { host, index: ctx.chat.length - 1 };
        case 'swipe': if (!last) return idle; await host.swipe(replyText(story, step.lines)); return { host, index: last };
        case 'swipeBack': {
            const others = (ctx.chat[last]?.swipes ?? []).map((_, swipe) => swipe).filter(swipe => swipe !== ctx.chat[last].swipe_id);
            if (!last || !others.length) return idle;
            await st.swipeTo(last, at(others, step.pick));
            return { host, index: last };
        }
        case 'deleteLast': case 'deleteMiddle': {
            const from = step.do === 'deleteLast' ? replies.slice(-1) : replies.slice(0, -1);
            // (the first reply sets the scene and the clock; it stays)
            const index = at(from.filter(each => each !== replies[0]), step.pick ?? 0);
            if (!index) return idle;
            await st.deleteMessage(index);
            await st.deleteMessage(index - 1);
            return { host, index };
        }
        case 'editReply': {
            const index = at(replies.slice(1), step.pick);
            if (!index) return idle;
            const old = ctx.chat[index].mes, block = replyText('', step.lines).trim();
            const own = /<Changes>\n([\s\S]*?)\n<\/Changes>/.exec(old)?.[1] ?? '';
            await st.editMessage(index, `${old.split('\n')[0]}\n\n${step.keep ? block.replace('<Changes>\n', () => `<Changes>\n${own}\n`) : block}`);
            return { host, index, result: await host.sdk.reread(index) };
        }
        case 'reread': { const index = at(replies, step.pick); return index ? { host, index, result: await host.sdk.reread(index) } : idle; }
        case 'rebuild': host.store.rebuild(); return { host };
        case 'reload': { const next = await openWorld(host); host.close(); return { host: next }; }
        case 'bag': return { host, result: await saveBag(host, text => typed(text, step)) };
        case 'purse': return { host, result: await saveBag(host, text => text.replace(/^Purse: .*$/m, `Purse: ${step.coin} copper`)) };
        case 'place': return { host, result: await placeEdit(host, step) };
        case 'skill': return { host, result: await skillEdit(host, step, n) };
        case 'setting':
            if (step.feature) host.features.set(step.feature, step.on);
            else host.writes.settings.set('story-director', step.key, step.value);
            return { host };
        default: throw new Error(`no step called ${step.do}`);
    }
}
