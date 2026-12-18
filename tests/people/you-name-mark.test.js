// The `youName` rule mark (static: set on a reply's first live capture): the player's own name where a people line names a person is read as "you" when
// nobody has that name. A tie with the player fills "Who you are to them" while it is empty; a lie to the player is to You; a line about the player is
// refused with a sentence naming them. An older reply reads every line as before, live and on Re-read; replay == live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite } from './helpers/pacing-suite.js';

const people = s => s.host.head().domains.people;
const oren = s => people(s).npcs.npc_oren;
const same = (s, why) => { const live = JSON.stringify(people(s)); s.host.store.rebuild(); assert.equal(JSON.stringify(people(s)), live, why); };
async function warned(run) {
    const seen = [];
    const original = console.warn;
    console.warn = (...args) => { seen.push(args.join(' ')); };
    try { await run(); } finally { console.warn = original; }
    return seen.join('\n');
}
// (the persona's name is the fake SillyTavern's user name, as `persona.name` answers it)
// An older reply: every rule mark it would get except `youName` (the live capture reads the same list).
function older(s) {
    const { setRuleMarks } = s.host.store;
    s.host.store.setRuleMarks = (index, names) => {
        if (names.includes('youName')) names.splice(names.indexOf('youName'), 1);
        return setRuleMarks(index, names);
    };
    return () => { s.host.store.setRuleMarks = setRuleMarks; };
}
const rig = (name = 'Corvan Ashe') => suite({ lines: true, user: name });

test('an old reply without the mark refuses a tie with the player as before, live, on Re-read and on rebuild', async () => {
    const s = await rig();
    const restore = older(s);
    let at;
    const said = await warned(async () => { at = await s.say(['~ tie Oren | with: Corvan Ashe | tag: +kin']); });
    restore();
    assert.match(said, /Corvan Ashe has no record yet/);
    assert.equal(oren(s).relationshipSummary ?? '', '');
    const again = await warned(() => s.host.sdk.reread(at));
    assert.match(again, /Corvan Ashe has no record yet/, 'the Re-read refuses it again');
    assert.equal(oren(s).relationshipSummary ?? '', '');
    same(s, 'rebuild');
});

test('a new reply: a tie with the player (whole name, first name or you) fills who you are to them; swipe, Re-read and rebuild agree', async () => {
    const s = await rig();
    const said = await warned(() => s.say(['~ tie Oren | with: Corvan | tag: +kin, +ally']));
    assert.doesNotMatch(said, /not used/, said);
    assert.equal(oren(s).relationshipSummary, 'Kin, an ally');
    assert.equal(s.host.head().domains.people.bonds.npcs.npc_oren?.ties ?? undefined, undefined, 'no tie is stored under the player');
    const at = s.host.store.headIndex();
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(oren(s).relationshipSummary, 'Kin, an ally', 'the Re-read');
    same(s, 'rebuild after the Re-read');
    await s.swipe(['~ tie Oren | with: you | tag: +rival']);
    assert.equal(oren(s).relationshipSummary, 'A rival', 'the swipe decides anew');
    same(s, 'rebuild after the swipe');
    const kept = await warned(() => s.say(['~ tie Oren | with: Corvan Ashe | tag: +friend']));
    assert.doesNotMatch(kept, /not used/);
    assert.equal(oren(s).relationshipSummary, 'A rival', 'a sentence already there is kept');
});

test('a new reply: a dropped tag with the player changes nothing and is no problem; an unknown one, or a drop beside a tag, is refused; a lie to the player by name is to You', async () => {
    const s = await rig();
    const before = JSON.stringify(people(s).npcs.npc_oren);
    const dropped = await warned(() => s.say(['~ tie Oren | with: Corvan Ashe | tag: -kin']));
    assert.equal(dropped, '', 'no refusal for a drop');
    assert.equal(JSON.stringify(people(s).npcs.npc_oren), before, 'nothing changed');
    const mixed = await warned(() => s.say(['~ tie Oren | with: Corvan Ashe | tag: +kin, -ally']));
    assert.match(mixed, /a tie with you is who you are to them/);
    const said = await warned(() => s.say(['~ tie Oren | with: Corvan Ashe | tag: +stranger', '~ lie Oren | to: Corvan Ashe | said: I was at the mill all night']));
    assert.match(said, /a tie with you is who you are to them/);
    const lies = JSON.parse(s.host.head().domains.people.bonds.npcs.npc_oren.lies);
    assert.deepEqual(lies.map(lie => lie.to), ['You']);
    same(s, 'rebuild');
});

test('a new reply: the player as the person a line is about is still refused, with a sentence naming them', async () => {
    const s = await rig();
    const said = await warned(() => s.say(['~ know Corvan Ashe | about: Oren | fact: keeps a ledger | how: saw', '~ lie Corvan | to: Oren | said: the cart is mine']));
    assert.match(said, /Corvan Ashe is you; ~ know is what a listed person learns/);
    assert.match(said, /Corvan is you; ~ lie is a lie told to you/);
    assert.doesNotMatch(said, /has no record yet/);
});

test('a person named like the player wins: the line is theirs, not the player\'s', async () => {
    const s = await rig('Oren');
    await warned(() => s.say(['~ tie Sister Temiwa | with: Oren | tag: +ally']));
    assert.equal(people(s).npcs.npc_temiwa.relationshipSummary ?? '', '', 'the tie is with the person Oren');
    assert.ok(JSON.stringify(s.host.head().domains.people.bonds.npcs.npc_temiwa.ties).includes('ally'));
    const first = await rig('Oren Vale');
    const said = await warned(() => first.say(['~ tie Sister Temiwa | with: Oren | tag: +ally']));
    assert.doesNotMatch(said, /not used/);
    assert.equal(people(first).npcs.npc_temiwa.relationshipSummary ?? '', '', 'a first name a person has is that person');
});
