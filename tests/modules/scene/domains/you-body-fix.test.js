// The lasting body does not take from the item lines' guaranteed room, and the age line's edge cases: an identical later line keeps the age when the first goes, a birth
// date is a real calendar date, and the common ways of writing an age are read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost, hostAvailable } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { bornFrom } from '../../../../modules/scene/you-parts/age.js';
import { block, lastIndex, tailText } from './you.helpers.js';

const available = await hostAvailable();
const skip = available.ok ? false : available.reason;

async function world(t, start = '~ time June 3, 1200, 08:00 am') {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text), chat: () => host?.ctx.chat ?? [] } });
    host = await createHost({ modules: [module], settings: { modules: { 'story-director': { 'tracker.maxJump': 3650 } } } });
    t.after(() => host.close());
    await host.send('Hello.', block('The road.', [start, '~ place Vell Harbour | kind: settlement']));
    return host;
}
const ageNow = host => host.sdk.query('scene.age');

test('a 300-character body takes no room from the guaranteed Carried lines', { skip }, async t => {
    const carried = async extra => {
        const host = await world(t);
        const items = Array.from({ length: 25 }, (_, n) => `+ item Trinket number ${n} of the long road`);
        await host.send('Pack.', block('You pack.', [...items, '~ weather a cold drizzle blowing in off the sea', '+ present Ada, Bram, Cole', '~ you wearing: a patched grey coat and boots | condition: tired', ...extra]));
        await host.send('On.', 'Quiet.');
        return tailText(host).split('\n').filter(line => line.startsWith('Carried'));
    };
    const without = await carried([]);
    const with_ = await carried([`~ you body: ${'broad '.repeat(50)}`]);
    assert.ok(without.length > 0);
    assert.deepEqual(with_, without);
});

test('an identical second age line keeps the age after the first is deleted, live, rebuilt and re-read', { skip }, async t => {
    const host = await world(t);
    await host.send('Age.', block('Age.', ['~ you age: 12']));
    const first = lastIndex(host);
    await host.send('Again.', block('Again.', ['~ you age: 12']));
    await host.send('Third.', block('Third.', ['~ you age: 12 | condition: fine']));
    await host.st.deleteMessage(first - 1);
    await host.st.deleteMessage(first - 1);
    assert.equal(ageNow(host)?.age, 12);
    assert.deepEqual(host.store.problems(), []);
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live);
    assert.equal((await host.turn.reread(lastIndex(host))).ok, true);
    assert.equal(ageNow(host).age, 12);
});

test('a birth date is a real day: 29 February less one year is 28 February', { skip }, async t => {
    const host = await world(t, '~ time February 29, 2024, 08:00 am');
    await host.send('Age.', block('Age.', ['~ you age: 1']));
    assert.deepEqual(ageNow(host).born, { year: 2023, month: 2, day: 28 });
    assert.equal(ageNow(host).age, 1);
});

test('common ways of writing an age are read, and an age over 999 is refused', () => {
    const dated = name => (name === 'director.time' ? { minutes: 0 } : { preset: 'gregorian' });
    for (const text of ['12', '12.', '12 years', '12 years old', '12-year-old', '12 year-old', '12-years-old', '12yo', '12 y/o', '12 yrs old', '12-yr-old', '12 years of age', 'aged 12', 'age 12']) {
        const found = bornFrom(text, undefined, dated);
        assert.ok(found.born, `${text}: ${found.problem}`);
    }
    assert.ok(bornFrom('999', undefined, dated).born);
    for (const text of ['1000', '12000 years old']) assert.match(bornFrom(text, undefined, dated).problem, /at most 999/u, text);
    for (const text of ['early twenties', '-3', '12 winters', '12-13', '']) assert.match(bornFrom(text, undefined, dated).problem, /number of years/u, text);
});
