// Which wordings name two held people as twins of each other. The refused ones are the cases the three earlier reviews blocked, named after them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNpcRecord, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { reconcileSocialState } from '../../modules/people/social/social.js';
import { namedTwins } from '../../modules/people/twins/pairs.js';

const person = (name, extra = {}) => normalizeNpcRecord({ ...createNpcRecord(name, []), id: `npc_${name.toLowerCase().replaceAll(' ', '_')}`, ...extra });
// Ana, Bren and Zed (who carries the words), in that order.
const withZed = extra => namedTwins([person('Ana'), person('Bren'), person('Zed', extra)]);
const tie = relation => namedTwins([person('Ana'), person('Mira', { keyRelationships: [`Ana — ${relation}`] })]);
const linksNobody = (list, read) => { for (const words of list) assert.deepEqual(read(words), [], words); };
const links = (list, read, pair) => { for (const words of list) assert.deepEqual(read(words), [pair], words); };

test('REV-twins 1: a parent\'s "twin son", "father of the twins", "twin flame" and "not her twin" link nobody', () => {
    linksNobody(['twin son', 'twin daughter', 'twin sons', 'twin children', 'one of the twins', 'daughter, one of the twins', 'father of the twins', "the twins' mother", 'mother of twins',
        'twin flame', 'not her twin', 'sibling of the twins', "twin's husband", "twin sister's son", 'husband of her twin', 'twin cousin', 'twin brother-in-law', 'late twin', 'former twin'], tie);
});

test('REV-twins2 4: "a twin" and "the twin" link nobody', () => linksNobody(['a twin', 'the twin'], tie));

test('REV-twins2 1: a role where "twin" describes someone else links nobody ("Wife of Ana\'s twin brother" and the others)', () => {
    linksNobody(["Wife of Ana's twin brother", "Married to Ana's twin", "Lover of Ana's twin", "Nurse to Ana's twin, devoted", 'Guardian to the twin of Ana', 'Raised the twin sister of Ana',
        "Ana's twin son", 'Mother of the twin sister of Ana', "Ana's twin brother's wife", "Twin sister of Ana's husband", "One of Ana's twins", "Ana's twins' nanny", "Ana's late twin", "Wife Of Ana's Twin"], role => withZed({ role }));
});

test('REV-twins3 2: a clause after a comma or dash that describes the person named just before it links nobody', () => {
    linksNobody(["Married to Bren, Ana's twin brother", "Wife of Bren, Ana's twin", 'Wife of Bren, the twin of Ana', "Wife of Bren — Ana's twin brother", 'Servant of Bren, twin brother of Ana', "Bren, Ana's twin"],
        role => withZed({ role }).filter(pair => pair.includes(2)));
});

test('REV-twins3 3: a tie whose tail points at someone else ("twin (Ana\'s)", "(to Ana)", ", Ana\'s") links nobody', () => {
    linksNobody(["twin (Ana's)", 'twin brother (to Ana)', "twin, Ana's", 'twin; of Ana', 'twin, not really'], tie);
});

test('the copy NPC State makes of "wife of her twin brother" on the other person ("twin sibling") links nobody, nor does "twin son"', () => {
    for (const relation of ['wife of her twin brother', 'twin son', 'one of the twins']) {
        const settled = reconcileSocialState({ npcs: [person('Zed', { keyRelationships: [`Ana — ${relation}`] }), person('Ana')], socialGraph: { version: 1, edges: [], unresolved: [] } }, {});
        assert.deepEqual(namedTwins(settled.state.npcs), [], relation);
    }
    const real = reconcileSocialState({ npcs: [person('Zed', { keyRelationships: ['Ana — twin brother'] }), person('Ana')], socialGraph: { version: 1, edges: [], unresolved: [] } }, {});
    assert.deepEqual(namedTwins(real.state.npcs), [[0, 1]]);
});

// NPC State's reconcile, as a load runs it.
const settle = state => reconcileSocialState(state, { provenance: 'migration', confidence: 'migration' }).state;

test('REV-twins2 1, later: the copied "twin sibling" still links nobody once the "wife of her twin brother" entry is gone or reworded', () => {
    for (const later of [[], ['Ana — in-law'], ['Ana — family'], ['Ana — sister by marriage']]) {
        const first = settle({ npcs: [person('Zed', { keyRelationships: ['Ana — wife of her twin brother'] }), person('Ana')], socialGraph: { version: 1, edges: [], unresolved: [] } });
        assert.deepEqual(first.npcs[1].keyRelationships, ['Zed — twin sibling'], 'the copy this is about');
        const out = settle({ ...first, npcs: first.npcs.map(npc => (npc.name === 'Zed' ? { ...npc, keyRelationships: later } : npc)) });
        assert.deepEqual(namedTwins(out.npcs), [], JSON.stringify(later));
    }
});

test('REV-twins2 1: an entry "twin sibling" on its own is no evidence, and does not stop the side that says "twin brother"', () => {
    linksNobody(['twin sibling', 'her twin sibling', 'twin sibling / rival'], tie);
    assert.deepEqual(namedTwins([person('Ana', { keyRelationships: ['Zed — twin sibling'] }), person('Zed', { keyRelationships: ['Ana — twin brother'] })]), [[0, 1]]);
});

test('"twin blades", "the Twin" as a title or a place, and a twin NPC State does not hold link nobody', () => {
    linksNobody(["wields Ana's twin blades", "Ana's twin blades", 'Keeper of the Twin', 'Captain of the Twin of Ana Pass', 'the Twin', "Corin's twin", 'Twin sister of Corin'], role => withZed({ role }));
    linksNobody(['Zed and Corin are twins.', "Corin's twin Zed."], background => withZed({ background }));
    linksNobody(['twin blades', 'twin brother'], relation => namedTwins([person('Zed', { keyRelationships: [`Corin — ${relation}`] }), person('Ana')]));
});

test('a denial, a question, a rumour or half a sentence links nobody', () => {
    linksNobody(['Zed and Ana are not twins.', 'Are Zed and Ana twins?', 'Zed and Ana are twins?', 'Everyone says Zed and Ana are twins.', 'If Zed and Ana are twins.', 'Zed and Ana are twins, or so he claims.',
        "Ana's twin Zed's wife.", "Married to Bren, Ana's twin brother.", 'Mother of twins Zed and Ana.', "Ana's twin Zed Marsh.", "Ana's twin and Zed left.", "Ana's twin brother."], background => withZed({ background }));
});

test('two partners, a shared name, or a first name two people have: nobody', () => {
    assert.deepEqual(namedTwins([person('Ana'), person('Bea', { role: 'Twin sister of Ana' }), person('Cora', { role: 'Twin sister of Ana' })]), []);
    assert.deepEqual(namedTwins([person('Ana Vell'), person('Ana Marsh'), person('Zed', { role: 'Twin brother of Ana' })]), []);
});

test('the positive forms: a tie, a role, "X and Y are twins", "X\'s twin Y", "Y, X\'s twin sister" and a field "twin of X"', () => {
    links(['twin', 'twin sister', 'twin brother', 'her twin', 'his twin brother', 'older twin brother', 'identical twin', 'twin; rival', 'twin (estranged)', 'twin, older by minutes'], tie, [0, 1]);
    links(['Twin sister of Ana', "Ana's twin", "Ana's twin sister", "Blacksmith; Ana's twin brother", "Blacksmith, Ana's twin brother", 'The twin of Ana', "Ana's twin, who runs the forge",
        "Ana's Twin Brother", "Widow of Bren; Ana's twin", "Bren's wife, Ana's twin", 'twin of Ana', 'Zed and Ana are twins'], role => withZed({ role }), [0, 2]);
    links(['Zed and Ana are twins.', 'Grew up inland. Ana and Zed are identical twins.', "Ana's twin Zed.", "Ana's twin Zed runs the forge.", "Zed, Ana's twin sister.", "Ana's twin sister, Zed."], background => withZed({ background }), [0, 2]);
    assert.deepEqual(namedTwins([person('Ana'), person('Bea', { keyRelationships: ['twin of Ana'] })]), [[0, 1]], 'a field "twin of X" on Y');
    assert.deepEqual(namedTwins([person('May'), person('June', { background: 'May and June are twins.' })]), [[0, 1]], 'a name that is also a hedge word');
    assert.deepEqual(namedTwins([person('Ana Vell'), person('Zed', { role: 'Twin brother of Ana' })]), [[0, 1]], 'one person with that first name');
});
