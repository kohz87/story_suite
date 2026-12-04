import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeStoryList, parsePairLines } from '../../../modules/people/core/core-record-parts/built-in-fields.js';
import { editorShownValue } from '../../../modules/people/dossier/dossier-edit-parts/fields.js';
import { applyCheck } from '../../../modules/checks/capture.js';
import { skillUse } from '../../../modules/checks/skill-use.js';
import { numbersOf } from '../../../modules/checks/numbers-read.js';

test('an ability keeps a skill rank, practice and cost only when they differ from Novice, 0 and free', () => {
    assert.deepEqual(normalizeStoryList([{ name: 'Mending', description: 'wounds', rank: 0, progress: 0, cost: 'free' }, 'Singing — well'], 16),
        [{ name: 'Mending', description: 'wounds' }, { name: 'Singing', description: 'well' }]);
    assert.deepEqual(normalizeStoryList([{ name: 'Lightning', rank: 'Adept', progress: 40, cost: 'Very Straining' }, { name: 'Odd', rank: 9, progress: 100, cost: 'heavy' }], 16),
        [{ name: 'Lightning', description: '', rank: 2, progress: 40, cost: 'very straining' }, { name: 'Odd', description: '' }]);
});

test("the dossier editor shows a rank in brackets, and a save keeps the same ability's practice and cost", () => {
    const abilities = [{ name: 'Lightning', description: 'calls it down', rank: 2, progress: 40, cost: 'straining' }, { name: 'Singing', description: '' }];
    const shown = editorShownValue({ abilities }, 'abilities');
    assert.equal(shown, 'Lightning [Adept] — calls it down\nSinging');
    assert.deepEqual(parsePairLines(shown, 16, abilities), abilities);
    assert.deepEqual(parsePairLines('lightning [Expert] — still', 16, abilities), [{ name: 'lightning', description: 'still', rank: 3, progress: 40, cost: 'straining' }]);
    assert.deepEqual(parsePairLines('Lightning', 16, abilities), [{ name: 'Lightning', description: '', progress: 40, cost: 'straining' }]);
    assert.deepEqual(parsePairLines('Song [of the sea]', 16), [{ name: 'Song [of the sea]', description: '' }]);
});

/** What one `? check` line with `who:` asks checks.roll for. */
function rollFor(who, { reader = 'Wessel', identity = null } = {}) {
    const asked = [];
    const ctx = {
        settings: () => ({}), read: () => ({ policy: { actors: { ca_00000001: { id: 'ca_00000001', name: 'Hired Hand', bonuses: {} } }, defaultActor: null } }),
        source: { evidence: 'rp_00000001' }, call: (_type, payload) => { asked.push(payload); return {}; },
        query: name => (name === 'skills.reader' ? { name: reader } : identity),
        fail: (code, message) => { throw Object.assign(new Error(message), { code }); },
    };
    applyCheck(ctx, { name: 'Lightning', labels: { who } });
    return asked[0];
}

test('who: is the reader (you, or the created name), a standalone actor, or a person NPC State knows', () => {
    for (const word of ['you', 'You', 'wessel']) assert.deepEqual(Object.keys(rollFor(word)).sort(), ['evidence', 'skill']);
    assert.equal(rollFor('hired hand').actor, 'ca_00000001');
    assert.equal(rollFor('Sai', { identity: { id: 'np_sai00001', nativeKey: 'npc_sai', name: 'Sai' } }).who, 'np_sai00001');
    assert.throws(() => rollFor('Nobody'), error => error.code === 'NOT_FOUND');
});

test("the gear adds its rarity's bonus only for a piece the Bag says is made for the try", () => {
    const asked = [];
    const partsWith = answer => skillUse({
        feature: () => true,
        query: (name, args) => {
            if (name === 'skills.skill') return { id: 'sk_00000001', name: 'Archery', rank: 2 };
            asked.push(args);
            return answer;
        },
    }, { enabled: true, skill: 'Archery', tried: 'loose with the longbow', roller: { reader: true }, numbers: numbersOf(null) }).parts.map(part => [part.reason, part.amount]);
    assert.deepEqual(partsWith({ made: true, rarity: 'rare' }), [['Archery (Adept)', 4], ['rare gear', 2]]);
    assert.deepEqual(partsWith({ made: true, rarity: 'uncommon', item: { stack: 's1', name: 'Horn-nocked yew bow' } }), [['Archery (Adept)', 4], ['Horn-nocked yew bow (uncommon)', 1]], 'named for the piece, as the mock\'s chip');
    assert.deepEqual(partsWith({ made: false, rarity: null }), [['Archery (Adept)', 4]]);
    assert.deepEqual(asked[0], { owner: 'party', words: ['Archery', 'loose with the longbow'] });
});
