// Whether a water route has a road along its bank, so one on foot, riding or with a wagon goes beside the water at their own pace (pure).
//
// The rule (owner, 22 Dec): a river, canal or stream has one, unless the pack's own words for the route say it has none ("boat only, no levee
// road") or call it a ferry with no bank road named ("the ferry carries horses and wagons"; a levee road with a chain ferry on the way is a
// road). A lake, a ferry, the sea and the air never have one. The route code says nothing: "code W" is on both sorts.

const RIVER = /\b(?:river|canal|stream)\b/;
const CROSSING = /\b(?:lake|ferry|boat|barge|sea|ocean|lane|ship|voyage|air|sky|flight|fly)\b/;
const NO_ROAD = /\bboats? only\b|\bno (?:\w+ )?(?:road|path|towpath)\b/i;
const BANK_ROAD = /\b(?:levee|bank|river|canal|floodplain|towing) (?:road|path)\b|\btow-?path\b|\broad beside\b/i;
const FERRY = /\bferry\b/i;

/** Whether a pack's route is for boats alone, by its `note` and `corridor`. */
export function boatOnly({ note = '', corridor = '' } = {}) {
    const words = `${typeof corridor === 'string' ? corridor : ''}; ${typeof note === 'string' ? note : ''}`;
    return NO_ROAD.test(words) || (FERRY.test(words) && !BANK_ROAD.test(words));
}

/** Whether a joined-world route (world.js) is a water way with a road along it. */
export function hasBankRoad(route) {
    const kind = String(route?.kind ?? '').toLowerCase();
    return RIVER.test(kind) && !CROSSING.test(kind) && route?.boatOnly !== true;
}

/** "river road", "canal road": what the road along such a route is called. */
export const bankRoadName = route => `${RIVER.exec(String(route?.kind ?? '').toLowerCase())?.[0] ?? 'river'} road`;
