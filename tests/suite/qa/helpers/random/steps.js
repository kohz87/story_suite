// Random chats, the steps: `drawSteps(seed, count)` gives the whole chat as plain data before anything is played, so a step can be dropped and the
// rest stay as they were. Which reply, item or place a step means is a number from 0 to 1 (`pick`), read against what is there when it is played (play.js).
import { prng } from '../seeded.js';
import { NAMES, drawLine } from './lines.js';

const lines = (r, most) => Array.from({ length: r.int(1, most) }, () => drawLine(r));
const SETTINGS = [
    ['atlas.map.north', ['down', 'up']], ['atlas.map.east', ['left', 'right']], ['atlas.map.roadFactor', ['1.5', '1.25']], ['tracker.maxJump', [3, 30]],
];
const FEATURES = ['story-block.encumbrance', 'story-block.mounts', 'story-director.weather', 'story-block.choices'];

const DRAW = {
    reply: r => ({ lines: lines(r, 5) }),
    swipe: r => ({ lines: lines(r, 4) }),
    swipeBack: r => ({ pick: r() }),
    deleteLast: () => ({}),
    deleteMiddle: r => ({ pick: r() }),
    editReply: r => ({ pick: r(), lines: lines(r, 4), keep: r.chance(0.5) }),
    reread: r => ({ pick: r() }),
    rebuild: () => ({}),
    reload: () => ({}),
    bag: r => ({ pick: r(), change: r.pick(['count', 'drop', 'rename', 'add', 'move', 'weight']), qty: r.int(1, 6), to: r() }),
    purse: r => ({ coin: r.pick([0, 7, 25, 140]) }),
    place: r => ({ pick: r(), change: r.pick(['at', 'at', 'name', 'xy', 'kind']), at: `${r.pick(['200 m', '700 m', '4 km'])} ${r.pick(['north', 'west', 'south-east'])} of ${r.pick([...NAMES.places, 'Hulkrow'])}`, x: r.int(30, 70), y: r.int(30, 70) }),
    skill: r => ({ pick: r(), change: r.pick(['rank', 'add', 'remove', 'rename']), rank: r.pick(['Novice', 'Adept', 'Expert']) }),
    setting: r => (r.chance(0.6) ? (([key, values]) => ({ key, value: r.pick(values) }))(r.pick(SETTINGS)) : { feature: r.pick(FEATURES), on: r.chance(0.6) }),
};
const OFTEN = { reply: 12, swipe: 2, swipeBack: 2, deleteLast: 2, deleteMiddle: 2, editReply: 2, reread: 2, bag: 4, purse: 1, place: 2 };
const STORY = ['reply', 'swipe', 'deleteLast', 'deleteMiddle', 'editReply', 'reread'];
const often = names => names.flatMap(name => Array.from({ length: OFTEN[name] ?? 1 }, () => name));
const ALL = often(Object.keys(DRAW)), TOLD = often(STORY);

/**
 * The steps of one random chat, `[{ do, … }]`. `story`: only what the story and its texts do (no edit of the reader's own, no setting), so the chat
 * can be told again from its texts alone (told-again.js).
 */
export function drawSteps(seed, count, { story = false } = {}) {
    const r = prng(seed);
    const first = { do: 'reply', lines: [{ op: '~', kind: 'place', name: 'Sails', text: '', labels: [] }, { op: '~', kind: 'time', name: 'June 3, 1200, 8:00 am', text: '', labels: [] }] };
    return [first, ...Array.from({ length: count }, () => { const name = r.pick(story ? TOLD : ALL); return { do: name, ...DRAW[name](r) }; })];
}
