// Which wordings name two held people as twins of each other. The refused ones are the cases the three earlier reviews blocked, named after them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNpcRecord, mergeScanResult, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { reconcileSocialState } from '../../modules/people/social/social.js';
import { namedTwins } from '../../modules/people/twins/pairs.js';
import { ownTwinClauses, twinRelation, twinSentences } from '../../modules/people/twins/wording.js';
import { twinBirthdays } from '../../modules/people/twins/share.js';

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
        "Ana's twin Zed's wife.", "Married to Bren, Ana's twin brother.", 'Mother of twins Zed and Ana.', "Ana's twin Zed Marsh.", "Ana's twin, Zed learned, had fled.", "Ana's twin and Zed left.", "Ana's twin brother."], background => withZed({ background }));
});

test('two partners, a shared name, or a first name two people have: nobody', () => {
    assert.deepEqual(namedTwins([person('Ana'), person('Bea', { role: 'Twin sister of Ana' }), person('Cora', { role: 'Twin sister of Ana' })]), []);
    assert.deepEqual(namedTwins([person('Ana Vell'), person('Ana Marsh'), person('Zed', { role: 'Twin brother of Ana' })]), []);
});

test('the positive forms: a tie, a role, "X and Y are twins", "X\'s twin Y", "Y, X\'s twin sister" and a field "twin of X"', () => {
    links(['twin', 'twin sister', 'twin brother', 'her twin', 'his twin brother', 'older twin brother', 'identical twin', 'twin; rival', 'twin (estranged)', 'twin, older by minutes'], tie, [0, 1]);
    links(['Twin sister of Ana', "Ana's twin", "Ana's twin sister", "Blacksmith; Ana's twin brother", "Blacksmith, Ana's twin brother", 'The twin of Ana', "Ana's twin, who runs the forge",
        "Ana's Twin Brother", "Widow of Bren; Ana's twin", 'twin of Ana', 'Zed and Ana are twins'], role => withZed({ role }), [0, 2]);
    links(['Zed and Ana are twins.', 'Grew up inland. Ana and Zed are identical twins.', "Ana's twin Zed.", "Ana's twin Zed runs the forge.", "Zed, Ana's twin sister.", "Ana's twin sister, Zed."], background => withZed({ background }), [0, 2]);
    assert.deepEqual(namedTwins([person('Ana'), person('Bea', { keyRelationships: ['twin of Ana'] })]), [[0, 1]], 'a field "twin of X" on Y');
    assert.deepEqual(namedTwins([person('May'), person('June', { background: 'May and June are twins.' })]), [[0, 1]], 'a name that is also a hedge word');
    assert.deepEqual(namedTwins([person('Ana Vell'), person('Zed', { role: 'Twin brother of Ana' })]), [[0, 1]], 'one person with that first name');
});

test('REV-DROP9C-A 1: a relative of a twin described by a lower-case noun or a held name with a tail links nobody, as a role and as an unlabelled entry', () => {
    const roles = ["Married to the smith, Ana's twin", "Wife of the baker, Ana's twin brother", "Widow of the old captain — Ana's twin", "Husband to the innkeeper, Ana's twin",
        "Betrothed to a fisherman, Ana's twin", 'Mother of a daughter, the twin of Ana', "Guardian to an orphan, Ana's twin sister", "Cares for a sick man, Ana's twin brother",
        "Wife of Bren the smith, Ana's twin", "Wife of Bren (the smith), Ana's twin", "Wife of Bren Vell the younger, Ana's twin", "Married to Bren of the north, Ana's twin",
        "Daughter-in-law to the miller; wife to his heir, the twin of Ana", "Bren's wife, Ana's twin",
        // (the same class: an earlier clause further back, no preposition, a possessive)
        "Wife of the baker, a quiet woman, Ana's twin", "Serves the lord, Ana's twin brother", "Looks after a sick man, Ana's twin", "The smith's widow, Ana's twin", "Nurse, Ana's twin",
        "Loves a sailor — Ana's twin", "Employed by old tom, Ana's twin"];
    linksNobody(roles, role => withZed({ role }));
    linksNobody(["married to the smith, Ana's twin", "nurse to a sick man, twin of Ana"], entry => withZed({ keyRelationships: [entry] }));
});

test('REV-DROP9C-A 2: a hedge, a bare name or "is ..." in a later clause links nobody', () => {
    const roles = ["Ana's twin — or so she says", "Ana's twin, in appearance only", "Ana's twin, by reputation", "Ana's twin, adopted", "Ana's twin, in spirit", "Ana's twin, so the songs say",
        "Ana's twin, they say", "Ana's twin, by oath", "Ana's twin, sworn", "Ana's twin, a smith, or so he said", "Ana's twin, Corin", "Ana's twin, Corin Vell", "Ana's twin, is his master", "Ana's twin, the smith, is his master"];
    linksNobody(roles, role => withZed({ role }));
    linksNobody(["Serves Ana; Ana's twin, Corin, is his master"], role => withZed({ role }));
    // With Corin held, the words say Corin is the twin, and nothing links Zed.
    assert.deepEqual(namedTwins([person('Ana'), person('Corin'), person('Zed', { role: "Serves Ana; Ana's twin, Corin, is his master" })]), [[0, 1]]);
});

test('REV-DROP9C-B 3: a figurative or rumoured tail links nobody, nor does "twin / sister-in-law"', () => {
    linksNobody(["Ana's twin, in spirit", "Ana's twin, so the songs say"], role => withZed({ role }));
    linksNobody(['twin, they say', 'twin sister (by oath)', 'twin / sister-in-law', 'twin, sister in law', 'twin; sworn', 'twin, in spirit', 'twin sister (adoptive)'], tie);
});

test('REV-DROP9C2-A 3: "allegedly", "in name only", "he lies" and the rest of that list link nobody, as a role, a tie or background', () => {
    const words = ['allegedly', 'apparently', 'perhaps', 'maybe', 'in name only', 'nominally', 'honorary', 'in looks', 'in all but blood', 'metaphorically', 'according to gossip', 'impostor', 'an impostor', 'he lies'];
    linksNobody(words.map(word => `Ana's twin, ${word}`), role => withZed({ role }));
    linksNobody(words.flatMap(word => [`twin, ${word}`, `twin (${word})`]), tie);
    linksNobody(words.flatMap(word => [`Zed, Ana's twin, ${word}.`, `Ana's twin Zed, ${word}.`]), background => withZed({ background }));
});

test('a full stop or "..." ends a segment as a semicolon does, in a role, in background and in a tie\'s tail', () => {
    const kinds = {
        role: [role => withZed({ role }), [["Wife of the baker", "Ana's twin"], ["Ana's twin", 'runs the forge'], ["Ana's twin", 'or so she says']]],
        background: [background => withZed({ background }), [['Zed lives north', 'Zed and Ana are twins'], ['Zed and Ana are twins', 'They sing'], ["Ana's twin Zed", 'perhaps']]],
        // (the relation's own words: NPC State's store rewrites some "; ..." ties as "relation | dynamic" before the pass reads them)
        tie: [relation => (twinRelation(relation, ['Ana', 'Bren']) ? [relation.slice(0, 4)] : []), [['twin', 'in the north'], ['twin', 'maybe'], ['twin', 'to Bren'], ['twin sister', 'a smith']]],
    };
    for (const [kind, [read, cases]] of Object.entries(kinds)) {
        for (const [one, two] of cases) {
            const want = read(`${one}; ${two}`);
            for (const stop of ['. ', '... ', '...', '… ', '…']) assert.deepEqual(read(`${one}${stop}${two}`), want, `${kind}: ${one}${stop}${two}`);
        }
        assert.ok(cases.some(([one, two]) => read(`${one}; ${two}`).length), `${kind}: some case links`);
    }
});

// Ana and Zed held, with and without Bren; Zed carries the words.
const casts = extra => [withZed(extra), namedTwins([person('Ana'), person('Zed', extra)])];

test('REV-DROP9C3-A 1: the full stop of a common title or a capital initial ends nothing, so a twin\'s relative is not linked', () => {
    for (const role of ["Wife of Dr. Ana's twin", "Married to Mr. Ana's twin brother", "Son of St. Ana's twin"]) {
        for (const extra of [{ role }, { keyRelationships: [role] }, { background: `${role}.` }]) assert.deepEqual(casts(extra), [[], []], role);
    }
    assert.deepEqual(casts({ background: 'The wife of Dr. Bren and Ana are twins.' }), [[], []]);
    const titles = ['Dr', 'Mr', 'Mrs', 'Ms', 'St', 'Sr', 'Jr', 'Lt', 'Capt', 'Col', 'Gen', 'Rev', 'Prof', 'Fr', 'Sgt', 'Mt', 'Maj', 'Cmdr', 'Adm', 'Hon', 'Gov', 'Sen', 'Pres', 'Cpl', 'Pvt', 'Det', 'Insp', 'Supt', 'Mme', 'Mlle', 'J', 'dr', 'DR', 'capt'];
    for (const title of titles) {
        for (const gap of [' ', '']) {
            linksNobody([`Wife of ${title}.${gap}Ana's twin`, `Married to ${title}.${gap}Ana's twin brother`], role => withZed({ role }));
            linksNobody([`The wife of ${title}.${gap}Bren and Ana are twins.`], background => withZed({ background }));
        }
    }
    // A name written with its title still reads as before in a sentence about it, and an ordinary last word still ends the sentence.
    links(['Dr. Bren sews. Zed and Ana are twins.', 'Zed lives by the arms. Zed and Ana are twins.'], background => withZed({ background }), [0, 2]);
});

test('REV-DROP9C3-A 1: no birthday is written onto the wife of "Dr. Ana\'s twin"', () => {
    const today = { era: '', year: 611, month: '05', day: 1 };
    const ana = person('Ana', { age: '30', birthDate: { era: '', year: 581, month: '02', day: 3 }, birthDatePrecision: 'full', birthDateSource: 'generated', birthDateYearSource: 'derived' });
    for (const role of ["Wife of Dr. Ana's twin", "Married to Mr. Ana's twin brother"]) {
        assert.deepEqual(twinBirthdays([ana, person('Zed', { role })], { today }), {}, role);
    }
    assert.deepEqual(Object.keys(twinBirthdays([ana, person('Zed', { role: "Ana's twin" })], { today })), ['npc_zed'], 'control: a real twin takes the date');
});

test('REV-DROP9C3-B 4: a hedge in the next segment is read when it names nobody held and no relation', () => {
    const tails = ['not really', 'presumed', 'Deceased.', 'by marriage', 'maybe', 'allegedly', 'or so she says', 'or so the rumour goes', 'in her dreams', 'supposedly', 'Not.', 'Really?'];
    for (const stop of ['; ', '. ', '... ', '...', '…']) {
        linksNobody(tails.map(tail => `Ana's twin${stop}${tail}`), role => withZed({ role }));
        linksNobody(tails.map(tail => `Zed and Ana are twins${stop}${tail}`), background => withZed({ background }));
        linksNobody(tails.map(tail => `twin${stop}${tail}`), tie);
        linksNobody([`twin sister${stop}Deceased.`], tie);
    }
    linksNobody(['twin, presumed', 'twin (by marriage)', 'twin sister, deceased'], tie);
    linksNobody(["Ana's twin, presumed", "Ana's twin, by marriage", "Ana's twin, deceased"], role => withZed({ role }));
    linksNobody(["Ana's twin.Presumed", "Ana's twin. . . not really"], role => withZed({ role }));
});

test('REV-DROP9C3-B 4: a plain next segment, or one with a held name or a relation noun, takes nothing back', () => {
    links(["Ana's twin. Runs the forge.", "Ana's twin. Works as a smith.", "Ana's twin. A former soldier who would like to rest.", "Ana's twin. Not Bren's friend.", "Ana's twin. Has no children.",
        "Ana's twin. Runs the forge. Never sleeps."], role => withZed({ role }), [0, 2]);
    links(['Zed and Ana are twins. They sing.', 'Zed and Ana are twins. Bren never saw it.'], background => withZed({ background }), [0, 2]);
});

// The accepted limit: NPC State may drop the words before a title and keep the twin sentence (6 of 90 places for each lead that ends in a pair sentence).
test('REV-DROP9C3-A 1: a long background that keeps its lead-in, or reaches the twin reader whole, links nobody; one that lost it is the accepted limit', () => {
    const filler = ['He sews cloth daily.', 'She walks the north road.', 'They keep a small garden.', 'The roof leaks in spring.', 'A grey cat sleeps nearby.', 'Bread is baked at dawn.',
        'The well is very deep.', 'Rain falls on the hills.', 'Candles burn low at night.', 'The market opens early.', 'Wool is dyed in vats.', 'Boats leave at noon.'];
    const lost = [];
    for (const lead of ['The wife of Dr. Bren and Ana are twins.', 'The wife of Dr. J. Bren and Ana are twins.', 'Zed married Lt. Bren and Ana are twins.', "Wife of Dr. Ana's twin."]) {
        let links = 0;
        for (let count = 1; count <= filler.length; count += 1) {
            for (let at = 0; at <= count; at += 1) {
                const words = filler.slice(0, count);
                words.splice(at, 0, lead);
                const background = words.join(' ');
                assert.deepEqual(namedTwins([person('Ana'), person('Bren'), { ...person('Zed'), background }]), [], `whole: ${lead} at ${at} of ${count}`);
                const stored = person('Zed', { background }).background;
                if (!withZed({ background }).length) continue;
                assert.doesNotMatch(stored, /wife of|married/iu, `kept lead: ${lead} at ${at} of ${count}`);
                links += 1;
            }
        }
        lost.push(links);
    }
    assert.deepEqual(lost, [6, 6, 6, 0]);
});

test('REV-DROP9C3-A 1, through a scan: the role, relationship entry and background with "Dr." link nobody', () => {
    for (const words of ["Wife of Dr. Ana's twin", 'The wife of Dr. Bren and Ana are twins.']) {
        const held = { npcs: [person('Ana'), person('Bren'), person('Zed')], candidates: [], turn: 0 };
        const row = { id: 'npc_zed', name: 'Zed', present: true, role: words, background: words, keyRelationships: [words] };
        const { state } = mergeScanResult(held, { npcs: [row] }, { turn: 1, maxNpcs: 20, archiveAfter: 50 });
        assert.match(state.npcs.find(npc => npc.name === 'Zed').background, /Dr\./, 'the scan stored the words');
        assert.deepEqual(namedTwins(state.npcs), [], words);
    }
});

test('a background stored cut after a title ("Dr.; ") is read whole by both twin readers and links nobody', () => {
    const stored = person('Zed', { background: 'The wife of Dr. Bren and Ana are twins.' }).background;
    assert.equal(stored, 'The wife of Dr.; Bren and Ana are twins.', 'NPC State cuts it as before');
    assert.deepEqual(casts({ background: stored }), [[], []]);
    for (const words of ["Wife of Dr.; Ana's twin", "Married to Mr.; Ana's twin brother", "Wife of J.; Ana's twin"]) {
        assert.deepEqual(twinSentences(words, ['Ana']), [], words);
        assert.deepEqual(ownTwinClauses(words, ['Ana']).filter(name => name === 'Ana'), [], words);
        for (const extra of [{ role: words }, { keyRelationships: [words] }, { background: words }]) assert.deepEqual(casts(extra), [[], []], words);
    }
});

test('a year\'s era ("591 C.Y.") and an ordinal ("1st.") end a sentence; the initials of "J.R. Ana" do not', () => {
    links(['Born 591 C.Y. Ana and Zed are twins.', "Born in 591 C.Y. Zed, Ana's twin sister.", 'Born 591 C.Y.; Ana and Zed are twins.', "Born on the 1st. Ana's twin Zed."], background => withZed({ background }), [0, 2]);
    linksNobody(["Wife of J.R. Ana's twin"], role => withZed({ role }));
    linksNobody(["The wife of J.R. Bren and Ana are twins."], background => withZed({ background }));
});

test('a lone "?" after a break takes the statement back, and "reportedly" is a doubt', () => {
    linksNobody(["Ana's twin. ?", "Ana's twin… ?", "Ana's twin; ?", "Ana's twin, reportedly", "Ana's twin. Reportedly."], role => withZed({ role }));
    linksNobody(['Ana and Zed are twins. ?', 'Reportedly Zed and Ana are twins.'], background => withZed({ background }));
});
