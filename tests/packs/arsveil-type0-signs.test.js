// The shipped Arsveil-Type0 signs: every gated secret has one, about its own person, that gives no word of the secret away and is like no other.
// A failure names the person and the secret's id only, never a text: people play this pack.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contentOf } from '../../packs/content.js';
import { validatePack } from '../../packs/validate.js';

const source = readFileSync(new URL('../../examples/packs/arsveil-type0/pack.json', import.meta.url), 'utf8');
const rows = cast => cast.flatMap(person => (person.secrets ?? []).filter(secret => secret.gate).map(secret => ({ person, secret, at: `${person.id}/${secret.id}` })));
const written = rows(JSON.parse(source).content.cast);
const wordsOf = text => text.toLowerCase().match(/\p{L}+/gu) ?? [];
const namesOf = person => [person.name, ...(person.aliases ?? [])];
const failing = bad => written.filter(bad).map(row => row.at);

test('every gated secret has a sign, and all of them reach packs.content', () => {
    assert.ok(written.length > 0);
    assert.deepEqual(failing(({ secret }) => !secret.sign), []);
    const kept = new Map(rows(contentOf([validatePack(source).pack], 'cast')).map(row => [row.at, row.secret.sign]));
    assert.deepEqual(failing(({ secret, at }) => kept.get(at) !== secret.sign), []);
});

test('no sign shares a word of five or more letters with its secret, names aside (the first five letters are compared)', () => {
    const long = (text, names) => wordsOf(text).filter(word => word.length >= 5 && !names.has(word)).map(word => word.slice(0, 5));
    assert.deepEqual(failing(({ person, secret }) => {
        const names = new Set(namesOf(person).flatMap(wordsOf));
        const told = new Set(long(`${secret.text} ${secret.id}`, names));
        return long(secret.sign, names).some(word => told.has(word));
    }), []);
});

test('a sign is one sentence that starts with the person\'s name, and no two are alike', () => {
    assert.deepEqual(failing(({ person, secret }) => !namesOf(person).some(name => secret.sign.startsWith(name) && !/^\p{L}/u.test(secret.sign.slice(name.length)))), []);
    assert.deepEqual(failing(({ secret }) => !/^[^.!?]+\.$/.test(secret.sign)), []);
    const deed = ({ person, secret }) => wordsOf(secret.sign.slice(person.name.split(/[ -]/)[0].length)).slice(0, 3).join(' ');
    const seen = new Map();
    for (const row of written) seen.set(deed(row), (seen.get(deed(row)) ?? 0) + 1);
    assert.deepEqual(failing(row => seen.get(deed(row)) > 1), []);
});
