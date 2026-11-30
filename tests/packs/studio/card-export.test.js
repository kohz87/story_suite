// Export card's pure side (studio/card-export.js, card-png.js) and the greetings in rename and delete: the V2 card's shape, nothing of the
// cast, lore or secrets in it, each composed line read back by the game's own resolver, the off states, the PNG chunk round trip, and a
// place rename or delete that a greeting names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { buildCard, cardState, greetingLine } from '../../../studio/card-export.js';
import { readCardPng, writeCardPng } from '../../../studio/card-png.js';
import { checkPack } from '../../../studio/check.js';
import { apply } from '../../../studio/model/edits.js';
import { openDoc } from '../../../studio/model/doc.js';
import { buildRefs, usedBy } from '../../../studio/model/refs.js';
import { renameId } from '../../../studio/model/rename.js';
import { resolveStartLine } from '../../../core/start-line.js';
import { crc32 } from '../../../packs/zip.js';
import { ARSVEIL, WORLD } from '../../core/start-line.helpers.js';

const TYPE0 = JSON.parse(readFileSync(new URL('../../../examples/packs/arsveil-type0/pack.json', import.meta.url), 'utf8'));
// The shipped pack without its own card text.
const BARE = structuredClone(TYPE0);
delete BARE.content.start.card;
delete BARE.content.start.greetings;
const GREETINGS = [
    { label: 'Main', text: 'Morning at the Guild desk. {{user}} looks up.' },
    { label: 'Prologue', text: 'Years before the frontier.', date: { year: 599, month: 10, day: 1 }, place: 'thousand-sails-hulkrow' },
];
const withStart = more => { const doc = structuredClone(BARE); doc.content.start = { ...doc.content.start, greetings: structuredClone(GREETINGS), ...more }; return doc; };
const session = (doc, more = {}) => ({ doc, kind: 'world', legacy: false, check: checkPack(JSON.stringify(doc)), ...more });

test('the card is chara_card_v2: greeting 1 with its line is the first message, the rest alternates, the V1 fields repeated', () => {
    const doc = withStart({ card: { name: 'The Frontier', description: 'A card description.' } });
    const { base, json } = buildCard(doc);
    assert.equal(base, 'arsveil-type0-card');
    const card = JSON.parse(json);
    assert.deepEqual([card.spec, card.spec_version], ['chara_card_v2', '2.0']);
    assert.deepEqual(Object.keys(card.data), ['name', 'description', 'personality', 'scenario', 'first_mes', 'mes_example', 'creator_notes',
        'system_prompt', 'post_history_instructions', 'alternate_greetings', 'tags', 'creator', 'character_version', 'extensions']);
    for (const key of ['name', 'description', 'personality', 'scenario', 'first_mes', 'mes_example']) assert.equal(card[key], card.data[key], key);
    assert.equal(card.data.name, 'The Frontier');
    assert.equal(card.data.description, 'A card description.');
    assert.equal(card.data.first_mes, `<!-- ~ start CY 611-10-01 07:00 | place: Bluewatch Village / Guild Office -->\n${GREETINGS[0].text}`);
    assert.deepEqual(card.data.alternate_greetings, [`<!-- ~ start CY 599-10-01 07:00 | place: Thousand Sails / Hulkrow -->\n${GREETINGS[1].text}`]);
    for (const key of ['personality', 'scenario', 'mes_example', 'system_prompt', 'post_history_instructions']) assert.equal(card.data[key], '', key);
    assert.deepEqual(card.data.tags, []);
    assert.deepEqual(card.data.extensions, {});
    assert.equal(card.data.creator, TYPE0.author ?? '');
    assert.equal(card.data.character_version, TYPE0.version);
    assert.ok(card.data.creator_notes.includes(`(${TYPE0.id}), version ${TYPE0.version}`));
    assert.equal(card.data.creator_notes.includes('lorebook'), false);
    assert.equal('character_book' in card.data, false);
});

test('with no card text the pack\'s name goes and the description stays empty; the lorebook link is off unless asked for', () => {
    const doc = withStart();
    const plain = JSON.parse(buildCard(doc).json).data;
    assert.equal(plain.name, TYPE0.name);
    assert.ok(TYPE0.description);
    assert.equal(plain.description, '', 'the pack\'s description is written for the pack\'s reader');
    const linked = JSON.parse(buildCard(doc, { lorebook: true }).json).data;
    assert.deepEqual(linked.extensions, { world: 'arsveil-type0-lorebook' });
    assert.match(linked.creator_notes, /lorebook "arsveil-type0-lorebook": import that lorebook too/);
});

test('only what was typed goes in: no cast, lore or secret text of the pack', () => {
    const doc = withStart();
    const { json } = buildCard(doc, { lorebook: true });
    const strings = [];
    const walk = value => { if (typeof value === 'string') strings.push(value); else if (value && typeof value === 'object') Object.values(value).forEach(walk); };
    walk([doc.content.cast, doc.content.lore]);
    const long = strings.filter(value => value.length > 40);
    assert.ok(long.length > 100);
    for (const value of long) assert.equal(json.includes(JSON.stringify(value).slice(1, -1)), false, value.slice(0, 60));
    // A marked record shows that none of the others goes in either.
    doc.content.cast[0].about = 'MARK-CAST';
    doc.content.cast[0].secrets = [{ id: 's', text: 'MARK-SECRET' }];
    doc.content.lore[0].text = 'MARK-LORE';
    assert.doesNotMatch(buildCard(doc).json, /MARK-/);
});

test('every composed line is read back by the game\'s resolver, against the places as packs.content gives them', () => {
    assert.equal(WORLD.id, TYPE0.id);
    const doc = withStart();
    for (const place of doc.content.places) {
        const line = greetingLine(doc, { date: { year: 600, month: 1, day: 2 }, place: place.id });
        const result = resolveStartLine(`${line}\nHello.`, ARSVEIL);
        assert.deepEqual(result.problems, [], line);
        assert.equal(result.place.name, place.name, line);
        assert.deepEqual(result.greeting, { year: 600, month: 1, day: 2, hour: 7, minute: 0 });
    }
    assert.equal(greetingLine(doc, { date: 'soon' }), '');
    assert.equal(greetingLine(doc, null), '');
});

test('Export card is off for a pack with errors, one with no greetings, a game pack, an old pack and no pack', () => {
    assert.deepEqual(cardState(session(withStart())), { on: true, note: null });
    const none = cardState(session(structuredClone(BARE)));
    assert.equal(none.on, false);
    assert.match(none.note, /add a greeting in Conditions › Start/);
    const bad = session(withStart({ greetings: [{ label: 'Main', text: '' }] }));
    assert.ok(bad.check.errors.length);
    assert.deepEqual(cardState(bad), { on: false, note: null });
    assert.deepEqual(cardState(session(withStart(), { kind: 'game' })), { on: false, note: null });
    assert.deepEqual(cardState(session(withStart(), { legacy: true })), { on: false, note: null });
    assert.deepEqual(cardState(null), { on: false, note: null });
});

// A 2 x 1 grey PNG, with whatever extra chunks are asked for before IEND.
function png(extra = []) {
    const chunk = (type, data) => {
        const body = Buffer.concat([Buffer.from(type), data]);
        const head = Buffer.alloc(4); head.writeUInt32BE(data.length);
        const tail = Buffer.alloc(4); tail.writeUInt32BE(crc32(body));
        return Buffer.concat([head, body, tail]);
    };
    const ihdr = Buffer.from([0, 0, 0, 2, 0, 0, 0, 1, 8, 0, 0, 0, 0]);
    return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.from([0, 10, 200]))),
        ...extra.map(([type, text]) => chunk(type, Buffer.from(text, 'latin1'))), chunk('IEND', Buffer.alloc(0))]));
}
// Every chunk's type and keyword, each CRC checked.
function chunks(bytes) {
    const data = Buffer.from(bytes);
    const out = [];
    for (let at = 8; at < data.length;) {
        const length = data.readUInt32BE(at);
        assert.equal(data.readUInt32BE(at + 8 + length), crc32(data.subarray(at + 4, at + 8 + length)), 'chunk CRC');
        const type = data.toString('latin1', at + 4, at + 8);
        const body = data.subarray(at + 8, at + 8 + length);
        out.push(type.endsWith('Xt') ? `${type}:${body.subarray(0, body.indexOf(0))}` : type);
        at += 12 + length;
    }
    return out;
}

test('the PNG writer: one chara chunk before IEND, old card chunks gone, other chunks kept, the UTF-8 text back as written', () => {
    const json = JSON.stringify({ name: 'Ünïcode 雨 😀', long: 'x'.repeat(100000) });
    const old = png([['tEXt', 'chara\0b2xk'], ['tEXt', 'ccv3\0b2xk'], ['iTXt', 'ccv3\0\0\0\0\0old'], ['tEXt', 'Title\0kept']]);
    assert.equal(readCardPng(old), 'old');
    const made = writeCardPng(old, json);
    assert.deepEqual(chunks(made), ['IHDR', 'IDAT', 'tEXt:Title', 'tEXt:chara', 'IEND']);
    assert.equal(readCardPng(made), json);
    assert.deepEqual(writeCardPng(made, json), made, 'writing again changes nothing');
    assert.equal(readCardPng(png()), null);
    assert.throws(() => writeCardPng(new Uint8Array([1, 2, 3]), '{}'), /not a PNG/);
    assert.throws(() => writeCardPng(made.subarray(0, made.length - 20), '{}'), /not a PNG/);
});

test('renaming a place rewrites the greetings that name it; a deleted one is counted, then reported by the checker', () => {
    const doc = openDoc({ doc: withStart() });
    const refs = buildRefs(doc);
    const uses = usedBy(refs, 'place', 'thousand-sails-hulkrow').map(use => use.path.join('.'));
    assert.ok(uses.includes('content.start.greetings.1.place'), uses.join(', '));
    const renamed = renameId(refs, doc, 'place', 'thousand-sails-hulkrow', 'hulkrow-quay');
    assert.ok(renamed.ok, renamed.refusal);
    const after = apply(doc, renamed.patches);
    assert.ok(after.ok, after.refusal);
    assert.equal(after.doc.doc.content.start.greetings[1].place, 'hulkrow-quay');
    assert.equal('place' in after.doc.doc.content.start.greetings[0], false);
    const at = doc.doc.content.places.findIndex(place => place.id === 'thousand-sails-hulkrow');
    const removed = apply(doc, [{ op: 'remove', path: ['content', 'places', at] }]);
    assert.ok(checkPack(removed.doc.text).errors.some(problem => problem.path === 'content.start.greetings[1].place'));
    assert.ok(usedBy(buildRefs(removed.doc), 'place', 'thousand-sails-hulkrow').some(use => use.dangling && use.path.join('.') === 'content.start.greetings.1.place'));
});
