// {{user}}'s lasting body and age (rule mark `youBody`): `~ you body:` is kept until another is written (a move never clears it), the first `~ you age:` on a dated clock
// gives the birth date, the age then moves with the clock and leads the You line the narrator reads; `scene.age` answers it with the life stage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost, hostAvailable } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { validateScene } from '../../../../modules/scene/index.js';
import { ageOn, bornFrom, stageOf } from '../../../../modules/scene/you-parts/age.js';
import { youGrammar } from '../../../../modules/scene/domains/index.js';
import { RULE_LINES } from '../../../../core/turn/rule-marks.js';
import { block, lastIndex, staticText, tailText } from './you.helpers.js';

const available = await hostAvailable();
const skip = available.ok ? false : available.reason;
const youOf = host => host.head().domains.scene.you;
const recordOf = (host, index = lastIndex(host)) => host.ctx.chat[index].extra.storySuite;
const problems = host => host.turn.problems().map(problem => problem.message).join(' ');
const ageNow = (host, args = {}) => host.sdk.query('scene.age', args);
const youLine = host => tailText(host).split('\n').find(line => line.startsWith('You: ')) ?? '';
const BODY = 'tall and wiry, a long face, a white scar through the left brow';

async function world(t, { dated = true } = {}) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text), chat: () => host?.ctx.chat ?? [] } });
    host = await createHost({ modules: [module], settings: { modules: { 'story-director': { 'tracker.maxJump': 3650 } } } });
    t.after(() => host.close());
    await host.send('Hello.', block('The road.', [...(dated ? ['~ time June 3, 1200, 08:00 am'] : []), '~ place Vell Harbour | kind: settlement']));
    return host;
}
const clockTo = async (host, year, month, day) => assert.equal((await host.sdk.command('director.clock', { year, month, day, minutes: 600 })).ok, true);

test('the pure parts: ages by the calendar day, the stages, what a stated age comes to, the marks and the grammar', () => {
    assert.equal(ageOn({ year: 1188, month: 6, day: 3 }, { year: 1200, month: 6, day: 2 }), 11);
    assert.equal(ageOn({ year: 1188, month: 6, day: 3 }, { year: 1200, month: 6, day: 3 }), 12);
    assert.equal(ageOn({ year: 1188, month: 6, day: 3 }, { year: 1187, month: 1, day: 1 }), null);
    assert.deepEqual([0, 12, 13, 15, 16, 17, 18, 59, 60].map(stageOf), ['child', 'child', 'young teen', 'young teen', 'teen', 'teen', 'adult', 'adult', 'elder']);
    assert.match(bornFrom('early twenties', undefined, () => null).problem, /number of years/u);
    assert.match(bornFrom('12', undefined, () => null).problem, /no date yet/u);
    const dated = name => (name === 'director.time' ? { minutes: 0 } : { preset: 'gregorian' });
    assert.ok(bornFrom('12 years old', undefined, dated).born);
    const only = name => (name === 'director.time' ? { minutes: 0, fromDefault: true } : { preset: 'gregorian' });
    assert.match(bornFrom('12', undefined, only).problem, /no date yet/u, 'a clock that is only a time of day anchors nothing');
    assert.equal(RULE_LINES.youBody({ kind: 'you' }), true);
    assert.equal(RULE_LINES.youBody({ kind: 'place' }), false);
    for (const gear of [false, true]) {
        assert.equal(youGrammar('', gear).includes('~ you body'), false, 'without the mark the grammar is as it was');
        const told = youGrammar('', gear, true);
        assert.ok(told.startsWith(youGrammar('', gear)) && !told.includes('\n'), 'one line: the old one, then the two additions');
        assert.match(told, /; ~ you body: .*at most 300 characters\); ~ you age: /u);
    }
});

test('body and age are set, told on the You line, and the age moves with the clock', { skip }, async t => {
    const host = await world(t);
    await host.send('Look.', block('You look down.', [`~ you body: ${BODY} | age: 12 | condition: tired`]));
    assert.equal(youOf(host).body, BODY);
    assert.deepEqual(youOf(host).born, [{ year: 1188, month: 6, day: 3, said: 1 }]);
    assert.ok(recordOf(host).rules.includes('youBody'));
    assert.deepEqual(validateScene(host.head().domains.scene), []);
    assert.equal(host.sdk.query('scene.you').body, BODY);
    assert.deepEqual(ageNow(host), { born: { year: 1188, month: 6, day: 3 }, age: 12, stage: 'child' });
    await host.send('On.', 'Quiet.');
    assert.match(youLine(host), new RegExp(`^You: age 12; body ${BODY}; condition tired`, 'u'));
    assert.match(staticText(host), /~ you wearing: .*; ~ you body: .*; ~ you age: /u);
    await clockTo(host, 1204, 6, 2);
    assert.equal(ageNow(host).age, 15);
    await clockTo(host, 1204, 6, 3);
    assert.deepEqual([ageNow(host).age, ageNow(host).stage], [16, 'teen']);
    await host.send('On.', 'Quiet.');
    assert.match(youLine(host), /^You: age 16; /u);
    assert.equal(ageNow(host, { minutes: host.head().domains.director.time.minutes - 5 * 366 * 1440 }).age, 10, 'the age on another date');
    await clockTo(host, 1180, 1, 1);
    assert.equal(ageNow(host), null, 'before the birth nothing is told');
});

test('a move never clears the body; a new body replaces it; empty clears it; a long one is cut at 300', { skip }, async t => {
    const host = await world(t);
    await host.send('Look.', block('Look.', [`~ you body: ${BODY}`]));
    await host.send('Go.', block('You walk on.', ['~ place Old Mill | kind: ruin']));
    assert.equal(youOf(host).body, BODY);
    await host.send('Later.', block('Later.', ['~ you body: broad now | and bearded']));
    assert.equal(youOf(host).body, 'broad now, and bearded');
    await host.send('Long.', block('Long.', [`~ you body: ${'b'.repeat(400)}`]));
    assert.equal(Array.from(youOf(host).body).length, 300);
    assert.deepEqual(validateScene(host.head().domains.scene), []);
    assert.equal((await host.sdk.command('scene.you', { body: '' })).ok, true);
    assert.equal(youOf(host).body, '');
});

test('the first age stands: the same age again is quiet, another one is a Problem, no date keeps none', { skip }, async t => {
    const host = await world(t);
    await host.send('Age.', block('Age.', ['~ you age: 12']));
    const dateOf = () => { const [{ said: _said, ...date }] = youOf(host).born; return JSON.stringify(date); };
    const born = dateOf();
    await host.send('Again.', block('Again.', ['~ you age: 12']));
    assert.equal(problems(host), '');
    await host.send('Other.', block('Other.', ['~ you age: 20 | condition: sore']));
    assert.match(problems(host), /already kept from the first age/u);
    assert.equal(youOf(host).condition, 'sore', 'the rest of the line is kept');
    assert.equal(dateOf(), born);

    const undated = await world(t, { dated: false });
    await undated.send('Age.', block('Age.', ['~ you age: 12 | condition: fine']));
    assert.equal(youOf(undated).born, undefined);
    assert.match(problems(undated), /no date yet/u);
});

test('swipes, a Re-read, a middle delete and a reload give what was built live', { skip }, async t => {
    const host = await world(t);
    await host.send('Age.', block('Age.', ['~ you age: 12 | body: small']));
    const index = lastIndex(host), first = JSON.stringify(host.head());
    assert.equal((await host.turn.reread(index)).ok, true);
    assert.equal(JSON.stringify(host.head()), first);
    await host.swipe(block('Else.', ['~ you age: 30']));
    assert.equal(youOf(host).born[0].year, 1170);
    assert.equal(youOf(host).body, undefined);
    await host.st.swipeTo(index, 0);
    assert.equal(JSON.stringify(host.head()), first);
    await host.send('Year.', block('A year on.', ['! time +400d', '~ you condition: well']));
    assert.equal(ageNow(host).age, 13);
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live);
    await host.turn.onChatChanged();
    assert.equal(JSON.stringify(host.head()), live);
    await host.st.deleteMessage(index - 1);
    await host.st.deleteMessage(index - 1);
    assert.equal(youOf(host).born, undefined, 'deleting the reply that gave the age takes it back');
    assert.equal(youOf(host).condition, 'well');
    assert.deepEqual(validateScene(host.head().domains.scene), []);
});

test('a reply without the mark reads the line as before, on every Re-read: body and age are not parts', { skip }, async t => {
    const host = await world(t);
    await host.send('Old.', block('Old.', ['~ you condition: tired | body: small | age: 12']));
    const index = lastIndex(host);
    recordOf(host).rules = recordOf(host).rules.filter(rule => rule !== 'youBody');
    assert.equal((await host.turn.reread(index)).ok, true);
    const first = JSON.stringify(host.head());
    assert.equal(youOf(host).condition, 'tired');
    assert.equal(youOf(host).body, undefined);
    assert.equal(youOf(host).born, undefined);
    assert.equal((await host.turn.reread(index)).ok, true);
    assert.equal(JSON.stringify(host.head()), first);
});

test('an old chat (its first reply has no mark) keeps the grammar line it had, though its new replies are marked', { skip }, async t => {
    const host = await world(t);
    const first = host.ctx.chat.findLast(message => !message.is_user).extra.storySuite;
    first.rules = first.rules.filter(rule => rule !== 'youBody');
    await host.send('On.', block('Quiet.', ['~ you body: small']));
    await host.send('On.', 'Quiet.');
    const line = staticText(host).split('\n').find(item => item.startsWith('~ you '));
    assert.ok(line);
    assert.doesNotMatch(line, /you body|you age/u);
    assert.equal(youOf(host).body, 'small', 'a line written in a marked reply is still kept');
});
