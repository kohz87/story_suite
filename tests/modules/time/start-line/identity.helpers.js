// Scripted chats with no usable start line, whose output the build before the start line (646fa9262) recorded in fixtures/before-start-line.json: every
// request and extension prompt, the state, each message's text and record. Only code that build has is imported here, so the same script ran on it.
import { createHash } from 'node:crypto';

import { castPlans } from '../../../../modules/cast/cast/index.js';
import { aiMessage, createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { seedCrypto } from '../../../suite/qa/helpers/seeded.js';

const person = (id, name, place) => ({ id, name, kind: 'companion', birthday: '4 5, 570', history: `${name} lives here.`, look: 'plain', start: { place, goal: `${name} wants quiet` } });
const PACK = JSON.stringify({
    id: 'startline', version: '1.0.0', name: 'Start line', format: 4, kind: 'world', requires: { suite: '^0.1' },
    content: {
        start: { date: { year: 611, month: 10, day: 1, hour: 7 }, place: 'bluewatch', world: { set: ['unrest@Bluewatch'], facts: ['early-flood'] } },
        places: [{ id: 'bluewatch', name: 'Bluewatch', x: 0, y: 0, kind: 'village' }, { id: 'hulkrow', name: 'Hulkrow', x: 900, y: 900, kind: 'town' }],
        conditions: [{ name: 'unrest', scope: 'place', fades: 'until cleared', means: 'Crowds in the streets.' }],
        cast: [person('officer', 'Brenna', 'Bluewatch'), person('docker', 'Odo', 'Hulkrow')],
    },
});
/** The greetings with no usable line: plain prose, and decorative bare headers, with a number and without. */
export const GREETINGS = { plain: 'Morning comes with tar on the air.', header: '~ Start of Chapter One ~\nMorning comes with tar on the air.', numbered: '~ Start of Chapter 1 ~\nMorning comes with tar on the air.' };

const reply = (text, lines = []) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);

// What rule marks newer than that build change and nothing else: their own names in a record's marks, and the state hashes kept beside them.
const NEWER_MARKS = ['greetingStart', 'twinBirthdays', 'stubKnows', 'npcRename', 'timeJoin', 'itemLenient', 'bagCarriers', 'giftOnGain', 'npcLooks', 'lookWhole', 'lookWear', 'lookForm', 'lookBase', 'itemsHere', 'itemsHere2', 'itemsHere3', 'namedPractice', 'packForms', 'youName', 'itemNear', 'kindGlued', 'beatLogCut', 'checkYou', 'rankFromTwo', 'npcForm', 'skillsPass', 'formKeepsWear', 'npcCondition', 'normalWord', 'rollChain', 'cartLoad', 'npcFirst', 'lookBodyless', 'keepsBody', 'itemLots', 'helpSteady', 'noBackfire', 'rollTeaches', 'killPractice', 'unreachedFrees', 'abilityRenamed', 'placeAbout', 'youngLooks', 'prologueNews', 'lookRoom', 'npcRoom', 'skillReword', 'oneMount', 'itemHead', 'mountOwners', 'npcRole', 'giveMany', 'wornLine', 'sharedTraining', 'oneSkill', 'itemSibling', 'learnedIds', 'itemWeight', 'longTag', 'rankTasks', 'skillRoom', 'trainMonths', 'placeAt', 'bankPace', 'mountTold', 'absentGift', 'mountPlace', 'mountWhole', 'mountTown', 'townLoad', 'itemWhole', 'placeFell', 'yearsOld', 'descLong', 'bodyKept', 'mountRoom', 'dayRest', 'stubFills', 'gateBands', 'moodMoves', 'mountNoNpc', 'mountYou', 'townRegion', 'inNone', 'spotName', 'mountStowed', 'mountAlong', 'bagMoves', 'repeatRest', 'moodWords', 'loadApart', 'theirPurse', 'mapWords', 'downLoose', 'tripWith', 'downNote', 'lateStart', 'mapTells', 'descNew', 'fineWays', 'theName', 'packMeet'];
// A record's own `mv` and `reply: true` are newer than that build too (gear is always on), and the map's `atlas.here` of 18 Dec (where the story
// went last; its op on a visit's record and the field in the state; checked: without these, only it differed).
const HERE_OP = item => item?.path === '/domains/atlas/here';
// (a record's spans count its ops: a span that held a `here` op counts one less without it)
const noHereSpans = value => JSON.parse(JSON.stringify(value ?? null, (key, item) => {
    if (!item || typeof item !== 'object' || !Array.isArray(item.ops) || !Array.isArray(item.spans)) return item;
    let at = 0;
    const spans = item.spans.map(span => {
        const n = Number(span?.n) || 0;
        const less = item.ops.slice(at, at + n).filter(HERE_OP).length;
        at += n;
        return less ? { ...span, n: n - less } : span;
    });
    return { ...item, spans };
}));
// (and the world pulse step's `catchup: 1` of 21 Dec, on every new reply's payload: a jump of a month or more is caught up, none here; and its `reach: 4` of
// 22 Dec, which was 3: the travel times it asks by)
const plain = value => JSON.parse(JSON.stringify(noHereSpans(value), (key, item) => (key === 'stateHash' || key === 'mv' || (key === 'reply' && item === true) || (key === 'catchup' && item === 1) || (key === 'here' && typeof item === 'string' && /^pl_/.test(item)) ? undefined
    : key === 'reach' && item === 4 ? 3 : key === 'rules' && Array.isArray(item) ? item.filter(name => !NEWER_MARKS.includes(name)) : Array.isArray(item) && item.some(HERE_OP) ? item.filter(entry => !HERE_OP(entry)) : item)));
export const digest = value => createHash('sha256').update(JSON.stringify(plain(value))).digest('hex');
// An old chat's greeting that holds a start line: the earlier build sent it, this one hides it. Both builds' sends are compared without it.
// (The items sentence the owner approved on 3 Dec, "When someone hands, lends or sells …", is new since that build: compared without it.)
const GIVEN = ' When someone hands, lends or sells something to you or your party, or you buy for a companion, write + item for it.';
// (And the Director lines' kind words of 4 Dec, "(kind first: ! agenda Name)".)
const KIND_FIRST = ' (kind first: ! agenda Name)';
// (and the camp sentence of 4 Dec, "When you make camp …")
const CAMP = ' When you camp or settle somewhere and set gear out (a tarp, bedroll, pot), write - item X | left at: the place for each thing set up, and + item X | from: the place when it is packed again.';
// (and its two sentences of 16 Dec on moving out and leaving mounts or gear behind)
const MOVE_OUT = text => text.replace(/ When moving out of a place and taking what was kept there,[^"]*? the line that stables it\./g, '');
// (and the arrows sentence of 4 Dec)
const AMMO = ' Arrows, bolts and the like are their own item in the quiver: + item Iron arrows | qty: 16 | in: Quiver.';
// (and the item grammar's ", sold or given away" of 12 Dec)
const SOLD = ['when used up, lost, sold or given away', 'when used up or lost'];
// (and the place line's `about:` of 13 Dec and `at:` of 22 Dec)
const ABOUT = ['region: wider area | about: what it is, what to do or find there, one short line | at: 12 km north of the nearest known town as travelled, in town 300 m east of Spot (these four only if new to the map) | with: who came (the rest stay). A spot in a town is Town / Spot, own kind', 'region: wider area (kind and region only for a place not yet on the map) | with: who came along (the rest stay behind). A spot inside a town is written Town / Spot with its own kind'];
// (and the 120 characters of the `~ you` line's outfit and look of 14 Dec)
const LOOK_ROOM = text => text.replace(/(clothes look now|gone at the next move) \(at most 120 characters\)/g, '$1 (at most 60 characters)');
// (and the Director's "Who knows what" line of 14 Dec)
const WHO_KNOWS = text => text.replace(/Who knows what: people know only [^"]*? may guess wrong\.\\n/g, '');
// (and the `~ skill` words of the skill line, 14 Dec)
const SKILL_REWORD = text => text.replace(/; ~ skill <name> \| name: <new name>[^"]*?from then on\)/g, '');
// (and the mount sentence of 14 Dec: one + mount line, not an item)
const MOUNT_LINE = text => text.replace(/ An animal you ride or lead, or a cart, is a mount: [^.]*\. Stabling it is [^;]*; what it carries stays on it\./g, '')
    .replace(/(Yew bow \| from: Sai\\*" takes it back\.)/g, (_, said) => `${said} A new mount or cart is ${Q(said)}+ item Brown mare | mount${Q(said)}, and stabling it is ${Q(said)}- item Brown mare | left at: North-Mire stable${Q(said)}; what it carries stays on it.`);
const Q = said => /\\*"/.exec(said)[0];
// (and the tidy sentences of 21 Dec, and the first reply's ask for what the opening says the reader has instead of "nothing")
const TIDY = text => text.replace(/ Add to an item already listed rather than naming it anew;[\s\S]*?write them gone in the same reply[^.]*\./g, '');
const FIRST_BAG = text => text.replace(/nothing listed yet\. Write \+ item for each thing the opening says [^"]*? has, with \| equipped for what is worn\./g, 'nothing');
// (and the item teaching of 21 Dec that counts what is used up by its pieces, with the coin, desc, camp and tidy words trimmed to make room: told as that build told it)
const PIECE_WORDS = [
    // (the quotes of "4 days of food" are escaped as the desc sentence's quotes after it are)
    [/Anything used up counts by its pieces: qty is how many [^;]*?; only what has no pieces \(grain\) keeps a note of what is left\. Write the change(?=[\s\S]*?(\\*")\| desc: )/g, 'with a note of how much is left (e.g. $14 days of food$1), and write the change'],
    [/stays a consumable\)\. with a note/g, 'stays a consumable), with a note'],
    [/Pay each find once, in one reply only\./g, 'Pay each find once. Do not repeat loot already paid in an earlier reply.'],
    [/Only an item's first line may end (\\*")\| desc: what it is\1 \(at most (?:120|300) characters\)\./g, 'An item line may end with $1| desc: a few words on what the item is$1, at most 120 characters; write it the first time the story names the item, and leave it out after that.'],
    [/only when you are there\./g, 'only when you are there; things at a place you are not at are out of reach.'],
];
const PIECES = text => PIECE_WORDS.reduce((out, [from, to]) => out.replace(from, to), text);
// (and the weight sentence of 21 Dec, rule mark itemWeight)
const WEIGHT = text => text.replace(/ For something new, add [^;]*?; no animals or carts\./g, '');
// (and the mount line of 23 Dec: a name, a description and an age, told in fewer words)
const MOUNT_TOLD = ['where: with the party, rider, or the place name alone | desc: looks | age: 4 years (one line per animal, cart or boat, named by what sets it apart: Grey Mare; count: only for pack animals never split; ~ mount Grey Mare | condition: how it is, like lame | name: Sleet when named; - mount Name if lost or sold; at most 12)', 'where: with the party, who rides it, or where it was left (one line for each animal or vehicle, named for what tells it apart, like Grey Mare or Bay Gelding with the white blaze; count: only for a string of pack animals that is never split; ~ mount Name | condition: lame; - mount Name when lost or sold; at most 12)'];
const unsent = value => JSON.parse(PIECES(WEIGHT(TIDY(FIRST_BAG(MOVE_OUT(SKILL_REWORD(WHO_KNOWS(LOOK_ROOM(MOUNT_LINE(JSON.stringify(value)))))))))).replace(/<!-- ~ start [^>]*-->\\n/g, '').split(GIVEN).join('').split(KIND_FIRST).join('').split(CAMP).join('').split(AMMO).join('').split(SOLD[0]).join(SOLD[1]).split(ABOUT[0]).join(ABOUT[1]).split(MOUNT_TOLD[0]).join(MOUNT_TOLD[1]));

async function host() {
    const h = await createHost({ modules: [createModule()], settings: { modules: { 'story-director': { 'tracker.maxJump': 60 } } } });
    h.features.set('story-director.world-events', true);
    const installed = await h.packs.packs.install(PACK, { origin: 'pack.json' });
    if (!installed.ok) throw new Error(JSON.stringify(installed.errors));
    return h;
}
// (and the story date in a hidden comment's header of 16 Dec, `date:June-3-1200`: written for readers of the chat text, never read back)
const UNDATED = text => (typeof text === 'string' ? text.replace(/ date:\S+/g, '') : text);
const output = h => ({
    requests: digest(unsent(h.st.requests)), prompts: digest(unsent(h.st.promptLog)), state: digest(h.head().domains), texts: digest(h.ctx.chat.map(message => [UNDATED(message.mes), message.swipes?.map(UNDATED) ?? null])),
    records: digest(h.ctx.chat.map(message => [message.extra?.storySuite ?? null, (message.swipe_info ?? []).map(slot => slot.extra?.storySuite ?? null)])),
    problems: digest(h.turn.problems().map(item => [item.code, item.message])),
});
const play = async (h, act) => { castPlans.clear(); await act(); };

/** A chat from its greeting: sends, a swipe, a Continue, a Re-read and a middle delete. → its output digests. */
export async function newChat(greeting) {
    const restore = seedCrypto(42);
    const h = await host();
    try {
        await h.st.loadChat([aiMessage(greeting)]);
        await play(h, () => h.send('Go on.', reply('The day passes.', ['~ place Bluewatch', '+ present Brenna'])));
        await play(h, () => h.swipe(reply('Again.', ['! time +2h'])));
        await play(h, () => h.cont(' And on.'));
        await play(h, () => h.send('Go on.', reply('Later.', ['! time +1d', '~ place Hulkrow'])));
        await play(h, () => h.send('Go on.', reply('Night.')));
        await play(h, () => h.sdk.reread(2));
        await play(h, () => h.st.deleteMessage(4));
        return output(h);
    } finally { h.close(); restore(); }
}

/** One reply of a chat, as an earlier build saves it. → its messages. */
export async function savedChat(greeting) {
    const restore = seedCrypto(7);
    const h = await host();
    try {
        await h.st.loadChat([aiMessage(greeting)]);
        await play(h, () => h.send('Go on.', reply('The day passes.', ['~ place Bluewatch'])));
        return structuredClone(h.ctx.chat);
    } finally { h.close(); restore(); }
}

/** A saved chat opened and played on: a swipe of its first reply, then another send. → its output digests. */
export async function reopened(chat) {
    const restore = seedCrypto(11);
    const h = await host();
    try {
        await h.st.loadChat(structuredClone(chat));
        const loaded = output(h);
        await play(h, () => h.swipe(reply('Again.')));
        await play(h, () => h.send('Go on.', reply('Later.')));
        return { loaded, played: output(h) };
    } finally { h.close(); restore(); }
}
