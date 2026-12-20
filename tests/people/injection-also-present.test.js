import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInjection } from '../../modules/people/core/continuity-core.js';
import { buildInjection as plainInjection, createNpcRecord } from '../../modules/people/core/core.js';
import { alsoPresentBlock, shortLook } from '../../modules/people/core/core-injection-parts-parts/also-present.js';

const LONG_LOOK = 'Half-elf woman, about 170 cm: a runner\'s long legs and narrow shoulders, wiry rather than strong, and a little stooped from years over a ledger desk. '
    + 'Long, straight copper hair worn forward like a curtain, hiding half her face. '
    + 'What shows is a narrow chin, freckled cheeks and pale green eyes that rarely hold yours. '
    + 'A thin scar along her left thumb from a slipped penknife.';

function person(name, look, extra = {}) {
    const npc = createNpcRecord(name);
    Object.assign(npc, { present: true, lastSeenTurn: 5, personality: 'careful and kind', speech: 'quiet', overallAppearance: look, appearance: look }, extra);
    return npc;
}

test('shortLook keeps a short look whole', () => {
    assert.equal(shortLook('Tall man with a grey beard and blue eyes.'), 'Tall man with a grey beard and blue eyes.');
});

test('shortLook keeps the kind, then hair and eyes, even when the hair line speaks of a veil or curtain', () => {
    const look = shortLook(LONG_LOOK);
    assert.ok(look.length <= 240, look);
    assert.match(look, /^Half-elf woman\./);
    assert.match(look, /Long, straight copper hair worn forward like a curtain/);
    assert.match(look, /pale green eyes/);
    assert.ok(shortLook(LONG_LOOK.replace('curtain', 'veil')).includes('copper hair worn forward like a veil'));
});

test('shortLook splits a long first sentence so the hair in it is kept', () => {
    const look = shortLook('Broad young woman with long ash-blonde hair in a thick braid, a soldier\'s shoulders and calloused hands from years of pulling oars on the river barges, and a laugh that carries. '
        + 'Grey eyes, a broken nose set slightly crooked, and a sunburnt neck. Her boots are always muddy and her coat is always open even in the rain.');
    assert.match(look, /^Broad young woman/);
    assert.match(look, /ash-blonde hair/);
    assert.match(look, /Grey eyes/);
    assert.doesNotMatch(look, /boots/);
});

test('present people beyond the dossier limit get one look line each; the sent dossiers, the absent, the dead and the archived do not', () => {
    const people = [
        person('Aldo', 'Stocky man with a shaved head.'),
        person('Bria', 'Tall woman with black braids.'),
        person('Cass', LONG_LOOK),
        person('Dov', 'Thin boy with red hair.', { present: false }),
        person('Edda', 'Old woman with white hair.', { lifeState: 'deceased', lifeStateCertainty: 'explicit', lifeStateReason: 'fell' }),
        person('Fenn', 'Short man with a brown beard.', { archived: true }),
    ];
    const text = buildInjection(people, 'Aldo and Bria talk while Cass listens.', 5, 2);
    const also = text.split('\n').filter(line => line.includes('(present, looks only)'));
    assert.match(text, /ALSO PRESENT, LOOKS ONLY/);
    assert.equal(also.length, 1, text);
    assert.match(also[0], /^- Cass \(present, looks only\): Half-elf woman\. Long, straight copper hair/);
    assert.doesNotMatch(text, /Dov \(present|Fenn \(present|Edda \(present/);
    assert.equal((text.match(/Aldo/g) || []).length >= 1, true);
    assert.doesNotMatch(text, /- (?:Aldo|Bria) \(present, looks only\)/);
});

test('no look lines when every present person has a dossier', () => {
    const people = [person('Aldo', 'Stocky man with a shaved head.'), person('Bria', 'Tall woman with black braids.'), person('Cass', LONG_LOOK)];
    assert.doesNotMatch(buildInjection(people, 'They talk.', 5, 3), /ALSO PRESENT/);
    assert.match(plainInjection(people, 'They talk.', 5, 1), /- Cass \(present, looks only\)/);
});

test('the block holds only whole lines that fit the room, and says which it listed', () => {
    const people = ['Gil', 'Hal', 'Ivo'].map(name => person(name, `${name}'s look: short dark hair and brown eyes.`));
    const ids = new Set();
    const all = alsoPresentBlock(people, new Set(), 10000, npc => npc.name, ids);
    assert.equal(all.split('\n').length, 4);
    assert.equal(ids.size, 3);
    const header = all.split('\n')[0];
    const two = alsoPresentBlock(people, new Set(), header.length + 1 + all.split('\n')[1].length + 5);
    assert.equal(two.split('\n').length, 2);
    assert.equal(alsoPresentBlock(people, new Set(), 20), '');
});
