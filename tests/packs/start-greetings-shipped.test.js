// The greetings the shipped world packs carry (Arsveil-Type0, Arsveil, Ersveil): each pack checks and pairs clean with Frontier rules, the card Export card
// makes holds a start line over every greeting, and the game's resolver reads each line on the calendar a chat with that pair runs on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkPairing, validatePack } from '../../packs/validate.js';
import { buildCard, cardState } from '../../studio/card-export.js';
import { checkPack } from '../../studio/check.js';
import { resolveStartLine } from '../../core/start-line.js';
import { resolveFrame } from '../../core/runtime/frame-parts/resolve.js';
import { calendarOf } from '../../modules/time/tracker/time-parts/calendar.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const GAME = validatePack(read('ersveil-game')).pack;

const OFFICE = { greeting: { year: 611, month: 10, day: 1, hour: 7, minute: 0 }, place: 'Bluewatch Village / Guild Office' };
const HULKROW = { greeting: { year: 599, month: 10, day: 1, hour: 7, minute: 0 }, place: 'Thousand Sails / Hulkrow' };
const HOLLOW = { greeting: { year: 596, month: 11, day: 14, hour: 2, minute: 0 }, place: 'Thousand Sails / Hulkrow' };
const SHIPPED = { 'arsveil-type0': [OFFICE, HULKROW, HOLLOW], arsveil: [OFFICE], ersveil: [OFFICE] };

for (const [folder, starts] of Object.entries(SHIPPED)) {
    const source = read(folder);
    const doc = JSON.parse(source);

    test(`${folder}: the pack checks and pairs with no greeting problem, and Export card is on`, () => {
        const world = validatePack(source);
        assert.equal(world.ok, true, JSON.stringify(world.errors));
        assert.deepEqual((world.warnings ?? []).filter(warning => String(warning.path).startsWith('content.start')), []);
        // (pairing does not read greeting dates: the next test reads them on the paired calendar)
        const paired = checkPairing(world.pack, GAME);
        assert.deepEqual([paired.errors, paired.warnings], [[], []]);
        assert.equal(cardState({ doc, kind: 'world', legacy: false, check: checkPack(source) }).on, true);
    });

    test(`${folder}: each greeting's start line resolves on the paired calendar`, () => {
        const world = validatePack(source).pack;
        const frame = resolveFrame({ selected: () => ({ world: world.id, game: GAME.id }), packs: () => [world, GAME] });
        const calendar = calendarOf({}, frame.calendar);
        assert.equal(calendar.config.months.length, GAME.calendar.months.length);
        const card = JSON.parse(buildCard(doc).json).data;
        const messages = [card.first_mes, ...card.alternate_greetings];
        assert.equal(messages.length, starts.length);
        messages.forEach((message, n) => {
            assert.ok(message.endsWith(`\n${doc.content.start.greetings[n].text}`));
            const result = resolveStartLine(message, { calendar, start: world.start.date, world: world.id, places: world.content.places, regions: world.content.regions ?? [] });
            assert.deepEqual(result.problems, [], message);
            assert.deepEqual(result.greeting, starts[n].greeting);
            assert.equal(result.place.name, starts[n].place);
        });
    });

    // The narrator reads the description every turn, under a prologue greeting too.
    test(`${folder}: the card's description is short framing, with no date and no setup instruction`, () => {
        const { name, description } = doc.content.start.card;
        assert.equal(JSON.parse(buildCard(doc).json).data.description, description);
        assert.ok(name && [...description].length <= 400, String([...description].length));
        assert.doesNotMatch(description, /\d|\bCY\b|turn on|setting|install|import|lorebook|\bpack\b|frontier|bluewatch/i);
    });
}

test('arsveil-type0: the cast waits for the start date of the pack in an earlier story, and nobody in it is born after the earliest opening', () => {
    const world = JSON.parse(read('arsveil-type0'));
    const prologue = Math.min(...world.content.start.greetings.filter(each => each.date).map(each => each.date.year));
    const years = world.content.cast.map(person => Number(/(\d+)\s*$/.exec(person.birthday ?? '')?.[1]));
    assert.equal(years.length, 11);
    assert.deepEqual(years.filter(year => !(year < prologue)), []);
    const { year, month, day } = world.content.start.date;
    assert.deepEqual(new Set(world.content.cast.map(person => person.appears)), new Set([`${month} ${day}, ${year}`]));
});
