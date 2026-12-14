// Alike things as one line of the Bag's Edit (owner, 13 Dec: six throwing knives are one line of 6): a smaller count deletes some, a bigger one makes more, a
// line of the same name in another group moves some, a rename renames them all; what is saved is what the text says, on the real host and on replay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { parseBagText } from '../../../modules/inventory/bag-text-parse.js';
import { fresh, reply, stacksNamed, same, writePeople } from './bag-flow.helpers.js';

const WHO = { reader: 'Rav', people: [] };
const model = host => host.sdk.query('inventory.bagEdit', { people: [] });
const textOf = host => bagText(model(host), WHO).text;
const plan = (host, text) => { const now = model(host); return planBagText(now, bagText(now, WHO), text, WHO); };
async function save(host, text) {
    const { payload, errors } = plan(host, text);
    assert.deepEqual(errors, [], text);
    const answer = payload ? await host.sdk.command('inventory.bagEdit', payload, { cause: 'ui' }) : { ok: true };
    assert.equal(answer.ok, true, `${answer.message}\n${text}\n${JSON.stringify(payload)}`);
    return payload;
}
const KNIVES = 'Boning knives | 6 | for throwing';
async function six(t) {
    const host = await fresh(t);
    await host.send('Loot.', reply('Six knives.', ['+ item Burlap sack | kind: bag', '+ item Boning knives | qty: 6 | kind: weapon | in: Burlap sack | desc: for throwing']));
    return host;
}
// What a text says is where: { 'group|name': count }.
const counts = text => {
    const out = {};
    for (const item of parseBagText(text, { ...WHO, roomy: true }).items) out[`${item.key}|${item.name.toLowerCase()}`] = (out[`${item.key}|${item.name.toLowerCase()}`] ?? 0) + item.qty;
    return out;
};

test('six knives are one line of 6; the text unchanged saves nothing', async t => {
    const host = await six(t);
    assert.equal(textOf(host).split('\n').filter(line => line.startsWith('Boning knives')).join(), KNIVES);
    assert.equal(plan(host, textOf(host)).payload, null);
});

test('a smaller count deletes only what is gone, a bigger one makes more in the same bag, an emptied line deletes them all', async t => {
    const host = await six(t);
    const ids = stacksNamed(host, 'Boning knives').map(stack => stack.id);
    const payload = await save(host, textOf(host).replace(KNIVES, 'Boning knives | 4 | for throwing'));
    assert.deepEqual([payload.table.delete.length, payload.table.edit.length, payload.moves], [2, 0, undefined]);
    const left = stacksNamed(host, 'Boning knives');
    assert.ok(left.length === 4 && left.every(stack => ids.includes(stack.id)));
    await save(host, textOf(host).replace('Boning knives | 4', 'Boning knives | 7'));
    const now = stacksNamed(host, 'Boning knives');
    assert.deepEqual([now.length, new Set(now.map(stack => stack.in)).size, now.every(stack => stack.qty === 1)], [7, 1, true]);
    await same(t, host, 'grown');
    await save(host, textOf(host).split('\n').filter(line => !line.startsWith('Boning knives')).join('\n'));
    assert.equal(stacksNamed(host, 'Boning knives').length, 0);
});

test('some of them in another group are moved there, worn ones too; a new name or note is for them all', async t => {
    const host = await six(t);
    const ids = new Set(stacksNamed(host, 'Boning knives').map(stack => stack.id));
    const text = textOf(host).replace(KNIVES, 'Boning knives | 3 | for throwing').replace('[Inventory > Rav]', '[Inventory > Rav]\nBoning knives | 1 | for throwing')
        .replace('[Inventory > Rav > Equipment]', '[Inventory > Rav > Equipment]\nBoning knives | 2 | for throwing');
    const payload = await save(host, text);
    assert.deepEqual([payload.table, payload.moves.length], [undefined, 3], 'moved, not made again');
    const now = stacksNamed(host, 'Boning knives');
    assert.ok(now.length === 6 && now.every(stack => ids.has(stack.id)));
    assert.deepEqual([now.filter(stack => stack.equipped !== null).length, now.filter(stack => stack.in).length], [2, 3]);
    await save(host, textOf(host).replace(/^Boning knives \| (\d) \| .*$/gm, 'Throwing knives | $1 | well balanced'));
    assert.equal(stacksNamed(host, 'Throwing knives').length, 6);
    assert.equal(textOf(host).match(/Throwing knives \| \d \| well balanced/g).length, 4, 'the sack, loose, and the two worn');
    await same(t, host, 'renamed');
});

test('more than one line can take at once is refused and nothing changes; another item\'s line renamed onto theirs stays a line error', async t => {
    const host = await six(t);
    const before = textOf(host);
    const { payload } = plan(host, before.replace(KNIVES, 'Boning knives | 60 | for throwing'));
    assert.equal((await host.sdk.command('inventory.bagEdit', payload, { cause: 'ui' })).ok, false);
    assert.equal(textOf(host), before);
    await host.send('Rope.', reply('A rope.', ['+ item Rope']));
    assert.match(plan(host, textOf(host).replace(/^Rope \| 1.*$/m, 'Boning knives | 1 | for throwing')).errors[0]?.message ?? '', /already on line/);
});

const notes = host => stacksNamed(host, 'Knife').map(stack => `${stack.place ?? (stack.in ? 'in' : 'loose')} ${stack.note}`.trim()).sort();

test('a piece unlike the others has its own line and stays when they go, or go elsewhere', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('Knives.', ['+ item Knife | qty: 4 | kind: weapon', '+ item Knife | kind: weapon | note: chipped']));
    const rest = textOf(host).replace('\nKnife | 4 |', '');
    assert.notEqual(rest, textOf(host));
    await save(host, `${rest}\n\n[Place > Old barn]\nKnife | 3 |`);
    assert.deepEqual(notes(host), ['Old barn', 'Old barn', 'Old barn', 'loose chipped']);
    await save(host, textOf(host).replace('\nKnife | 3 |', ''));
    assert.deepEqual(notes(host), ['loose chipped']);
});

test('pieces on lines of their own are moved, not made again, when one line takes the count', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('Knives.', ['+ item Knife | qty: 2 | kind: weapon | note: heirloom', '+ item Knife | kind: weapon | left at: Old barn | note: barn one']));
    const ids = stacksNamed(host, 'Knife').map(stack => stack.id).sort();
    await save(host, textOf(host).replace('\nKnife | 2 |', '').replace('Knife | 1 |', 'Knife | 3 |'));
    assert.deepEqual(stacksNamed(host, 'Knife').map(stack => stack.id).sort(), ids);
    assert.deepEqual(notes(host), ['Old barn barn one', 'Old barn heirloom', 'Old barn heirloom']);
});

test('a bag deleted with its line while another bag takes the count: what was in it goes there', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('Bags.', ['+ item Pack | kind: bag', '+ item Sack | kind: bag', '+ item Knife | qty: 2 | kind: weapon | in: Pack', '+ item Knife | qty: 2 | kind: weapon | in: Sack']));
    const ids = stacksNamed(host, 'Knife').map(stack => stack.id).sort();
    await save(host, textOf(host).replace(/\n\n\[Inventory > Rav > Sack[^\n]*\nKnife \| 2 \|/, '').replace('Knife | 2 |', 'Knife | 4 |'));
    assert.deepEqual([stacksNamed(host, 'Sack').length, stacksNamed(host, 'Knife').map(stack => stack.id).sort()], [0, ids]);
});

test('a companion: their keepsake of the same name is left alone, and a new name is for all of their pieces', async t => {
    const host = await fresh(t);
    const sai = { id: 'npc_sai00001', name: 'Sai' };
    await host.send('Loot.', reply('Knives.', ['+ item Knife | qty: 3 | kind: weapon | desc: plain', '+ item Dirk | qty: 3 | kind: weapon']));
    await writePeople(host, [{ ...sai, withYou: true, keepsakes: [{ name: 'Knife', description: 'plain' }] }]);
    const read = () => { const now = host.sdk.query('inventory.bagEdit', { people: [sai] }); return { now, text: bagText(now, WHO) }; };
    const edited = async change => {
        const { now, text } = read();
        const { payload, errors } = planBagText(now, text, change(text.text), { reader: 'Rav', people: now.people });
        assert.deepEqual(errors, []);
        assert.equal((await host.sdk.command('inventory.bagEdit', payload, { cause: 'ui' })).ok, true);
        return payload;
    };
    assert.deepEqual(Object.keys(await edited(text => text.replace('Knife | 3 |', 'Knife | 1 |'))), ['table'], 'two of yours deleted, nothing taken back');
    await host.sdk.command('inventory.bagEdit', { moves: stacksNamed(host, 'Dirk').map(stack => ({ stack: stack.id, to: 'carried', container: '', owner: sai.id })) }, { cause: 'ui' });
    await edited(text => text.replace('Dirk | 3 |', 'Stiletto | 3 |'));
    assert.deepEqual([stacksNamed(host, 'Stiletto').length, read().text.text.includes('Stiletto | 3 |')], [3, true]);
});

test('a line moved past another keeps its own note and count, not those of one of its name that is deleted; more of a ruined piece are ruined too', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('Bags.', ['+ item Pack | kind: bag', '+ item Sack | kind: bag', '+ item Knife | qty: 2 | kind: weapon | in: Pack', '+ item Rope | qty: 2 | note: rotten | in: Pack',
        '+ item Corn | in: Sack', '+ item Knife | kind: weapon | note: heirloom | in: Sack', '+ item Rope | note: silk | in: Sack', '+ item Dirk | kind: weapon']));
    const moved = textOf(host).split('\n').filter(line => !/^(?:Knife|Rope) \|/.test(line)).join('\n').replace(/^Dirk .*$/m, '$&\nKnife | 1 |\nRope | 1 |');
    await save(host, moved);
    assert.deepEqual(['Knife', 'Rope'].flatMap(name => stacksNamed(host, name).map(stack => `${stack.in ?? 'loose'} ${stack.qty} ${stack.note}`)), ['loose 1 heirloom', 'loose 1 silk']);
    await host.send('Ruined.', reply('It snaps.', ['~ item Dirk | wear: ruin']));
    await save(host, textOf(host).replace('Dirk | 1 |', 'Dirk | 3 |'));
    assert.match(textOf(host), /^Dirk \| 3 \|/m);
});

test('lots that stack: what is put down and what is picked up in one Save do not run together; a line renamed to a thing that stacks keeps its count', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('Ropes.', ['+ item Pack | kind: bag', '+ item Rope | qty: 3', '+ item Rope | qty: 2 | left at: Old barn', '+ item Knife | kind: weapon', '+ item Darts | qty: 3']));
    await save(host, textOf(host).replace('Rope | 3 |', 'Rope | @ |').replace('Rope | 2 |', 'Rope | 3 |').replace('Rope | @ |', 'Rope | 2 |'));
    const at = () => stacksNamed(host, 'Rope').map(stack => `${stack.place ?? 'loose'} ${stack.qty}`).sort();
    assert.deepEqual(at(), ['Old barn 3', 'loose 2']);
    await host.send('Gone.', reply('Thrown.', ['- item Darts | qty: 3']));
    await save(host, textOf(host).replace('Knife | 1 |', 'Darts | 5 |'));
    assert.equal(stacksNamed(host, 'Darts').reduce((sum, stack) => sum + stack.qty, 0), 5);
    await same(t, host, 'lots');
});

test('whatever is written, the Bag after the Save is what the text says', async t => {
    let seed = 7;
    const roll = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
    const host = await fresh(t);
    await host.send('Loot.', reply('A lot.', ['+ item Burlap sack | kind: bag', '+ item Leather pack | kind: bag',
        '+ item Dagger | qty: 5 | kind: weapon | in: Burlap sack', '+ item Dagger | qty: 2 | kind: weapon', '+ item Rope | qty: 2 | note: tarred', '+ item Rope | qty: 3 | note: frayed',
        '+ item Rope | qty: 4 | in: Leather pack', '+ item Lamp', '+ item Dagger | kind: weapon | note: chipped', '+ item Rope | qty: 2 | left at: Old barn', '+ item Dagger | qty: 2 | kind: weapon | left at: Old barn']));
    for (let round = 0; round < 40; round += 1) {
        const lines = textOf(host).split('\n');
        const heads = lines.flatMap((line, at) => (line.startsWith('[') ? [at] : []));
        const name = ['Dagger', 'Rope'][roll(2)];
        const rows = lines.flatMap((line, at) => (line.startsWith(`${name} |`) ? [at] : []));
        const extra = [];
        for (const at of rows) {
            const qty = Number(lines[at].split('|')[1]);
            const way = roll(4);
            if (way === 0) lines[at] = `${name} | ${1 + roll(rows.length > 4 ? qty : 5)} |`;
            if (way === 1 && qty > 1) { const part = 1 + roll(qty - 1); lines[at] = `${name} | ${qty - part} |`; extra.push(part); }
            if (way === 2 && rows.length > 1) { lines[at] = null; if (rows.length < 5) extra.push(qty); }
        }
        // (one line a group: a second one of a name is added to the first by the count alone)
        for (const part of extra) {
            const head = heads[roll(heads.length)];
            const end = lines.findIndex((line, at) => at > head && typeof line === 'string' && line.startsWith('['));
            const had = lines.findIndex((line, at) => at > head && (end < 0 || at < end) && typeof line === 'string' && line.startsWith(`${name} |`));
            if (had >= 0) lines[had] = `${name} | ${Number(lines[had].split('|')[1]) + part} |`;
            else lines[head] = `${lines[head]}\n${name} | ${part} |`;
        }
        const text = lines.filter(line => line !== null).join('\n');
        if (plan(host, text).errors.length) continue;
        await save(host, text);
        const clean = all => Object.fromEntries(Object.entries(counts(all)).sort());
        assert.deepEqual(clean(textOf(host)), clean(text), `round ${round}`);
    }
    await same(t, host, 'after the edits');
});
