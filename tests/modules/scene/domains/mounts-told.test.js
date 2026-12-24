// What the story tells of a mount (rule mark `mountTold`; made-up animals): a new name with its key, load and place kept, its old names, "Known name (Name)",
// its description and an age that grows with the story's date, what the narrator is told, and that a Re-read, a rebuild and a deleted reply agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { validateScene } from '../../../../modules/scene/index.js';
import { block, fresh, lastIndex, names, problems, tailText } from './mounts.helpers.js';

const FILLY = '+ mount Dapple-grey filly | kind: horse | where: with the party';
const say = (host, ...lines) => host.send('Go on.', block('On.', lines));
const rows = host => host.head().domains.scene.mounts;
const row = (host, name) => host.sdk.query('mounts.list').find(each => each.name === name);
const [DATE, NEXT] = ['~ time March 10, 1203, 9:00 am', '! time March 11, 1204, 9:00 am'];

// (a story with a clock and a calendar)
async function dated(t) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [createModule()], settings: { modules: { 'story-director': { 'tracker.maxJump': 3650 } } } });
    t.after(() => host.close());
    await say(host, DATE);
    return host;
}

function rebuilt(host) {
    const live = JSON.stringify(host.head().domains.scene);
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head().domains.scene), live, 'a rebuild equals live');
    assert.deepEqual(validateScene(host.head().domains.scene), []);
}

test('the story renames a mount: the key, the load and the place stay, the old name still finds it, by an item line too', async t => {
    const host = await fresh(t);
    await say(host, FILLY, '+ item Saddlebags | on: Dapple-grey filly');
    const [key] = Object.keys(rows(host));
    await say(host, '~ mount Dapple-grey filly | name: Sleet');
    assert.deepEqual([names(host), Object.keys(rows(host)), rows(host)[key].was], [['Sleet'], [key], ['Dapple-grey filly']]);
    await say(host, '~ mount Dapple-grey filly | condition: tired', '+ item Rope | on: Dapple-grey filly');
    assert.equal(row(host, 'Sleet').condition, 'tired');
    assert.deepEqual(Object.values(host.head().domains.inventory.stacks).map(stack => stack.on), [key, key]);
    await say(host, '+ mount Dapple-grey filly | condition: rested');
    assert.deepEqual([names(host), row(host, 'Sleet').condition], [['Sleet'], 'rested'], 'no second one');
    rebuilt(host);
    const live = JSON.stringify(rows(host));
    await host.sdk.command('mounts.edit', { mount: 'Sleet', name: 'Frost' });
    await say(host, '~ mount Sleet | condition: lame');
    assert.deepEqual([names(host), row(host, 'Frost').condition, rows(host)[key].was], [['Frost'], 'lame', ['Sleet', 'Dapple-grey filly']], 'a rename by hand is remembered too');
    assert.notEqual(JSON.stringify(rows(host)), live);
    await say(host, '- mount Dapple-grey filly');
    assert.deepEqual(names(host), []);
    rebuilt(host);
});

test('a present name wins over an old one, a taken name is refused, and two that had a name are never guessed between', async t => {
    const host = await fresh(t);
    await say(host, FILLY, '+ mount Burr | kind: mule');
    await say(host, '~ mount Dapple-grey filly | name: Burr');
    assert.match(problems(host).join(' '), /already the name of another mount/);
    await say(host, '~ mount Dapple-grey filly | rename: Sleet', '~ mount Burr | name: Dapple-grey filly');
    await say(host, '~ mount Dapple-grey filly | condition: lame');
    assert.deepEqual([row(host, 'Dapple-grey filly').kind, row(host, 'Sleet').condition], ['mule', '']);
    await say(host, '~ mount Dapple-grey filly | name: Thistle');
    await say(host, '~ mount Dapple-grey filly | condition: sore');
    assert.match(problems(host).join(' '), /no mount called/, 'both had it');
});

test('a reply that renames a mount and takes its old name off the list keeps it', async t => {
    const host = await fresh(t);
    await say(host, FILLY);
    await say(host, '~ mount Dapple-grey filly | name: Sleet', '- mount Dapple-grey filly');
    assert.deepEqual(names(host), ['Sleet']);
    await say(host, '+ mount Bay colt | kind: horse', '- mount Sleet', '+ mount Rime | kind: horse');
    assert.deepEqual(names(host), ['Bay colt', 'Rime'], 'gone and new is no rename');
});

test('a thing in the Bag with a mount\'s old name is what the line means, not the renamed mount', async t => {
    const host = await fresh(t);
    await say(host, FILLY);
    await say(host, '~ mount Dapple-grey filly | name: Sleet');
    await say(host, '+ item Bay colt | mount');
    await host.sdk.command('inventory.edit', { stack: Object.keys(host.head().domains.inventory.stacks)[0], name: 'Dapple-grey filly' });
    await say(host, '- mount Dapple-grey filly');
    assert.deepEqual([names(host), Object.keys(host.head().domains.inventory.stacks)], [['Sleet'], []]);
    rebuilt(host);
});

test('"Known name (Sleet)" and "Sleet (known name)" name the mount; a bracket that is no name does not', async t => {
    for (const [said, name, desc] of [
        ['~ mount Dapple-grey filly (Sleet)', 'Sleet', 'Dapple-grey filly'], ['+ mount Sleet (dapple-grey filly)', 'Sleet', 'Dapple-grey filly'], ['~ mount Dapple-grey filly (Black Bess)', 'Black Bess', 'Dapple-grey filly'],
        ...['(lame)', '(Lame)', '(Grey Mare)', '(Stray Oar)', '(Wessel)', '(Wessel\'s)', '(2)', '(Dapple Grey)'].map(bracket => [`~ mount Dapple-grey filly ${bracket}`, 'Dapple-grey filly', undefined]),
    ]) {
        const host = await fresh(t);
        await say(host, FILLY, '+ mount Burr | kind: mule | where: ridden by Wessel');
        await say(host, `${said} | condition: fed`);
        assert.deepEqual([names(host), row(host, name)?.desc, row(host, name)?.condition], [[name, 'Burr'], desc, 'fed'], said);
    }
    const host = await fresh(t);
    await say(host, FILLY, '+ mount Sleet | kind: horse');
    await say(host, '~ mount Dapple-grey filly (Sleet) | condition: fed');
    assert.match(problems(host).join(' '), /no mount called/, 'two rows fit');
    await say(host, '~ mount Sleet (Grey Filly) | desc: quick');
    assert.deepEqual([names(host), row(host, 'Sleet').desc], [['Dapple-grey filly', 'Sleet'], 'quick'], 'what it looks like is no name');
});

test('desc:, note: and look: describe it, the last one told stands, cut to 300; a label with nothing after it changes nothing', async t => {
    const host = await fresh(t);
    await say(host, `${FILLY} | note: warhorse-built, frost-cool breath`);
    assert.equal(row(host, 'Dapple-grey filly').desc, 'warhorse-built, frost-cool breath');
    await say(host, '~ mount Dapple-grey filly | desc:');
    assert.equal(row(host, 'Dapple-grey filly').desc, 'warhorse-built, frost-cool breath');
    await say(host, `~ mount Dapple-grey filly | look: ${'tall '.repeat(90)}`);
    const kept = row(host, 'Dapple-grey filly').desc.length;
    assert.ok(kept > 280 && kept <= 300);
});

test('a deleted or swiped reply takes back what it told, and a later one still applies', async t => {
    const host = await dated(t);
    await say(host, FILLY);
    await say(host, '~ mount Dapple-grey filly | desc: shy | age: 2 years', '~ mount Dapple-grey filly (Sleet)');
    const middle = lastIndex(host);
    await say(host, '~ mount Sleet | desc: bold | age: 3 | name: Rime');
    const [key] = Object.keys(rows(host));
    await host.st.deleteMessage(middle);
    assert.deepEqual(host.store.problems(), []);
    assert.deepEqual([row(host, 'Rime').desc, row(host, 'Rime').age, rows(host)[key].was[0]], ['bold', '3 years', 'Sleet']);
    rebuilt(host);
    await host.st.deleteMessage(lastIndex(host));
    assert.deepEqual([names(host), Object.keys(row(host, 'Dapple-grey filly')).filter(field => ['desc', 'age', 'was'].includes(field))], [['Dapple-grey filly'], []]);
    rebuilt(host);
});

test('a reply without the mark reads its lines as it did', async t => {
    const host = await fresh(t);
    await say(host, FILLY, '~ mount Dapple-grey filly | name: Sleet | desc: shy | age: 4');
    assert.deepEqual(names(host), ['Sleet']);
    const stamp = host.ctx.chat[lastIndex(host)].extra.storySuite;
    stamp.rules = stamp.rules.filter(name => name !== 'mountTold');
    await host.turn.reread(lastIndex(host));
    assert.deepEqual([names(host), row(host, 'Dapple-grey filly').desc], [['Dapple-grey filly'], undefined]);
    rebuilt(host);
});

test('an age grows with the story date: months under three years, then years; the same age told again is no new birthday', async t => {
    const host = await dated(t);
    await say(host, `${FILLY} | age: 19 months`, '+ mount Burr | kind: mule | age: about 6', '+ mount Dun mare | kind: horse | age: 4', '+ mount Peat cart | kind: cart | age: 3');
    const ages = () => host.sdk.query('mounts.list').map(each => each.age);
    assert.deepEqual(ages(), ['19 months', 'about 6 years', '4 years', undefined]);
    assert.match(problems(host).join(' '), /Peat cart is no animal/);
    await say(host, '! time February 1, 1204, 9:00 am');
    await say(host, '~ mount Dun mare | age: 4 years');
    assert.deepEqual(ages(), ['29 months', 'about 6 years', '4 years', undefined]);
    await say(host, '! time March 11, 1204, 9:00 am');
    assert.deepEqual(ages(), ['31 months', 'about 7 years', '5 years', undefined], 'told "4 years" just before, it still turns five');
    await say(host, '~ mount Dun mare | age: 9', '~ mount Burr | age: very old');
    assert.deepEqual(ages(), ['31 months', 'about 7 years', '9 years', undefined]);
    assert.match(problems(host).join(' '), /age of Burr was not understood/);
    rebuilt(host);
});

test('the narrator is told the age and the start of the description, with the party only', async t => {
    const host = await dated(t);
    await say(host, `${FILLY} | age: 4 | desc: ${'long-legged and quick, '.repeat(6)}`, '+ mount Burr | kind: mule | where: stabled at Far Ford | desc: grizzled | age: 9');
    await host.send('Look.', 'Quiet.');
    assert.match(tailText(host), /Mounts: Dapple-grey filly \(horse, 4 years, long-legged and quick, long-legged and quick[^)]{0,20}…, 35 km\/day, with the party\); Burr \(mule, 25 km\/day, stabled at Far Ford\)/);
});

test('the reader changes all three by hand and clears them; what is no age is refused', async t => {
    const host = await dated(t);
    const send = (type, payload) => host.sdk.command(type, payload);
    assert.equal((await send('mounts.add', { name: 'Burr', kind: 'mule', desc: 'grizzled', age: '9 years' })).ok, true);
    assert.deepEqual([row(host, 'Burr').desc, row(host, 'Burr').age], ['grizzled', '9 years']);
    assert.match((await send('mounts.edit', { mount: 'Burr', age: 'ancient' })).message, /not understood/);
    assert.equal((await send('mounts.edit', { mount: 'Burr', desc: '', age: '' })).ok, true);
    assert.deepEqual([row(host, 'Burr').desc, row(host, 'Burr').age], [undefined, undefined]);
    rebuilt(host);
});

test('a new animal by a renamed one\'s old name is a new row; without a kind the line still means the renamed one', async t => {
    const host = await dated(t);
    await say(host, FILLY);
    await say(host, '~ mount Dapple-grey filly | name: Sleet');
    await say(host, '+ mount Dapple-grey filly | kind: horse | where: stabled at Weir');
    assert.deepEqual(names(host).sort(), ['Dapple-grey filly', 'Sleet']);
    assert.equal(row(host, 'Sleet').where, 'with the party');
    await say(host, '- mount Dapple-grey filly');
    assert.deepEqual(names(host), ['Sleet']);
    await say(host, '+ mount Dapple-grey filly | condition: lame');
    assert.deepEqual([names(host), row(host, 'Sleet').condition], [['Sleet'], 'lame']);
    await say(host, '+ item Oat sack | on: Dapple-grey filly (Sleet)');
    const { stacks } = host.head().domains.inventory;
    assert.equal(Object.values(stacks).filter(stack => stack.on === Object.keys(rows(host))[0]).length, 1, 'loaded by its name with the other in brackets');
});
