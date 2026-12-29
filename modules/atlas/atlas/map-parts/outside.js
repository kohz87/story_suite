// Which places the story made lie outside any town, for the map: they are drawn where they lie, never in a town's ring. Pure.

// Open country by its kind ("wild", "river ford", "campsite"), and a kind that is a building or a room, or a town's own part, wherever it stands.
const OPEN = /\b(?:wild|wilds|wilderness|camp|campsite|campfire|bivouac|cave|cavern|woods?|woodland|forest|copse|grove|glade|clearing|jungle|marsh|swamp|bog|fen|moor|heath|hills?|hillside|mountains?|cliffs?|ridge|valley|gorge|canyon|pass|plains?|steppe|desert|ruins?|road|roadside|wayside|trail|path|track|river|riverbank|stream|lake|lakeside|shore|coast|beach|island|ford|spring|waterfall|fields?|meadow|pasture|open country)\b/i;
const INDOORS = /\b(?:building|room|yard|shop|inn|tavern|\w*house|hall|office|cellar|stables?|smithy|market|square|street|lane|barracks|district|ward|quarter|loft|kitchen|bedroom|chamber)\b/i;

/** Whether a kind is open country ("wild", "river ford", "road"). */
export const isOpenKind = kind => OPEN.test(kind ?? '') && !INDOORS.test(kind ?? '');

/** Whether a kind is a building, a room or a town's own part. */
export const isIndoors = kind => INDOORS.test(kind ?? '');

/** Whether the joined-world place (world.js) lies outside any town: the story made it, it is in no other place, and its kind is open country or its point is known (told, or the reader's). */
export function isOutside(place) {
    if (!place?.storyMade || place.parent || place.x === null || INDOORS.test(place.kind)) return false;
    return OPEN.test(place.kind) || !place.guessed;
}
