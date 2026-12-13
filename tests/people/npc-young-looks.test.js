// A child's or a teen's words for how old someone looks are kept as a number under 18 (rule mark youngLooks; a model's answer as it arrives), so a save never
// loses them or stores an adult's. A reply without the mark, and rows a chat kept before, read as they did. Made-up names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runEditorHostScenario } from './editor-host.mjs';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';
import { normalizeNpcRecord, normalizeScanNpc, parseScanJson } from '../../modules/people/core/core.js';
import { youngAge } from '../../modules/people/core/core-identity-parts/age-young.js';
import { portraitAgeStanding } from '../../modules/people/portrait/mix/age-standing.js';

const ys = extra => ({ id: 'npc_ys', name: 'Ys', aliases: [], present: true, age: '611', overallAppearance: 'Elf woman, silver hair', memories: [], memoryStamps: {}, relationship: { trust: 0, affection: 0, desire: 0, tension: 0 }, fieldChangeMessages: {}, ...extra });
const make = extra => suite({ lines: true, records: { ...dossiers(), npc_ys: ys(extra) } });
const her = s => s.host.head().domains.people.npcs.npc_ys;
const same = s => { const live = JSON.stringify(s.host.head().domains.people); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live'); };
const WORDS = { 'early teens': '~13', teens: '~15', teenage: '~15', 'a teenager': '~15', childlike: '~8', child: '~8', 'little girl': '~8', girl: '~15', 'young girl': '~15', 'young boy': '~15', 'girl of twelve': '~12', '9-year-old girl': '~9', tween: '~11', toddler: '~3', girlish: '~15',
    'barely pubescent': '~15', 'twelve-ish': '~12', 'twelve or thirteen': '~12', '12 or 13': '~12', 'no older than 12': '~12', '10-12 in human years': '~10', 'like a 12-year-old': '~12', '16-19': '~16', 'not yet 18': '~17', '25, looks 14': '~14', 少女: '~15', подросток: '~15', 'маленький ребёнок': '~8', 어린아이: '~8' };

test('the words and their numbers; a grown person\'s words are left to the usual reading', () => {
    for (const [words, want] of Object.entries(WORDS)) assert.equal(youngAge(words), want, words);
    for (const words of ['young woman', 'young man', 'young adult', 'mid 20s', '~24', 'a girl of 24', 'twenty-year-old girl', 'no longer a child', 'childless', 'twenty-two', 'two hundred', '24 years, 3 months', '1,200', 'in her 3rd century', 'mid-to-late 20s', 'ageless', 'female', '', null]) assert.equal(youngAge(words), '', String(words));
});

test('a looks: line keeps the number live, after a rebuild and after a save and reload', async () => {
    for (const [words, want] of Object.entries(WORDS).filter(([words]) => !/,/.test(words))) {
        const s = await make();
        await s.say([`~ npc Ys | looks: ${words}`]);
        assert.equal(her(s).apparentAge, want, words);
        same(s);
        const reloaded = normalizeNpcRecord(her(s));
        assert.equal(reloaded.apparentAge, want, words);
        assert.equal(portraitAgeStanding(reloaded), 'minor', words);
    }
    const s = await make();
    await s.say(['~ npc Ys | looks: young woman']);
    assert.ok(Number(her(s).apparentAge.slice(1)) >= 18);
});

test('a child\'s word in gender: gives the number when no apparent age is there or said', async () => {
    const s = await make();
    await s.say(['~ npc Ys | gender: female child']);
    assert.deepEqual([her(s).gender, her(s).apparentAge], ['female', '~8']);
    same(s);
    const held = await make({ apparentAge: '~30' });
    await held.say(['~ npc Ys | gender: girl']);
    assert.equal(her(held).apparentAge, '~30');
    const said = await make();
    await said.say(['~ npc Ys | gender: girl | looks: ~12']);
    assert.equal(her(said).apparentAge, '~12');
    const stated = await make({ gender: 'female' });
    await stated.say(['~ npc Ys | gender: girl']);
    assert.equal(her(stated).apparentAge, undefined, 'a refused gender changes nothing');
});

test('an old reply without the mark rebuilds to the words it had', async () => {
    for (const [line, want] of [['looks: early teens', 'early teens'], ['looks: little girl', 'little girl'], ['gender: female child', undefined]]) {
        const s = await make();
        const restore = unmarked(s.host, 'youngLooks');
        await s.say([`~ npc Ys | ${line}`]);
        restore();
        assert.equal(her(s).apparentAge, want, line);
        same(s);
    }
});

test('a model\'s answer takes the number as it arrives; rows a chat kept before are read as they were', () => {
    const row = extra => ({ name: 'Ys', age: '611', ...extra });
    const arrived = parseScanJson(JSON.stringify({ npcs: [row({ apparent_age: 'early teens' }), row({ apparentAge: 'young girl' }), row({ gender: 'female child' }), row({ gender: 'girl', apparentAge: '~30' }), row({ apparentAge: 'young woman' })] }));
    assert.deepEqual(arrived.npcs.map(npc => npc.apparentAge), ['~13', '~15', '~8', '~30', 'young woman']);
    assert.deepEqual(arrived.npcs.slice(0, 3).map(npc => normalizeNpcRecord(normalizeScanNpc(npc)).apparentAge), ['~13', '~15', '~8']);
    for (const [extra, want] of [[{ age: 'teenager' }, '~15'], [{ sex: 'girl' }, '~15'], [{ age: '12' }, undefined]]) assert.equal(parseScanJson(JSON.stringify({ npcs: [row(extra)] })).npcs[0].apparentAge, want, JSON.stringify(extra));
    assert.equal(normalizeScanNpc(row({ apparentAge: 'early teens' })).apparentAge, '', 'a kept row is not read anew');
    assert.ok(Number(normalizeScanNpc(row({ apparentAge: 'young girl' })).apparentAge.slice(1)) >= 18);
});

test('the dossier editor keeps the number too', () => runEditorHostScenario('young-looks', async () => {
    const runtime = globalThis.NPCStateDelta;
    mockState.quietResponder = async () => JSON.stringify({ npcs: [{ name: 'Yunyun', present: true, role: 'adventurer', identityKind: 'proper_name', dossierSignal: 'high', dossierReason: 'named companion', directInteraction: true, relationshipImpact: 'none', relationshipDelta: { trust: 0, affection: 0, desire: 0, tension: 0 } }] });
    mockState.context.chat.push({ is_user: true, is_system: false, name: 'Kazuma', mes: 'Who is at the gate?' });
    mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'Yunyun waits at the gate.', swipe_id: 0, swipes: ['Yunyun waits at the gate.'] });
    await Promise.all((mockState.listeners.get('message_received') || []).map(fn => fn(mockState.context.chat.length - 1)));
    await sleep(200);
    const yunyun = () => runtime.getDossierState().npcs.find(npc => npc.name === 'Yunyun');
    for (const [words, want] of [['early teens', '~13'], ['little girl', '~8'], ['~24', '~24']]) {
        await editNpc(yunyun().id, { apparent_age: words });
        if (yunyun().apparentAge !== want) throw new Error(words + ' was kept as ' + yunyun().apparentAge);
    }
}));
