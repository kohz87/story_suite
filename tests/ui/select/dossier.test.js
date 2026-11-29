import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { selectDossier } from '../../../ui/select/dossier.js';
import { DOSSIER_SHAPE } from '../../../ui/contract/dossier.js';
import { checkShape } from '../../../ui/contract/shapes.js';

// people.dossier (packages/story-block/src/v2/domains/people/queries.js): the stored dossier fields, `followed` (the Follow flag), meters, stages, unlocked and recent from the bonds.
const DOSSIER = {
  id: 'np_1', name: 'Sister Temiwa', aliases: ['Tem'], role: 'Guild chaplain', species: 'Human', gender: 'Female', age: '26', homeBase: 'Bluewatch chapel',
  appearance: 'Tall, dark hair under a white veil.', personality: 'Careful with strangers.', speech: 'Quiet and precise.', background: 'Raised in the orphanage.',
  mannerisms: ['Folds her hands before answering'], behaviorProfile: ['Checks the door', 'Folds her hands before answering'],
  memories: ['Handed back the offering coin.', 'Met at the Guild Office.'],
  keyRelationships: ['Torka — childhood friend | Tem to her', 'The Harbour Master'],
  mood: 'wary hope', location: 'by the notice board', status: 'Waiting for the clerk', lifeState: 'alive', present: true, followed: true,
  meters: { trust: 22, affection: 9, desire: 0, tension: -4 }, relationship: { trust: 1, affection: 1, desire: 1, tension: 1 }, stages: {}, unlocked: ['s1'],
};
// npc.meters({ name }) with `recent`: npc-meters-queries.js:17-35 and eventLog, npc-meters-pacing.js:126-128 (newest first).
const METERS = { key: 'sister temiwa', name: 'Sister Temiwa', meters: DOSSIER.meters, stages: {}, unlocked: ['s1'], recent: [
  { at: 12, date: 'Goldwane 13', mv: { trust: 2 }, held: false, why: 'handed back the coin' },
  { at: 11, date: 'Goldwane 11', mv: { affection: 5, tension: -4 }, held: false },
  { at: 10, date: 'Goldwane 9', ask: { affection: 8 }, held: true, note: 'she held back' },
] };
// npc.next: npc-meters-queries.js:47-77 (ladderView).
const NEXT = { rank: 'Acquaintance', next: { name: 'Friend', needs: [
  { meter: 'trust', label: 'Trust', value: 22, at: 30, below: false, met: false },
  { meter: 'affection', label: 'Affection', value: 9, at: 5, below: false, met: true },
], milestone: { name: 'a danger faced together', met: false }, held: false }, risk: null, text: 'Next: Friend' };
// npc.cast row: npc-meters-queries.js:176-203, notes from notesView :81-104.
const CAST = { key: 'sister temiwa', name: 'Sister Temiwa', present: true, mood: { word: 'hopeful' },
  opened: [{ id: 's1', title: 'Same orphanage as Torka', rule: 'Trust 15', text: 'Opened · Trust 15' }],
  locked: [{ id: 's2', event: false, opens: 'Opens at Trust 40', text: 'Hidden note · opens at Trust 40' }, { id: 's3', event: true, opens: 'Opens with the story', text: 'Hidden note · opens with the story' }] };
const AWAY = { people: [{ key: 'sister temiwa', name: 'Sister Temiwa', here: true, newsAgo: '' }] };
const ALL = { dossier: DOSSIER, meters: METERS, next: NEXT, cast: CAST, portrait: 'https://example.invalid/t.png', away: AWAY, party: [{ id: 'torka', name: 'Torka' }] };

describe('selectDossier', () => {
  it('builds the page and matches DOSSIER_SHAPE', () => {
    const vm = selectDossier(ALL);
    assert.deepEqual(checkShape(vm, DOSSIER_SHAPE), []);
    assert.equal(vm.id, 'np_1');
    assert.equal(vm.idLine, 'Human · female · 26');
    assert.equal(vm.life, 'alive');
    assert.equal(vm.genderUnknown, false);
    assert.equal(vm.following, true);
    assert.equal(vm.inParty, false);
    assert.equal(vm.portrait, 'https://example.invalid/t.png');
    assert.deepEqual(vm.meters, { trust: 22, affection: 9, desire: 0, tension: -4 });
  });

  it('reads the ladder into stage, listing only the unmet needs', () => {
    assert.deepEqual(selectDossier(ALL).stage, { now: 'Acquaintance', next: 'Friend', needs: 'Trust 30 and a danger faced together' });
    assert.equal(selectDossier({ dossier: DOSSIER }).stage, null);
  });

  it('turns recent rows into one change per meter, marking held rows', () => {
    const { changes } = selectDossier(ALL);
    assert.deepEqual(changes.map(c => [c.date, c.meter, c.delta, c.heldBack]), [
      ['Goldwane 13', 'trust', 2, false], ['Goldwane 11', 'affection', 5, false], ['Goldwane 11', 'tension', -4, false], ['Goldwane 9', 'affection', 8, true],
    ]);
    assert.equal(changes[0].why, 'handed back the coin');
    assert.equal(changes[3].why, 'she held back');
    assert.deepEqual(selectDossier({ dossier: DOSSIER }).changes, []);
  });

  it('gives Now for a present person, with wearing and thought as gaps, and Last seen for an away one', () => {
    assert.deepEqual(selectDossier(ALL).now, { where: 'by the notice board', doing: 'Waiting for the clerk', wearing: null, thought: null });
    const away = selectDossier({ dossier: { ...DOSSIER, present: false, followed: true }, away: { people: [{ name: 'Sister Temiwa', newsAgo: 'yesterday' }] } });
    assert.deepEqual(away.now, { lastPlace: 'by the notice board', lastSeen: 'yesterday', said: null }, 'the away view has no place: the stored location');
    assert.equal(away.following, true);
  });

  it('a person the scene list names has the live Now block even when not flagged present; being stored at the place is not enough', () => {
    const vm = selectDossier({ dossier: { ...DOSSIER, present: false }, place: 'By the Notice Board', present: ['Sister Temiwa'] });
    assert.deepEqual(vm.now, { where: 'by the notice board', doing: 'Waiting for the clerk', wearing: null, thought: null });
    assert.equal('lastPlace' in selectDossier({ dossier: { ...DOSSIER, present: false }, place: 'By the Notice Board' }).now, true);
  });

  it('reads Following from the store flag alone, not from the people away', () => {
    const { followed: _f, ...plain } = DOSSIER;
    assert.equal(selectDossier({ dossier: plain, away: AWAY }).following, false);
    assert.equal(selectDossier({ dossier: DOSSIER }).following, true);
  });

  it('links a tie to a stored person and brings their portrait; a stranger stays plain text', () => {
    const people = [{ id: 'npc_torka', name: 'Torka', aliases: ['The Sellsword'], portrait: '/user/files/torka.webp' }, { id: 'npc_x', name: 'Nobody', aliases: [], portrait: null }];
    const vm = selectDossier({ ...ALL, people });
    assert.deepEqual(vm.ties, [{ personId: 'npc_torka', name: 'Torka', line: 'childhood friend · Tem to her', portrait: '/user/files/torka.webp' }, { personId: null, name: 'The Harbour Master', line: '' }]);
    assert.deepEqual(checkShape(vm, DOSSIER_SHAPE), []);
    const viaAlias = selectDossier({ dossier: { ...DOSSIER, keyRelationships: ['the sellsword — hired blade'] }, people });
    assert.equal(viaAlias.ties[0].personId, 'npc_torka');
    const noPortrait = selectDossier({ dossier: { ...DOSSIER, keyRelationships: ['Nobody — a name'] }, people });
    assert.equal('portrait' in noPortrait.ties[0], false);
  });

  it('fills Likes from the dossier likes list or its Likes custom field, and leaves the key out with neither', () => {
    assert.equal('likes' in selectDossier(ALL).profile, false);
    assert.deepEqual(selectDossier({ dossier: { ...DOSSIER, likes: ['plain bread', ' sea songs ', ''] } }).profile.likes, ['plain bread', 'sea songs']);
    const custom = selectDossier({ dossier: { ...DOSSIER, customFields: { Likes: 'plain bread; sea songs\nrain' } } });
    assert.deepEqual(custom.profile.likes, ['plain bread', 'sea songs', 'rain']);
    assert.deepEqual(checkShape(custom, DOSSIER_SHAPE), []);
  });

  it('keeps scene null (hiding has no source) and mood from the dossier, else the cast row', () => {
    const vm = selectDossier(ALL);
    assert.equal(vm.scene, null);
    assert.equal(vm.mood, 'wary hope');
    assert.equal(selectDossier({ dossier: { ...DOSSIER, mood: '' }, cast: CAST }).mood, 'hopeful');
  });

  it('maps NPC State mood numbers to moodBars (tile rows first, else the cast row), absent without them', () => {
    const tile = { title: 'Mood', text: 'wary hope', known: true, rows: [{ key: 'v', label: 'Feeling', value: -2, change: 0 }, { key: 'a', label: 'Energy', value: 1, change: 0 }, { key: 'd', label: 'Control', value: 3, change: 0 }] };
    const vm = selectDossier({ ...ALL, moodTile: tile });
    assert.deepEqual(vm.moodBars, { feeling: -2, energy: 1, control: 3 });
    assert.deepEqual(checkShape(vm, DOSSIER_SHAPE), []);
    const fromCast = selectDossier({ dossier: DOSSIER, cast: { ...CAST, mood: { word: 'hopeful', valence: 1, energy: -1, control: 0 } } });
    assert.deepEqual(fromCast.moodBars, { feeling: 1, energy: -1, control: 0 });
    assert.equal('moodBars' in selectDossier(ALL), false);
    assert.equal('moodBars' in selectDossier({ ...ALL, moodTile: { ...tile, known: false } }), false);
    assert.equal('moodBars' in selectDossier({ ...ALL, moodTile: { ...tile, rows: [{ key: 'v', value: 5 }, tile.rows[1], tile.rows[2]] } }), false);
  });

  it('an opened note shows its text, and its title only when it has one of its own (28 Nov: an untitled pack note read "A hidden note")', () => {
    const cast = { ...CAST, opened: [
      { id: 's1', title: 'A hidden note', rule: 'with the story', text: 'Opened · with the story', body: 'She is the seventh child.', untitled: true },
      { id: 's4', title: 'Her past', rule: 'Trust 15', text: 'Opened · Trust 15', body: 'Raised by the guild.' },
    ] };
    const vm = selectDossier({ ...ALL, cast });
    assert.deepEqual(checkShape(vm, DOSSIER_SHAPE), []);
    assert.deepEqual(vm.secrets.items.filter(item => item.open), [
      { open: true, title: null, rule: 'Opened · with the story', text: 'She is the seventh child.' },
      { open: true, title: 'Her past', rule: 'Opened · Trust 15', text: 'Raised by the guild.' },
    ]);
  });

  it('parses ties, past, secrets and the profile with merged habits', () => {
    const vm = selectDossier(ALL);
    assert.deepEqual(vm.ties, [{ personId: null, name: 'Torka', line: 'childhood friend · Tem to her' }, { personId: null, name: 'The Harbour Master', line: '' }]);
    // (stored oldest first; the dossier shows the newest first; no stamps, so no dates)
    assert.deepEqual(vm.past, [{ date: '', text: 'Met at the Guild Office.', dayRef: null }, { date: '', text: 'Handed back the offering coin.', dayRef: null }]);
    assert.deepEqual(vm.secrets, { opened: 1, total: 3, items: [
      { open: true, title: 'Same orphanage as Torka', rule: 'Opened · Trust 15', text: null },
      { open: false, title: null, rule: 'Opens at Trust 40', text: null },
      { open: false, title: null, rule: 'Opens with the story', text: null },
    ] });
    assert.equal(vm.profile.aliases, 'Tem');
    assert.equal(vm.profile.home, 'Bluewatch chapel');
    assert.equal(vm.profile.looks, 'Tall, dark hair under a white veil.');
    assert.deepEqual(vm.profile.habits, ['Folds her hands before answering', 'Checks the door']);
  });

  it('flags an unknown gender (the hero words it once, beside the id line)', () => {
    const vm = selectDossier({ dossier: { id: 'np_9', name: 'Dren', species: 'Human', gender: '' } });
    assert.equal(vm.genderUnknown, true);
    assert.equal(vm.idLine, 'Human');
    assert.equal(vm.profile.gender, null);
    assert.deepEqual(checkShape(vm, DOSSIER_SHAPE), []);
  });

  it('gives deceased people a Death card with empty when and where, presumed only when inferred, and no death otherwise', () => {
    const dead = selectDossier({ dossier: { ...DOSSIER, lifeState: 'deceased', present: true } });
    assert.equal(dead.life, 'deceased');
    assert.deepEqual(dead.death, { how: '', when: '', where: null, certainty: 'confirmed', referenceLine: '' });
    assert.equal('lastPlace' in dead.now, true, 'a dead person is never "here"');
    const presumed = selectDossier({ dossier: { ...DOSSIER, lifeState: 'deceased', lifeStateCertainty: 'inferred', lifeStateReason: 'Swept off the ford' } });
    assert.equal(presumed.life, 'presumed');
    assert.equal(presumed.death.certainty, 'presumed');
    assert.equal(presumed.death.how, 'Swept off the ford');
    assert.deepEqual(checkShape(presumed, DOSSIER_SHAPE), []);
    assert.equal(selectDossier(ALL).death, null);
  });

  it('returns null when npc.dossier gave no answer and zero meters without any', () => {
    assert.equal(selectDossier({}), null);
    assert.equal(selectDossier(), null);
    assert.equal(selectDossier({ dossier: null }), null);
    const bare = selectDossier({ dossier: { name: 'Nobody' } });
    assert.deepEqual(bare.meters, { trust: 0, affection: 0, desire: 0, tension: 0 });
    assert.equal(bare.id, 'nobody');
    assert.deepEqual(checkShape(bare, DOSSIER_SHAPE), []);
  });

  it('leaves the harness-only tie portraits and profile likes out until there is a data source (owner question)', () => {
    const vm = selectDossier(ALL);
    assert.equal(vm.ties.length > 0, true);
    assert.deepEqual(vm.ties.filter(t => 'portrait' in t), []);
    assert.equal('likes' in vm.profile, false);
  });
});

describe('evidence message tags', () => {
  it('shows a stored quote\'s leading [mN] as #N in changes and memories', () => {
    const view = selectDossier({
      dossier: { name: 'Mara', memories: ['[m12] she laughed'] },
      meters: { recent: [{ date: 'Day 1', mv: { trust: 1 }, why: '[m9] she shared the map' }] },
    });
    assert.equal(view.changes[0].why, '#9 — she shared the map');
    assert.equal(view.past[0].text, '#12 — she laughed');
  });
});

describe('selectDossier: Add to party', () => {
  const JOIN = { name: 'Sister Temiwa', soul: 1, best: '', card: { tone: 'accent', icon: 'x', title: 'Sister Temiwa joins the party', rows: [{ icon: 'i', text: 'Level 5' }], actions: [
    { id: 'add', label: 'Add to party', primary: true, command: 'dm.join', payload: { name: 'Sister Temiwa', soul: 1, best: '' } },
    { id: 'edit', label: 'Edit first', open: 'story-block/new-character', payload: { name: 'Sister Temiwa', soul: 1, best: '' } },
    { id: 'no', label: 'No', command: 'rpg.joinNo', payload: { name: 'Sister Temiwa' } }] } };
  it('carries the engine card (title, rows, buttons with their payloads) and matches the shape', () => {
    const vm = selectDossier({ ...ALL, join: JOIN });
    assert.deepEqual(checkShape(vm, DOSSIER_SHAPE), []);
    assert.equal(vm.partyAdd.title, 'Sister Temiwa joins the party');
    assert.deepEqual(vm.partyAdd.rows, [{ text: 'Level 5' }]);
    assert.deepEqual(vm.partyAdd.actions.map(a => [a.id, a.command ?? a.open]), [['add', 'dm.join'], ['edit', 'story-block/new-character'], ['no', 'rpg.joinNo']]);
  });
  it('is null without an engine card (RPG off, You, no room), for someone in the party and for the dead', () => {
    assert.equal(selectDossier(ALL).partyAdd, null);
    assert.equal(selectDossier({ ...ALL, join: null }).partyAdd, null);
    assert.equal(selectDossier({ ...ALL, join: JOIN, party: [{ id: 'x', name: 'Sister Temiwa' }] }).partyAdd, null);
    assert.equal(selectDossier({ ...ALL, join: JOIN, dossier: { ...DOSSIER, lifeState: 'deceased' } }).partyAdd, null);
  });
});

describe('selectDossier: what the dossier library orders by', () => {
  const rows = dormant => [{ id: 'np_1', name: 'Sister Temiwa', dormant }];
  const away = { ...DOSSIER, present: false, followed: false, lastSeenTurn: 7 };
  it('carries here, dormant (from the person\'s list row) and the last seen number, and matches the shape', () => {
    const vm = selectDossier({ dossier: away, party: [], people: rows(true) });
    assert.deepEqual(checkShape(vm, DOSSIER_SHAPE), []);
    assert.deepEqual([vm.here, vm.dormant, vm.seenTurn], [false, true, 7]);
    assert.equal(selectDossier({ dossier: away, people: rows(false) }).dormant, false);
    assert.equal('seenTurn' in selectDossier(ALL), false);
  });
  it('never calls someone here, in the party or dead "not seen lately"', () => {
    const here = selectDossier({ dossier: { ...away, present: true }, people: rows(true) });
    assert.deepEqual([here.here, here.dormant], [true, false]);
    assert.equal(selectDossier({ dossier: away, party: [{ name: 'Sister Temiwa' }], people: rows(true) }).dormant, false);
    assert.equal(selectDossier({ dossier: { ...away, lifeState: 'deceased' }, people: rows(true) }).dormant, false);
  });
});
