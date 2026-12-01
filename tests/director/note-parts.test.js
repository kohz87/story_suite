// Tests for src/note.js: noteParts, noteTokens, trimming, quest checks, while away, weekdays and caching.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { awayArrival, awayCue, awayDeadline, awayRecord, changeInstruction, DIRECTOR_OUTPUT_TOKENS, NOTE_PART_WORDS, npcPlansOnly, pacing, pacingNoChanges, STATIC_LABELS, buildNote, notePart, noteParts, noteTokens, staticNote, tailNote } from '../../modules/world/note.js';
import { estimateTokens } from '../../modules/atlas/relevance.js';
import { at, brant, calendar, council, fires, geva, graves, joined, lines, record, selection, stranger } from './note.helpers.js';

const AWAY_ARRIVAL = awayArrival();
const AWAY_CUE = awayCue();
const AWAY_DEADLINE = awayDeadline();
const AWAY_RECORD = awayRecord();
const CHANGE_INSTRUCTION = changeInstruction();
const NPC_PLANS_ONLY = npcPlansOnly();
const PACING = pacing();
const PACING_NO_CHANGES = pacingNoChanges();

test('noteParts: the note in labelled sections that join back into buildNote exactly', () => {
    const ambush = record({ key: 'Ambush at the weir', kind: 'beat', fields: { on: 'Goldwane 16', encounter: '3 bandit' } });
    const bounty = record({ key: 'Kettle Jack', kind: 'quest', fields: { goal: 'bring him in', difficulty: 'hard' } });
    const sel = { ...selection({ due: [ambush], arriving: [brant], relevant: [geva, fires, stranger, bounty, graves, council], secrets: [record({ key: 'The heir', kind: 'secret' })] }), arc: { key: 'Wolf winter', fields: { desc: 'the packs come down' } } };
    const options = { calendar, corrections: ['Brant cannot be in two places.'], npcPlansOnly: true };
    const parts = noteParts(sel, options);
    assert.deepEqual(parts.map(entry => entry.label), ['Header', 'Due now', 'Arriving', 'Off-screen', 'World', 'Hooks', 'Quests', 'Clocks', 'Beats',
        'Do not reveal', 'Corrections', 'Pacing', 'Encounter cue', 'Change instruction', 'NPC plans only']);
    assert.equal(joined(parts), buildNote(sel, options));
    assert.equal(parts.find(entry => entry.label === 'Encounter cue').join, ' ', 'the cue rides on the Pacing line');

    // Nothing tracked: the instruction alone; with capture writing the changes, nothing.
    assert.deepEqual(noteParts(selection(), { calendar }).map(entry => entry.label), ['Change instruction']);
    assert.deepEqual(noteParts(selection(), { calendar, instruction: '', npcPlansOnly: true }), []);
    // The budget still cuts the least relevant records.
    const small = noteParts(selection({ relevant: [geva, fires, stranger] }), { calendar, budgetTokens: 150 });
    assert.equal(joined(small), buildNote(selection({ relevant: [geva, fires, stranger] }), { calendar, budgetTokens: 150 }));
});

test('noteTokens: input per part at about 4 characters a token, output only for the change lines asked for', () => {
    assert.equal(DIRECTOR_OUTPUT_TOKENS, 60);
    const parts = noteParts(selection({ relevant: [geva] }), { calendar, npcPlansOnly: true });
    const report = noteTokens(parts);
    assert.deepEqual(report.parts.map(entry => entry.label), ['Header', 'Off-screen', 'Pacing', 'Change instruction', 'NPC plans only']);
    assert.deepEqual(report.parts.find(entry => entry.label === 'Change instruction'), { label: 'Change instruction', input: estimateTokens(CHANGE_INSTRUCTION), output: 60 });
    assert.equal(report.input, report.parts.reduce((sum, entry) => sum + entry.input, 0));
    assert.equal(report.output, 60);
    assert.ok(Math.abs(report.input - estimateTokens(buildNote(selection({ relevant: [geva] }), { calendar, npcPlansOnly: true }))) <= report.parts.length);

    const captured = noteTokens(noteParts(selection({ relevant: [geva] }), { calendar, instruction: '' }));
    assert.equal(captured.output, 0, 'capture writes the changes in a quiet call of its own');
    assert.ok(captured.input > 0);
    assert.equal(noteTokens(parts, { outputTokens: 90 }).output, 90);
    for (const nothing of [[], null, undefined, 'x', [null, { label: 'Header', text: '' }]]) assert.deepEqual(noteTokens(nothing), { input: 0, output: 0, parts: [] });
});

// v0.8.4: long parts are trimmed in the note only.

const LONG_GOAL = 'collect the bond from the widow at the mill before the river guild hears of it and sends its own collectors to the door';
const LONG_NOW = 'waits in the back room of the Gilded Eel with two hired knives and a ledger of every debt owed';

test('notePart: short parts unchanged, long ones cut at a word boundary with an ellipsis', () => {
    assert.equal(notePart('  files the warrant ', 'then'), 'files the warrant');
    assert.equal(notePart('', 'now'), '');
    assert.equal(notePart(null, 'goal'), '');
    assert.deepEqual([NOTE_PART_WORDS.now, NOTE_PART_WORDS.then, NOTE_PART_WORDS.goal, NOTE_PART_WORDS.desc], [12, 12, 16, 16]);
    // Exactly at the limit is kept whole.
    const twelve = 'one two three four five six seven eight nine ten eleven twelve';
    assert.equal(notePart(twelve, 'now'), twelve);
    assert.equal(notePart(`${twelve} thirteen`, 'now'), `${twelve}…`);
    assert.equal(notePart(LONG_NOW, 'now'), 'waits in the back room of the Gilded Eel with two hired…');
    assert.equal(notePart(LONG_GOAL, 'goal'), 'collect the bond from the widow at the mill before the river guild hears of it…');
    // A field the table does not name gets 16 words.
    assert.equal(notePart(LONG_GOAL, 'mood').split(' ').length, 16);
    // Trailing punctuation goes before the ellipsis.
    assert.equal(notePart('a, b, c, d, e, f, g, h, i, j, k, l, m', 'now'), 'a, b, c, d, e, f, g, h, i, j, k, l…');
    // A cut never leaves a bracket open when words are left before it.
    assert.equal(notePart('meets the envoy at the old bridge near the (Lord Warden of the Eastern March) tomorrow', 'now'), 'meets the envoy at the old bridge near the…');
});

test('long parts are trimmed in the note and its token count, never in the record', () => {
    const collector = record({ key: 'Bond collector', fields: { now: LONG_NOW, then: 'calls on the widow', on: 'Goldwane 17' } });
    const bond = record({ key: 'The bond', kind: 'quest', fields: { goal: LONG_GOAL, giver: 'Warden Hale', reward: '40 crowns', type: 'contract' } });
    const longHook = record({ key: 'River stranger', kind: 'hook', fields: { desc: LONG_GOAL } });
    const due = record({ key: 'Widow\'s mill', kind: 'clock', fields: { desc: LONG_GOAL, due: 'Goldwane 16' } });
    const parts = noteParts(selection({ due: [due], relevant: [collector, bond, longHook] }), { calendar });
    const note = parts.map(entry => entry.text).join('\n');
    const trimmedGoal = 'collect the bond from the widow at the mill before the river guild hears of it…';
    assert.ok(lines(note).includes('Off-screen: Bond collector — waits in the back room of the Gilded Eel with two hired… → calls on the widow (Goldwane 17)'));
    assert.ok(lines(note).includes(`Quests: The bond (contract) — ${trimmedGoal} · for Warden Hale · 40 crowns`));
    assert.ok(lines(note).includes(`Hooks: River stranger — ${trimmedGoal}`));
    assert.ok(lines(note).includes(`Due now: Widow's mill — ${trimmedGoal} (Goldwane 16)`));
    assert.ok(!note.includes('ledger of every debt'));
    assert.ok(!note.includes('its own collectors'));
    // The token count is the trimmed note's.
    assert.equal(noteTokens(parts).input, parts.reduce((sum, entry) => sum + estimateTokens(entry.text), 0));
    assert.equal(buildNote(selection({ due: [due], relevant: [collector, bond, longHook] }), { calendar }), note);
    // The records are untouched.
    assert.equal(collector.fields.now, LONG_NOW);
    assert.equal(bond.fields.goal, LONG_GOAL);
    // Short parts are written as before.
    assert.ok(lines(buildNote(selection({ relevant: [geva] }), { calendar })).includes('Off-screen: Geva — Bailiff Court → files the warrant (Goldwane 17)'));
});

test('quest notes use the story goal and reward even if old contract data remains', () => {
    const job = record({ key: 'Wolf bounty', kind: 'quest', fields: { goal: 'protect the road', reward: '999 gold' },
        contract: { requirement: { action: 'defeat', qty: 3, entity: 'wolf' }, rewardText: '1 silver per wolf' } });
    const note = buildNote(selection({ relevant: [job] }), { calendar: null });
    assert.match(note, /Wolf bounty — protect the road/);
    assert.match(note, /999 gold/);
    assert.doesNotMatch(note, /verified target|1 silver per wolf/);
});

test('quest check: an open quest whose step or now reads as over asks the story to close it (0.9.5)', () => {
    const quest = (key, fields) => ({ key, id: key.toLowerCase(), kind: 'quest', status: 'active', fields: { desc: '', goal: '', step: '', now: '', ...fields } });
    const sel = rel => ({ now: null, place: '', arc: null, due: [], arriving: [], relevant: rel.map(record => ({ record, reason: 'active', priority: 6 })), dormant: [], secrets: [], resolvedRecently: [] });
    const done = quest('Sheep-killer', { goal: 'kill the wolf', step: 'wolf slain, reward collected' });
    const lines = buildNote(sel([done]), { calendar: null }).split('\n');
    assert.ok(lines.includes('Quest check: the story may have finished Sheep-killer. If it has, close it with - Key — outcome; if not, leave it.'));
    for (const fields of [{ goal: 'complete the ritual', step: 'gathering herbs' }, { step: 'done with the first part, now the den' }, { desc: 'finished business with the guild' }]) {
        assert.ok(!buildNote(sel([quest('Ritual', fields)]), { calendar: null }).includes('Quest check'), JSON.stringify(fields));
    }
    assert.ok(!buildNote(sel([done]), { calendar: null, instruction: '' }).includes('Quest check'), 'not when capture writes the changes');
});

test('quest check: a quest the latest exchange gives up asks the story to close it as abandoned (0.9.6)', () => {
    const quest = { key: 'Herb run', id: 'herb run', kind: 'quest', status: 'active', fields: { goal: 'moonleaf', step: 'two found' } };
    const sel = { now: null, place: '', arc: null, due: [], arriving: [], relevant: [{ record: quest, reason: 'active', priority: 6 }], dormant: [], secrets: [], resolvedRecently: [] };
    const lines = buildNote(sel, { calendar: null, givenUp: ['Herb run'] }).split('\n');
    assert.ok(lines.includes('Quest check: {{user}} may be giving up Herb run. If they do, close it with - Key — abandoned; if not, leave it.'));
    assert.ok(!buildNote(sel, { calendar: null, givenUp: ['Herb run'], instruction: '' }).includes('Quest check'));
});

test('a quest deadline goes out at the clock time the calendar sets, never "sunset" (0.9.12)', async () => {
    const { makeCalendar } = await import('../../modules/time/calendar.js');
    const real = makeCalendar({ preset: 'custom', months: ['Dawnwane', 'Goldwane', 'Haywane'].map(name => ({ name, days: 30 })) });
    const now = real.parse('Goldwane 16, 09:00 am').abs;
    const quest = (key, due) => record({ key, kind: 'quest', fields: { goal: 'drive off the wolves', due } });
    const note = buildNote(selection({ now, relevant: [quest('Wolves', 'Goldwane 30 sunset'), quest('Bond', 'Goldwane 30'), quest('Ferry', 'Goldwane 18, 06:15 am'), quest('Vague', 'before the frost')] }), { calendar: real });
    assert.ok(lines(note).includes('Quests: Wolves — drive off the wolves · by Goldwane 30, 07:00 pm · Bond — drive off the wolves · by Goldwane 30, 11:59 pm · Ferry — drive off the wolves · by Goldwane 18, 06:15 am · Vague — drive off the wolves · by before the frost'));
    const due = buildNote(selection({ now, due: [quest('Wolves', 'Goldwane 16 dawn')] }), { calendar: real });
    assert.ok(lines(due).includes('Due now: Wolves — deadline Goldwane 16, 06:00 am reached (drive off the wolves)'));
});

test('quest check: an offer the reader takes on or turns down asks the story to record it (0.9.15)', () => {
    const offer = record({ key: 'Wolf Hunt', kind: 'hook', fields: { giver: 'Danique', reward: '4 silver' } });
    const note = buildNote(selection({ relevant: [offer] }), { calendar, taking: ['Wolf Hunt'], declining: ['Rat Culling'] });
    const check = lines(note).find(line => line.startsWith('Quest check:'));
    assert.match(check, /\{\{user\}\} may be taking on Wolf Hunt\. If they do, write \+ quest Key with its parts \(no - line for the hook\); if not, leave it an offer\./);
    assert.match(check, /\{\{user\}\} may be turning down Rat Culling\. If they do, close it with - Key — declined; if not, leave it\./);
    // Even with nothing else to say, and never where capture writes the lines.
    assert.match(buildNote(selection(), { calendar, taking: ['Wolf Hunt'] }), /may be taking on Wolf Hunt/);
    assert.doesNotMatch(buildNote(selection({ relevant: [offer] }), { calendar, taking: ['Wolf Hunt'], instruction: '' }), /Quest check/);
});

test('a quest given up with the Abandon flag is told behind the scenes (0.9.15)', () => {
    const note = buildNote(selection(), { calendar, abandoning: ['Wolf Hunt'] });
    assert.ok(lines(note).includes('Abandoned: {{user}} gives up Wolf Hunt. Show it in this reply, and close each with - Key — abandoned.'));
    // With capture writing the lines, the story is only told to show it.
    assert.match(buildNote(selection(), { calendar, abandoning: ['Wolf Hunt'], instruction: '' }), /Abandoned: \{\{user\}\} gives up Wolf Hunt\. Show it in this reply\./);
});

test('an offer taken on or turned down with the buttons is told the same way (0.9.33)', () => {
    const note = buildNote(selection(), { calendar, takingOn: ['Wicker Bed Hogs'], turningDown: ['Lime Kiln Bats'] });
    assert.ok(lines(note).includes("Taken on: {{user}} takes on Wicker Bed Hogs. Show it in this reply as part of the scene, in the story's own voice, and write ~ Key — accepted for each."));
    assert.ok(lines(note).includes('Turned down: {{user}} turns down Lime Kiln Bats. Show it in this reply, and close each with - Key — declined.'));
    assert.match(buildNote(selection(), { calendar, takingOn: ['Wicker Bed Hogs'], instruction: '' }), /Taken on: \{\{user\}\} takes on Wicker Bed Hogs\. Show it in this reply as part of the scene, in the story's own voice\./);
});

// (0.9.19) While away: what came due while the story skipped ahead.

test('while away: a jump of 12 hours or more tells what came due in the gap once, before Due now', () => {
    const from = at('Goldwane 12, 08:00 pm');
    const now = at('Goldwane 15, 07:00 am');
    const oar = record({ key: 'Stray Oar', kind: 'event', fields: { then: 'sacked by the guild', on: 'Goldwane 13' } });
    const collector = record({ key: 'Bond collector', fields: { leg: "Shorn → Hollin's Reach 40 B, ride 60/day → 1", arrive: 'Goldwane 14' } });
    const ambush = record({ key: 'Ambush at the weir', kind: 'beat', fields: { on: 'Goldwane 14, 09:00 am', encounter: '3 bandit' } });
    // Already due before the jump: it was waiting, so it stays on Due now.
    const waiting = record({ key: "Saartje's sale", fields: { on: 'Goldwane 12' } });
    const sel = selection({ now, due: [oar, ambush, waiting], arriving: [collector], relevant: [geva] });
    const parts = noteParts(sel, { calendar, previousTime: from });
    assert.deepEqual(parts.map(entry => entry.label).slice(0, 3), ['Header', 'While away', 'Due now']);
    assert.equal(parts[1].text, "While away (Goldwane 12, 08:00 pm → Goldwane 15, 07:00 am): Stray Oar — sacked by the guild (Goldwane 13) · Ambush at the weir (Goldwane 14, 09:00 am) (fought off-screen: 3 bandit) · Bond collector reached Hollin's Reach (Goldwane 14). "
        + `${AWAY_CUE} ${AWAY_RECORD} ${AWAY_ARRIVAL}`);
    assert.equal(parts[2].text, "Due now: Saartje's sale (Goldwane 12)");
    assert.ok(!parts.some(entry => entry.label === 'Arriving'), 'an arrival in the gap is not repeated');
    assert.ok(!parts.some(entry => entry.label === 'Encounter cue'), 'a fight in the gap was fought off-screen');
    assert.ok(parts.some(entry => entry.label === 'Pacing'));
    assert.equal(joined(parts), buildNote(sel, { calendar, previousTime: from }));
    // The recap is about the narration: it stays when capture writes the change lines, without asking for them.
    const captured = noteParts(sel, { calendar, previousTime: from, instruction: '' }).find(entry => entry.label === 'While away');
    assert.ok(captured.text.endsWith(`(Goldwane 14). ${AWAY_CUE}`));
    // It is counted like any other part, and kept by the budget like Due now.
    assert.ok(noteTokens(parts).parts.some(entry => entry.label === 'While away' && entry.input > 0));
    assert.ok(noteParts(sel, { calendar, previousTime: from, budgetTokens: 10 }).some(entry => entry.label === 'While away'));
    assert.ok(estimateTokens(`${AWAY_CUE} ${AWAY_RECORD}`) <= 35);
});

test('while away: a small gap, no earlier time or no calendar changes nothing', () => {
    const oar = record({ key: 'Stray Oar', kind: 'event', fields: { then: 'sacked', on: 'Goldwane 16, 08:00 am' } });
    const sel = selection({ now: at('Goldwane 16, 09:00 am'), due: [oar] });
    const plain = buildNote(sel, { calendar });
    for (const previousTime of [at('Goldwane 15, 10:00 pm'), null, at('Goldwane 17, 09:00 am')]) {
        assert.equal(buildNote(sel, { calendar, previousTime }), plain, String(previousTime));
    }
    assert.equal(buildNote(sel, { calendar: null, previousTime: at('Goldwane 10') }), buildNote(sel, { calendar: null }));
    // Exactly 12 hours is a jump.
    assert.match(buildNote(sel, { calendar, previousTime: at('Goldwane 15, 09:00 pm') }), /^While away \(Goldwane 15, 09:00 pm → Goldwane 16, 09:00 am\): Stray Oar — sacked/m);
});

test('while away: secrets never appear, only on Do not reveal', () => {
    const from = at('Goldwane 12, 08:00 pm');
    const plot = record({ key: 'The heir', kind: 'secret', fields: { desc: 'Ren is the heir', on: 'Goldwane 13' } });
    const oar = record({ key: 'Stray Oar', kind: 'event', fields: { then: 'sacked', on: 'Goldwane 13' } });
    // Even a secret slipped into the due list by mistake stays out of the recap.
    const note = buildNote(selection({ now: at('Goldwane 15, 07:00 am'), due: [oar, plot], secrets: [plot] }), { calendar, previousTime: from });
    const away = lines(note).find(line => line.startsWith('While away'));
    assert.ok(away && !away.includes('The heir') && !away.includes('Ren is the heir'));
    assert.ok(lines(note).includes('Do not reveal: The heir'));
});

test('while away: a quest deadline in the gap passed; one later today is still only reached', () => {
    const from = at('Goldwane 12, 08:00 pm');
    const now = at('Goldwane 15, 07:00 am');
    const bounty = record({ key: 'Bounty on Kettle Jack', kind: 'quest', fields: { goal: 'bring him in alive', due: 'Goldwane 14' } });
    const ferry = record({ key: 'Ferry', kind: 'quest', fields: { goal: 'catch the ferry', due: 'Goldwane 15' } });
    const note = buildNote(selection({ now, due: [bounty, ferry] }), { calendar, previousTime: from });
    const away = lines(note).find(line => line.startsWith('While away'));
    assert.match(away, /: Bounty on Kettle Jack — deadline Goldwane 14 passed \(bring him in alive\)\./);
    assert.ok(away.endsWith(`${AWAY_RECORD} ${AWAY_DEADLINE}`));
    assert.ok(lines(note).includes('Due now: Ferry — deadline Goldwane 15 reached (catch the ferry)'));
    assert.ok(!buildNote(selection({ now, due: [bounty] }), { calendar, previousTime: from, instruction: '' }).includes(AWAY_DEADLINE));
});

test('a beat that slipped in the latest reply is told once, as off-screen or not at all (0.9.19)', () => {
    const slipped = [{ key: 'Guards sack the Stray Oar', on: 'Goldwane 13', giver: '' }];
    // Even with nothing else tracked, and where capture writes the lines too.
    const note = buildNote(selection(), { calendar, slipped });
    assert.ok(lines(note).includes('Slipped: Guards sack the Stray Oar (Goldwane 13) — it happened off-screen or not at all; mention it only where it fits.'));
    assert.match(buildNote(selection(), { calendar, slipped, instruction: '' }), /^Slipped: Guards sack/m);
    const two = buildNote(selection({ relevant: [geva] }), { calendar, slipped: [...slipped, { key: 'Toll riders', on: '', giver: '' }, slipped[0]] });
    assert.ok(lines(two).includes('Slipped: Guards sack the Stray Oar (Goldwane 13), Toll riders — they happened off-screen or not at all; mention them only where they fit.'));
    assert.doesNotMatch(buildNote(selection(), { calendar }), /Slipped/);
    assert.deepEqual(buildNote(selection(), { calendar, slipped: [] }), CHANGE_INSTRUCTION, 'nothing to say: the instruction alone');
});

test('an offer that lapsed in the latest reply gets one line, its giver by name (0.9.19)', () => {
    const note = buildNote(selection(), { calendar, lapsed: [{ key: 'Rat Culling', on: '', giver: 'Danique, the rat-catcher\'s widow' }] });
    assert.ok(lines(note).includes('Lapsed: Rat Culling (Danique\'s offer) went to someone else; Danique may mention it.'));
    assert.ok(lines(buildNote(selection(), { calendar, lapsed: [{ key: 'Ferry', on: '', giver: '' }] })).includes('Lapsed: Ferry went to someone else; it may come up in passing.'));
    const two = buildNote(selection(), { calendar, instruction: '', lapsed: [{ key: 'Rat Culling', giver: 'Danique' }, { key: 'Ferry', giver: '' }] });
    assert.ok(lines(two).includes('Lapsed: Rat Culling (Danique\'s offer), Ferry went to someone else; whoever offered them may mention it.'));
    // Labelled parts, after Abandoned and before the instruction.
    const labels = noteParts(selection(), { calendar, abandoning: ['Wolf Hunt'], slipped: [{ key: 'Riders', on: 'Goldwane 13' }], lapsed: [{ key: 'Ferry' }] }).map(entry => entry.label);
    assert.deepEqual(labels, ['Header', 'Abandoned', 'Slipped', 'Lapsed', 'Change instruction']);
});

test('weekdays in the note (0.9.21): today\'s leads the header; a world without a week is told to give dates', async () => {
    const { makeCalendar } = await import('../../modules/time/calendar.js');
    const plain = makeCalendar({ preset: 'custom', era: 'CY', months: ['Dawnwane', 'Goldwane', 'Haywane'] });
    const now = plain.toAbs({ year: 611, month: 1, day: 12, minutes: 738 });
    const selection = { now, place: 'Bluewatch', arc: null, due: [], arriving: [], relevant: [{ record: record({ key: 'Marsh-trolls', kind: 'hook' }), reason: 'active', priority: 6 }], dormant: [], secrets: [], resolvedRecently: [] };
    const parts = noteParts(selection, { calendar: plain });
    assert.equal(parts[0].text, '[Story Director · CY 611, Goldwane 12, 12:18 pm · Bluewatch]');
    assert.deepEqual([parts[1].label, parts[1].join], ['No weekdays', ' ']);
    assert.equal(parts[1].text, 'This world has no weekdays: name a day by its date (Goldwane 14), never Monday to Sunday.');
    const config = { preset: 'custom', era: 'CY', months: ['Dawnwane', 'Goldwane', 'Haywane'], week: ['Moonday', 'Tideday', 'Thornday'] };
    const week = makeCalendar({ ...config, weekOffset: makeCalendar(config).weekOffsetFor(now, 'Tideday') });
    const named = noteParts(selection, { calendar: week });
    assert.equal(named[0].text, '[Story Director · Tideday, CY 611, Goldwane 12, 12:18 pm · Bluewatch]');
    assert.ok(!named.some(entry => entry.label === 'No weekdays'));
    const gregorian = makeCalendar('gregorian');
    const real = noteParts({ ...selection, now: gregorian.toAbs({ year: 2026, month: 9, day: 19, minutes: 600 }) }, { calendar: gregorian });
    assert.match(real[0].text, /^\[Story Director · Monday, October 19, 2026, 10:00 am/);
    assert.ok(!real.some(entry => entry.label === 'No weekdays'));
});

test('a quest whose work is done and only the pay is left: its time is when the pay can be had (0.9.28)', () => {
    const wolf = record({ key: 'Lone Grey Wolf', kind: 'quest', fields: { giver: 'Verna', goal: 'Slay the pack', reward: '1 gold', step: 'turn in voucher at bailiff hatch on Friday noon', due: 'Goldwane 16, 12:00 pm' } });
    const due = buildNote(selection({ now: at('Goldwane 16, 01:00 pm'), due: [wolf] }), { calendar });
    assert.ok(lines(due).includes('Due now: Lone Grey Wolf — pay waiting from Goldwane 16, 12:00 pm (turn in voucher at bailiff hatch on Friday noon); the work is done, the hour fails nothing'));
    assert.ok(!due.includes('deadline'), 'never told as a deadline reached');
    // In a skipped stretch of time too, without the passed-deadline instruction.
    const parts = noteParts(selection({ now: at('Goldwane 17, 07:00 am'), due: [wolf] }), { calendar, previousTime: at('Goldwane 15, 08:00 pm') });
    const away = parts.find(entry => entry.label === 'While away').text;
    assert.ok(away.includes('Lone Grey Wolf — pay waiting from Goldwane 16, 12:00 pm'));
    assert.ok(!away.includes(AWAY_DEADLINE));
    // A step that is still the work keeps the deadline wording.
    const hunt = record({ key: 'Wolves', kind: 'quest', fields: { goal: 'drive off the wolves', step: 'return skins to Verna', due: 'Goldwane 16' } });
    assert.ok(lines(buildNote(selection({ due: [hunt] }), { calendar })).includes('Due now: Wolves — deadline Goldwane 16 reached (drive off the wolves)'));
});

test('cache-friendly: the fixed part is byte-identical reply to reply, the rest goes at the end (0.9.38)', () => {
    const fight = record({ key: 'Drake Shallows', kind: 'event', fields: { on: 'Goldwane 16, 09:00 am', encounter: 'swamp drake' } });
    const replies = [
        { selection: selection(), options: { calendar } },
        { selection: selection({ due: [fight], relevant: [record({ key: 'Brecht', fields: { now: 'at the Stray Oar' } })] }), options: { calendar, abandoning: ['Wolf Hunt'], takingOn: ['Lime Kiln Bats'] } },
        { selection: selection({ now: at('Goldwane 18, 06:00 pm'), place: 'Bluewatch' }), options: { calendar, npcPlansOnly: true } },
    ];
    const fixed = replies.map(({ options }) => staticNote({ instruction: options.instruction ?? CHANGE_INSTRUCTION, npcPlansOnly: false }));
    assert.equal(new Set(fixed).size, 1, 'the same text whatever the reply holds');
    assert.equal(fixed[0], `${CHANGE_INSTRUCTION}\n${PACING}`);
    // Pacing is always there now, the encounter cue and everything for this reply only in the tail.
    const tails = replies.map(({ selection: s, options }) => tailNote(noteParts(s, options)));
    for (const tail of tails) for (const label of STATIC_LABELS) assert.ok(!tail.includes(label === 'Pacing' ? 'Pacing:' : label === 'Change instruction' ? 'End your reply with one <Director>' : NPC_PLANS_ONLY), `${label} not in the tail`);
    assert.equal(tails[0], '', 'nothing scheduled, nothing chosen: no tail at all');
    assert.match(tails[1], /^\[Story Director · .*\]\n/);
    assert.match(tails[1], /\nA due fight starts when the scene reaches it/);
    assert.match(tails[1], /Abandoned: \{\{user\}\} gives up Wolf Hunt/);
    // The whole note is still the two together, part for part.
    const whole = buildNote(replies[1].selection, replies[1].options);
    assert.ok(whole.includes(CHANGE_INSTRUCTION) && whole.includes('Abandoned:'));
    // A capture call writes the lines: no instruction, Pacing without the change lines' words.
    assert.equal(staticNote({ instruction: '' }), PACING_NO_CHANGES);
    assert.equal(staticNote({ npcPlansOnly: true }), `${CHANGE_INSTRUCTION}\n${NPC_PLANS_ONLY}\n${PACING}`);
});

test('a preset without its Main Prompt in the prompt order drops in-prompt parts: the fixed part is put back early (0.9.38)', async () => {
    const { withFixedNote } = await import('../../modules/world/note.js');
    const fixed = `${CHANGE_INSTRUCTION}\n${PACING}`;
    const messages = [{ role: 'system', content: 'Character card' }, { role: 'system', content: 'World info' }, { role: 'user', content: 'hi' }];
    const kept = withFixedNote(messages, fixed);
    assert.deepEqual(kept.map(message => message.role), ['system', 'system', 'system', 'user']);
    assert.equal(kept[2].content, fixed);
    // Already there (the Main Prompt is on): the same array, untouched.
    assert.equal(withFixedNote(kept, fixed), kept);
    assert.equal(withFixedNote(messages, ''), messages);
});

test('the put-back fixed part goes only into the story\'s own prompt, never another extension\'s call (0.9.41)', async () => {
    const { withFixedNote } = await import('../../modules/world/note.js');
    const fixed = `${CHANGE_INSTRUCTION}\n${PACING}`;
    // The reply's own prompt: the chat's replies are in it, so the part goes in once.
    const story = [{ role: 'system', content: 'Card' }, { role: 'user', content: 'hi' }, { role: 'assistant', content: 'The wolves come.' }, { role: 'user', content: 'I draw.' }];
    const kept = withFixedNote(story, fixed, { story: true });
    assert.equal(kept.filter(message => message.content === fixed).length, 1);
    assert.equal(withFixedNote(kept, fixed, { story: true }), kept, 'never twice');
    // A scan or summary made while the reply is generated (generateRaw: system + user): untouched.
    const scan = [{ role: 'system', content: 'You extract NPC dossiers as JSON.' }, { role: 'user', content: 'Transcript: …' }];
    assert.equal(withFixedNote(scan, fixed, { story: true }), scan);
    // A chat with no replies yet: its first prompt has none either, so the part still goes in.
    assert.equal(withFixedNote(scan, fixed, { story: false }).filter(message => message.content === fixed).length, 1);
});
