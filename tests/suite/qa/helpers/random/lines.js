// Random chats, the change lines: one drawn line as data, { op, kind, name, text, labels: [[label, value]] }, so a failure can be cut down label by
// label; `written` is the line as the narrator writes it. The forms are those the prompt teaches (tests/suite/static-prompt.golden.json), and now
// and then a slightly wrong one: another case, a plural or a slip in the name, a name nobody has, far too many, a label without its value.

/** The items a line names and how each is told: a `weight`, a `kind`, worn or not. */
const ITEMS = [
    { name: 'Rope', weight: 1 }, { name: 'Torch', weight: 1, kind: 'supply' }, { name: 'Oatcake', weight: 0, kind: 'supply' }, { name: 'Letter', weight: 0 }, { name: 'Wool blanket', weight: 2 },
    { name: 'Healing draught', weight: 1, kind: 'consumable' }, { name: 'Steel arrow', weight: 0 }, { name: 'Short sword', weight: 3, kind: 'weapon', worn: 'weapon' }, { name: 'Oak shield', weight: 4, kind: 'shield', worn: 'shield' },
    { name: 'Fur hood', weight: 1, kind: 'head', worn: 'head' }, { name: 'Leather pack', weight: 2, kind: 'bag' }, { name: 'Herb pouch', weight: 1, kind: 'bag' },
];
const BAGS = ['Leather pack', 'Herb pouch'];
const MOUNTS = ['Grey Mare', 'Brown Mule', 'Handcart'];
// (what a mount is called once the story names it, and what is told of it)
const CALLED = ['Sleet', 'Burr', 'Rime'];
const AGES = ['4', '19 months', 'about 6', '7 years', 'old'];
const PEOPLE = ['Mara', 'Joost', 'Sai'];
const SPOTS = ['Sails / Mill', 'Sails / Inn', 'Sails / Hulkrow / Cellar', 'Sails / Loft', 'Weir / Lock house'];
const TOWNS = ['Sails', 'Weir', 'Ford'];
const WILDS = ['Old Tower', 'Fernhollow', 'Stone Ring', 'Deep Cave'];
const ANCHORS = ['Hulkrow', 'Lockhead', 'Mill', 'Inn', 'Sails', 'Weir', 'Old Tower', 'Fernhollow', 'the town', 'Nowhere'];
const WAYS = ['north', 'south', 'east', 'west', 'north-east', 'south-west'];
const SKILLS = ['Climbing', 'Archery', 'Haggling'];
const WORDS = ['quiet', 'worn', 'wet', 'old', 'bright'];
const HOOKS = ['Lost boat', 'Empty well', 'Night bell'];

/** Every item and place the lines name (a slightly wrong item name is counted with its item: ledger.js). */
export const NAMES = {
    items: ITEMS.map(item => item.name),
    places: [...TOWNS, ...SPOTS, ...WILDS, 'Sails / Hulkrow', 'Sails / Lockhead'],
};

const near = (r, name) => r.pick([name.toLowerCase(), name.toUpperCase(), `${name}s`, `the ${name}`]);
const place = r => r.pick([...SPOTS, ...SPOTS, ...TOWNS, ...WILDS]);
const far = r => (r.chance(0.6) ? `${r.pick([50, 150, 300, 900])} m` : `${r.pick([1, 3, 12, 25])} km`);
const told = r => `${far(r)} ${r.pick(WAYS)} of ${r.pick(ANCHORS)}`;

function itemLine(r) {
    const item = r.pick(ITEMS);
    const op = r.pick(['+', '+', '+', '-', '-', '~']);
    const name = r.chance(0.12) ? near(r, item.name) : r.chance(0.04) ? 'Moon lamp' : item.name;
    const labels = [];
    if (r.chance(0.6)) labels.push(['qty', r.chance(0.06) ? 99 : r.int(1, 5)]);
    if (op === '+') {
        if (item.kind && r.chance(0.8)) labels.push(['kind', item.kind]);
        if (r.chance(0.7)) labels.push(['weight', item.weight]);
        if (item.worn && r.chance(0.5)) labels.push(['equipped', item.worn]);
        else if (r.chance(0.55)) labels.push(r.pick([['in', r.pick(BAGS)], ['on', r.pick(MOUNTS)], ['left at', place(r)], ['from', place(r)], ['from', r.pick(PEOPLE)], ['to', r.pick(PEOPLE)]]));
    } else if (op === '-') {
        if (r.chance(0.5)) labels.push(r.pick([['left at', place(r)], ['left at', place(r)], ['from', place(r)], ['used', 'yes'], ['to', r.pick(PEOPLE)], ['in', r.pick(BAGS)], ['on', r.pick(MOUNTS)]]));
    } else labels.push(...r.pick([[['note', r.pick(WORDS)]], [['in', r.pick(BAGS)]], [['on', r.pick(MOUNTS)]], [['left at', place(r)]], [['equipped', r.pick(['none', item.worn ?? 'cloak'])]], [['wear', 'scuff']], [['repair', 'mend']]]));
    return { op, kind: 'item', name, text: '', labels };
}

// A mount named, described or aged: by the name it had or has, or by both, "Grey Mare (Sleet)".
function mountTold(r) {
    const [name, called] = [r.pick([...MOUNTS, ...CALLED]), r.pick(CALLED)];
    if (r.chance(0.25)) return { op: r.pick(['~', '+']), name: r.pick([`${name} (${called})`, `${called} (${name.toLowerCase()})`, `${name} (lame)`]), labels: [['condition', r.pick(WORDS)]] };
    return { op: '~', name, labels: [r.pick([['name', called], ['rename', called], ['desc', `${r.pick(WORDS)} and ${r.pick(WORDS)}`], ['note', r.pick(WORDS)], ['age', r.pick(AGES)]])] };
}

const coin = r => (r.chance(0.3) ? `${r.int(1, 4)} silver ${r.int(1, 9)} copper` : r.chance(0.1) ? '1 gold' : String(r.chance(0.06) ? 900 : r.int(1, 30)));

const DRAW = {
    item: itemLine,
    coin: r => (r.chance(0.6) ? { op: '+', name: coin(r), labels: [['from', r.pick(PEOPLE)]] } : { op: '-', name: coin(r), labels: [['to', r.pick(PEOPLE)]] }),
    place: r => ({ op: '~', name: place(r), labels: [...(r.chance(0.7) ? [['kind', r.pick(['building', 'room', 'wild', 'cave'])]] : []), ...(r.chance(0.6) ? [['at', told(r)]] : [])] }),
    landmark: r => ({ op: '+', name: r.pick(WILDS), labels: [['region', r.pick(['Vale', 'Hills'])], ['kind', r.pick(['ruin', 'cave'])], ...(r.chance(0.6) ? [['at', told(r)]] : [])] }),
    route: r => ({ op: r.chance(0.85) ? '+' : '-', name: `${r.pick([...TOWNS, ...WILDS])} — ${r.pick(WILDS)}`, labels: [r.chance(0.7) ? ['hours', r.int(1, 9)] : ['days', '1.5'], ['kind', r.pick(['road', 'trail', 'river'])], ...(r.chance(0.5) ? [['way', r.pick(WAYS)]] : [])] }),
    trip: r => r.pick([{ op: '~', name: r.pick([...TOWNS, ...WILDS]), labels: [['by', r.pick(['foot', 'riding', 'wagon'])]] }, { op: '~', name: 'stop', labels: [] }, { op: '~', name: 'delay: 1 day', labels: [['because', 'lame horse']] }]),
    time: r => (r.chance(0.7) ? { op: '!', name: r.pick(['+10m', '+1h', '+5h', 'tomorrow 9:00 am', '+3d', '+20d']), labels: [] } : { op: '~', name: r.pick(['9:30 am', '6:00 pm', '11:40 pm']), labels: [] }),
    rest: r => ({ op: '~', name: r.pick(['You', 'You', 'Sai']), labels: [['kind', r.pick(['night', 'short'])]] }),
    hit: r => ({ op: '~', name: r.pick(['You', 'You', 'Sai']), labels: [['steps', r.int(1, 2)], ['why', 'a fall']] }),
    heal: r => ({ op: '~', name: 'You', labels: [['steps', 1]] }),
    present: r => ({ op: r.pick(['+', '+', '-']), name: r.pick(PEOPLE), labels: [] }),
    npc: r => ({ op: '~', name: r.pick([...PEOPLE, 'Nobody']), labels: [[r.pick(['trust', 'affection', 'tension']), r.pick(['up', 'down'])], ['impact', r.pick(['ordinary', 'meaningful', 'major'])], ['why', 'a kind word']] }),
    tie: r => ({ op: '~', name: r.pick(PEOPLE), labels: [['with', r.pick(PEOPLE)], ['tag', r.pick(['+friend', '-friend', '+rival'])]] }),
    skill: r => ({ op: '+', name: r.pick(SKILLS), labels: [['rank', r.pick(['Novice', 'Adept'])], ['desc', 'a way of doing it']] }),
    practice: r => ({ op: '~', name: r.pick(SKILLS), text: 'a hard try', labels: [['gain', r.int(1, 3)]] }),
    train: r => ({ op: '~', name: r.pick(SKILLS), labels: [['sessions', r.int(1, 6)]] }),
    check: r => ({ op: '?', name: r.pick(['climbing', 'archery', 'cha', 'juggling']), text: 'a try', labels: [['dc', r.pick(['novice', 'adept', 'master'])]] }),
    choice: r => ({ op: '?', name: `Go ${r.pick(WAYS)}`, labels: [] }),
    mount: r => r.pick([{ op: '+', name: r.pick(MOUNTS), labels: [['kind', r.pick(['horse', 'mule', 'cart'])], ['pace', 45], ['where', r.pick(['with the party', place(r)])]] }, { op: '~', name: r.pick(MOUNTS), labels: [['where', r.pick(['with the party', place(r)])]] }, { op: '~', name: r.pick(MOUNTS), labels: [['where', `${r.pick(['rested', 'penned and fed'])} ${r.pick(['inside', 'at'])} ${place(r)}${r.chance(0.3) ? ` (named ${r.pick(CALLED)})` : ''}`]] }, { op: '-', name: r.pick(MOUNTS), labels: [] }, mountTold(r)]),
    hook: r => ({ op: r.pick(['+', '~', '-']), name: r.pick(HOOKS), text: 'word of it', labels: [['giver', r.pick(PEOPLE)]] }),
    quest: r => ({ op: r.pick(['+', '~', '-']), name: r.pick(HOOKS), text: 'a job', labels: [['step', 'ask at the docks']] }),
    world: r => ({ op: '+', name: 'Salt riots', text: 'the price goes up', labels: [['state', r.pick(['looming', 'ongoing'])]] }),
    weather: r => ({ op: '~', name: `${r.pick(WORDS)} sky`, labels: [] }),
    you: r => ({ op: '~', name: `condition: ${r.pick(WORDS)}`, labels: [] }),
};
// (how often each kind is drawn: things, money and places the most, as in a real chat)
const OFTEN = { item: 14, coin: 5, place: 7, landmark: 3, route: 3, trip: 2, time: 4, rest: 1, present: 2, mount: 3, practice: 2, npc: 3 };
const KINDS = Object.keys(DRAW).flatMap(kind => Array.from({ length: OFTEN[kind] ?? 1 }, () => kind));

/** One line drawn by `r`, as data. */
export function drawLine(r) {
    const kind = r.pick(KINDS);
    const line = { text: '', ...DRAW[kind](r), kind };
    // (a label without its value, and a label nobody reads, as a narrator slips)
    if (line.labels.length && r.chance(0.03)) line.labels = line.labels.map((label, at) => (at ? label : [label[0], '']));
    if (r.chance(0.02)) line.labels = [...line.labels, ['colour', 'red']];
    return line;
}

/** The line as the narrator writes it. */
export const written = line => [`${line.op} ${line.kind} ${line.name}${line.text ? ` — ${line.text}` : ''}`, ...line.labels.map(([label, value]) => `${label}: ${value}`)].join(' | ').trimEnd();

/** A reply's whole text: its story and the block of `lines`. */
export const replyText = (story, lines) => `${story}\n\n<Changes>\n${lines.map(written).join('\n')}\n</Changes>`;
