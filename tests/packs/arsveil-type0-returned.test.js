// The storylines Arsveil-Type0 0.1.32 took back from Arsveil: none has a date, each first chapter waits for a cause or a chance and each later one for the chapter
// before it, none tells of people Type0 has elsewhere, and what is local waits for the reader to come near.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = folder => JSON.parse(readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8')).content;
const EVENTS = read('arsveil-type0').worldEvents;
const byId = new Map(EVENTS.map(event => [event.id, event]));
const CHAINS = ['hm-regency', 'hm-diet-vote', 'ard-election', 'bells-schism', 'motes-dark', 'elf-price-paid', 'ledger-council-notes', 'forts-bastion-mutiny',
    'tithe-blockade', 'sea-throat-stirs', 'chain-rising', 'cough-cure-offer', 'muster-grand-muster', 'deep-leyline-hall', 'orders-paid-crown', 'beacon-fate', 'winter-tower-blamed'];

test('each later chapter waits for the one before it, never for a day of the calendar', () => {
    for (const id of CHAINS) {
        const event = byId.get(id);
        assert.ok(event, id);
        assert.match(event.window.after, /^fired:/, id);
        assert.ok(byId.has(/^fired:([\w-]+)/.exec(event.window.after)[1]), id);
        assert.ok(!JSON.stringify([event.requires, event.window]).includes('date:'), id);
    }
});

test('Highmark debases its coin only when it is short: a divided or contested crown, a war, or the river\'s Notes', () => {
    const clip = byId.get('ledger-highmark-clip');
    assert.equal(clip.window, undefined);
    assert.deepEqual(clip.requires, ['start']);
    assert.ok(clip.requires_any.includes('court-divided@highmark-empire-realm') && clip.requires_any.includes('at-war@highmark-empire-realm'));
    assert.ok(clip.effects.set.some(text => text.startsWith('coin-debased@')));
});

test('people stay where Type0 has them: Nasai is not sent for, and Fenwald\'s journal is the one Kel carries', () => {
    for (const id of ['bw-fighter-arrives', 'winter-fenwald-journal']) assert.equal(byId.has(id), false, id);
    assert.ok(byId.get('winter-tap-lore').requires.includes('fact:kel-journal-shown'));
    assert.ok(!byId.get('orders-paid-crown').outcomes.some(outcome => /Bluewatch/.test(outcome.name)), 'Bluewatch may still stand');
});

test('local trouble comes only near the reader, regional is likelier there, and a great scene waits a while for them', () => {
    for (const id of ['auv-glass-cough', 't0-dungeon-shut', 'forts-grain-sale', 'motes-binder-hunt']) assert.ok(byId.get(id).requires.includes('near:@region'), id);
    for (const id of ['north-herds-off-route', 'orders-bastion-in-lieu', 'elf-thornheart']) assert.equal(byId.get(id).likelier_if['near:@region'], '×3', id);
    for (const id of ['hm-diet-vote', 'ard-election', 'forts-bastion-mutiny', 'chain-rising', 'bells-bell-founder']) assert.equal(byId.get(id).waits_for, 'near', id);
    // (the wide world goes on without the reader, Bluewatch's fall too)
    for (const id of ['hm-vanish', 'bells-open', 'ledger-highmark-clip', 'bw-bluewatch-falls']) assert.doesNotMatch(JSON.stringify([byId.get(id).requires, byId.get(id).waits_for]), /near:|in:/, id);
});
