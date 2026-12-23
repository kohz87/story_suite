// Story Director v2, atlas part: what the model is told (pure).
//
// static: nothing of its own. The atlas's two kinds give the change-line instruction one line
// each (GRAMMAR), which Story Block writes under its `<Changes>` header (SPEC §5): fixed text.
// tail: what the scene's place is (about-lines.js: the map's own line for it); then what is cheap and dear there (market-line.js) or, in the wild, what lives there (beasts-line.js); then the known routes from the scene's place with how long each takes
// (travel.js; not the street legs between parts of the town the scene is in), within about 80 tokens; nothing when the place has no known route;
// then the way, stop by stop, to a far place just named (way-line.js), within about 90 tokens;
// then where places lie as the crow flies (places-line.js), within about 100 tokens; then what the places just named are.
// Public face: re-exports its parts.

export { GRAMMAR, STATIC_TEXT, TAIL_BUDGET, TRIP_TAIL_BUDGET } from './note-parts/grammar.js';
export { ABOUT_TAIL_BUDGET } from './note-parts/about-lines.js';
export { MARKET_TAIL_BUDGET } from './note-parts/market-line.js';
export { ASK_TAIL_BUDGET } from './note-parts/ask-place.js';
export { PLACES_TAIL_BUDGET } from './note-parts/places-line.js';
export { WAY_TAIL_BUDGET } from './note-parts/way-line.js';
export { atlasTail, routesLine, scenePlace, tripTail } from './note-parts/tail.js';
