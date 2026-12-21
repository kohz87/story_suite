import test from 'node:test';
import assert from 'node:assert/strict';
import { readySuite, people, RITE } from './helpers/ready-suite.js';
import { redactSentOf } from '../../core/sent/sent.js';

// NPC State follows the Director's secrets notebook (Let people tell their secrets on): its not-yet-told lines come from director.notebook.lines,
// a made-up secret (nb_) only under the keep-back sentence, told made-up secrets are known to the player and in the dossier, and the event watch
// never lists one. The notebook is another part's: here a stand-in answers its two queries with fixed rows. Off, nothing changes at all.
const MADE = 'nb_0a1b2c3d';
const LETTER = 'She keeps a letter to her mother that she never sent.';
const BROTHER = 'He lost a brother at sea and never says his name.';
const KEEP = 'Lines marked (not yet told) are a person\'s real past: never contradict them or invent another. Keep them back in this reply.';
const REVEAL = `~ reveal Oren | opened: ${RITE} | quote: "The story goes on"`;

function notebook(calls) {
    const on = tools => tools.query('director.ready.now', { preview: true }) !== null;
    return ['notebook', {
        queries: {
            'director.notebook.lines': (state, args, tools) => {
                calls.push('lines');
                if (!on(tools)) return null;
                return {
                    asked: tools.query('director.ready.now', args)?.asked ?? null,
                    notTold: [{ person: 'npc_oren', label: 'paid', text: 'The steward paid him in silver.' }, { person: 'npc_temiwa', label: MADE, text: LETTER }],
                    known: [{ person: 'npc_oren', text: BROTHER }, { person: 'npc_nobody', text: 'Nobody is here.' }],
                };
            },
            'director.notebook.rows': (state, args, tools) => {
                calls.push('rows');
                if (!on(tools)) return null;
                return [
                    { key: 'nb_ffff0000', person: 'npc_oren', name: 'Oren', target: 'npc_oren', kind: 'made', state: 'told', text: BROTHER, clues: [] },
                    { key: MADE, person: 'npc_temiwa', name: 'Sister Temiwa', target: 'npc_temiwa', kind: 'made', state: 'live', text: LETTER, clues: [] },
                    { key: 'paid', person: 'npc_oren', name: 'Oren', target: 'npc_oren', kind: 'pack', state: 'told', text: 'The steward paid him in silver.', clues: [] },
                ];
            },
        },
    }];
}
const watch = (s, after) => s.adapter.eventWatch(Object.values(s.delta.records), after ? { after: true } : undefined).map(item => item.note);
const castOpened = (s, name) => (s.host.sdk.query('npc.cast', {}) ?? []).find(row => row.name === name)?.opened.map(note => [note.id, note.title, note.text, note.body ?? '']);

test('off: with the notebook there every prompt, the state and the watch are byte for byte what they are without it, and its lines are never asked', async () => {
    const run = async withBook => {
        const calls = [];
        const s = await readySuite({ on: false, parts: withBook ? [notebook(calls)] : [] });
        await s.say(['~ npc Oren | trust: +1']);
        await s.swipe([REVEAL.replace('The story goes on', 'Another way')]);
        await s.say([]);
        await s.cont(' On.');
        const cast = s.host.sdk.query('npc.cast', {});
        // (each run draws its own record ids and world seed)
        const state = JSON.stringify(s.host.head()).replace(/\b(rc|sw|rd)_[a-z0-9]+/g, 'id').replace(/"worldSeed":"\w+"/, '');
        return { prompts: JSON.stringify(s.host.st.promptLog.map(entry => [entry.key, entry.value])), state, watch: JSON.stringify([watch(s), watch(s, true)]), cast: JSON.stringify(cast), lines: calls.filter(name => name === 'lines').length };
    };
    const [was, now] = [await run(false), await run(true)];
    assert.equal(now.lines, 0, 'nothing asks the notebook for its lines while the switch is off');
    // (compared one by one with no diff printed: the state holds the secrets' text)
    for (const key of ['prompts', 'state', 'watch', 'cast']) assert.ok(now[key] === was[key], `${key} differ`);
    assert.match(was.prompts, /may come out/);
});

test('on, with a request: the notebook\'s lines under the keep-back sentence, a made-up one among them; a told made-up secret is known; all hidden in What\'s sent', async () => {
    const s = await readySuite({ parts: [notebook([])] });
    await s.say([]);
    const tail = s.tail();
    assert.ok(tail.includes(`${KEEP}\nOren (not yet told, paid): The steward paid him in silver.`), tail);
    assert.ok(tail.includes(`Sister Temiwa (not yet told, ${MADE}): ${LETTER}`));
    assert.doesNotMatch(tail, /not yet told, veil/, 'the pack\'s own next secret gives way to the notebook\'s list');
    assert.ok(tail.includes(`Oren, known to the player now; may come out: ${BROTHER}`));
    assert.doesNotMatch(tail, /Nobody is here/, 'someone not here is not told');
    assert.doesNotMatch(tail, /may come out, |story truly earns it/);
    const redact = redactSentOf(s.host.registry);
    const shown = redact('npc-state-delta', redact('story-director', tail));
    assert.doesNotMatch(shown, /letter to her mother|steward paid/);
    assert.ok(shown.includes('Sister Temiwa: 1 hidden note'));
});

test('on: only people here get a line; someone here with no meters yet by their dossier\'s mark, someone away not at all', async () => {
    const away = await readySuite({ records: people({ temiwa: { present: false } }), parts: [notebook([])] });
    await away.say([]);
    assert.doesNotMatch(away.tail(), /letter to her mother|Sister Temiwa \(not yet told/);
    assert.match(away.tail(), /Oren \(not yet told, paid\)/);
    const unmetered = await readySuite({ trust: { Oren: 12 }, parts: [notebook([])] });
    await unmetered.say([]);
    assert.equal(unmetered.host.sdk.query('npc.meters', { name: 'Sister Temiwa' }), null, 'she has no meters');
    assert.ok(unmetered.tail().includes(`Sister Temiwa (not yet told, ${MADE}): ${LETTER}`));
});

test('on: someone with no meters is here by the scene\'s list first, by their dossier\'s mark only with no list; the dead never', async () => {
    const line = `Sister Temiwa (not yet told, ${MADE}): ${LETTER}`;
    const tailOf = async (temiwa, lines) => { const s = await readySuite({ trust: { Oren: 12 }, records: people({ temiwa }), parts: [notebook([])] }); await s.say(lines); await s.say([]); return s.tail(); };
    assert.ok(!(await tailOf({}, ['+ present Oren'])).includes(line), 'a stale mark: the scene lists Oren alone');
    assert.ok((await tailOf({ present: false }, ['+ present Oren', '+ present Sister Temiwa'])).includes(line), 'in the scene\'s list, her mark not set');
    assert.ok(!(await tailOf({ present: false }, [])).includes(line), 'no list: her mark decides');
    const dead = { lifeState: 'deceased', lifeStateCertainty: 'explicit' };
    assert.ok(!(await tailOf(dead, [])).includes(line), 'dead, marked here');
    assert.ok(!(await tailOf({ ...dead, present: false }, ['+ present Sister Temiwa'])).includes(line), 'dead, in the scene\'s list');
});

test('on, with no request: today\'s sentence with the pack lines only; a made-up secret is never offered for a ~ reveal', async () => {
    const s = await readySuite({ trust: { Oren: 12 }, parts: [notebook([])] });
    await s.say([REVEAL]);
    await s.say([]);
    assert.equal(s.now().why, 'wait');
    const tail = s.tail();
    assert.match(tail, /Keep it back unless the story truly earns it/);
    assert.match(tail, /Oren \(not yet told, paid\)/);
    assert.doesNotMatch(tail, /nb_|letter to her mother/);
});

test('the dossier lists a told made-up secret as an opened note with its text; a live one and the pack rows add nothing', async () => {
    const s = await readySuite({ parts: [notebook([])] });
    await s.say([]);
    assert.deepEqual(castOpened(s, 'Oren').filter(row => row[0].startsWith('nb_')), [['nb_ffff0000', 'A hidden note', 'Opened · with the story', BROTHER]]);
    assert.deepEqual(castOpened(s, 'Sister Temiwa'), []);
    const off = await readySuite({ on: false, parts: [notebook([])] });
    await off.say([]);
    assert.deepEqual(castOpened(off, 'Oren'), [], 'off: nothing');
});

test('a request for a made-up secret: the event watch lists nothing, before the reply or after it', async () => {
    const s = await readySuite({ asks: [{ person: 'npc_temiwa', note: MADE }], parts: [notebook([])] });
    assert.deepEqual(watch(s), []);
    await s.say([]);
    assert.deepEqual(s.host.sdk.query('director.ready.asked', {}), { person: 'npc_temiwa', note: MADE });
    assert.deepEqual(watch(s, true), []);
});
