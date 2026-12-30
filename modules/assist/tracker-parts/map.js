// The tracking model's look at the map while it keeps the items: what it is told of the scene's place and the places near it, and which of its landmark lines is really about the scene's place.

import { foldKey } from '../../../core/text.js';
import { parseChanges } from '../../../core/capture.js';

const flat = text => String(text ?? '').replace(/\s+/g, ' ').trim();
const row = place => `${flat(place.name)}${[place.kind, place.region].some(Boolean) ? ` (${[place.kind, place.region].map(flat).filter(Boolean).join(', ')})` : ''}`;
const DETAILS = ['kind', 'region', 'about', 'at'];
const FORM = '+ landmark Name | kind: camp | region: Region | about: what it is, one short line | at: 12 km north of Known Place';

/** The ask, after the reply. `map`: { here: { name, state: 'new' | 'guessed' | 'known' }, near: [{ name, kind, region }], regions } (core/runtime-parts/map-rows.js). */
export function mapPrompt(map) {
    const { name, state } = map.here;
    const due = state === 'new' ? `${flat(name)}, where the scene is now, is new to the map: write its line, with every label the reply shows.`
        : state === 'guessed' ? `The map only guesses where ${flat(name)}, where the scene is now, lies: write its line when the reply shows how far and which way.` : '';
    return [
        'Then the map. Nobody else records where places lie. The form, one line a place:',
        FORM,
        ...(due ? [`- ${due}`] : []),
        '- Any other place gets a line only when it is new, has a name of its own, and the reply says how far and which way it lies, or which town it is in. Never one that is only named, and never one listed below.',
        '- at: is how far as travelled and which way, from a place listed below, as the reply tells it or as the way travelled in it shows. In a town: 300 m east of Spot. Leave at: out when the reply does not show it; never invent a distance.',
        '- A spot in a town is Town / Spot with a kind of its own (building, room, yard), never settlement. Outside a town the name stands alone. A road is kind: road.',
        `Regions: ${map.regions.map(flat).join(', ') || 'unknown'}.`,
        `Known places: ${map.near.map(row).join('; ') || 'none'}.`,
    ].join('\n');
}

/**
 * The parsed `lines` with the landmark line of a scene's place that is new to the map turned into that place's own line (`~ place`, the scene's, saved with the next message as any new
 * place is), without the labels the narrator's `written` lines (raw) gave it; with nothing left to say it is dropped. The others stay.
 */
export function placeLines(lines, map, written = []) {
    if (map?.here?.state !== 'new') return lines;
    const same = line => foldKey(line.name) === foldKey(map.here.name);
    const told = parseChanges(written.join('\n')).lines.filter(line => line.kind === 'place' && same(line)).flatMap(line => Object.keys(line.labels ?? {}));
    return lines.flatMap(line => {
        if (String(line.kind).toLowerCase() !== 'landmark' || !same(line)) return [line];
        const labels = DETAILS.filter(key => flat(line.labels?.[key]) && !told.includes(key)).map(key => `${key}: ${flat(line.labels[key])}`);
        return labels.length ? parseChanges(`~ place ${flat(map.here.name)} | ${labels.join(' | ')}`).lines : [];
    });
}
