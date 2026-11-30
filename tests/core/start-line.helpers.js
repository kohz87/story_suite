// What the start line tests read against: the shipped Arsveil-Type0 world on the Ersveil rules calendar, and a made-up world with places whose names clash.
import fs from 'node:fs';
import { validatePack } from '../../packs/validate.js';
import { makeCalendar } from '../../modules/time/calendar.js';

const pack = file => {
    const result = validatePack(fs.readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'), { readableConditions: false });
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    return result.pack;
};

export const WORLD = pack('examples/packs/arsveil-type0/pack.json');
export const GAME = pack('examples/packs/ersveil-game/pack.json');
export const CALENDAR = makeCalendar({ preset: 'custom', era: 'CY', months: GAME.calendar.months });

export const ARSVEIL = Object.freeze({ calendar: CALENDAR, start: WORLD.start.date, world: WORLD.id, places: WORLD.content.places, regions: WORLD.content.regions ?? [] });

const place = (slug, name, aliases = [], more = {}) => ({ slug, id: `pack.small/${slug}`, pack: 'small', name, aliases, kind: 'town', region: 'march', ...more });
export const SMALL = Object.freeze({
    calendar: makeCalendar({ preset: 'custom', era: 'AR', months: [{ name: 'Frost Moon', days: 30 }, { name: 'Thaw', days: 28 }] }),
    start: { era: 'Third Age', year: 100, month: 2, day: 10, hour: 8, minute: 30 },
    world: 'small',
    places: [
        place('ford', 'Ledger Ford', ['the Ford']),
        place('keep', 'ford', ['Old Keep']),
        place('north-gate', 'North Gate', ['the Gate'], { hidden: true }),
        place('south-gate', 'South Gate', ['The gate']),
        { ...place('elsewhere', 'Elsewhere'), pack: 'other', id: 'pack.other/elsewhere' },
    ],
    regions: [{ id: 'march', name: 'The March' }],
});
