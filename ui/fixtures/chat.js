// The chat view's fixture: two replies (an older one and the newest, with its closed card), the newest's action line and the ✦ sheets.
import { MOMENT } from './moment.js';
import { rollsOf } from '../select/rolls.js';

const ROLLS = [{ who: 'Astra', skill: 'Archery', difficulty: 'hard (14)', die: 13, parts: [{ label: 'rank', amount: 3 }, { label: 'fine bow', amount: 1 }], total: 17, band: 'success', note: 'practice +3 · Archery 65 / 100' }];
const CHATTER = [{ name: 'Torka', text: 'Two gold out of the box before noon. Rorke will ask.' }, { name: 'Brann', text: 'She has the letter. Good.' }];

/** The chat view-model for fixture `opts` (empty, fightOpen, rpg, notApplied), from the shared moment's here list and change lines. */
export function buildChat(opts, hereList, changes) {
  const scene = opts.fightOpen ? MOMENT.fightScene : MOMENT.scene;
  const notAppliedCount = changes.filter(c => !c.applied).length;
  const here = hereList.map(p => ({ personId: p.personId, name: p.name, portrait: p.portrait, meters: { ...p.meters } }));
  const lines = changes.map(c => ({ glyph: c.glyph, line: c.line, detail: c.detail, applied: c.applied, assist: false }));
  const older = {
    index: 1,
    rolls: rollsOf([{ who: 'Astra', skill: 'Persuade', difficulty: 'fair (10)', die: 12, parts: [], total: 12, band: 'success' }]),
    changes: MOMENT.priorReplyMenu.lines.map(l => ({ ...l })),
    chatter: CHATTER.slice(0, 1),
    here: here.slice(0, 2),
    choices: [],
  };
  const newest = {
    index: 3,
    rolls: opts.empty ? [] : rollsOf(ROLLS),
    changes: lines,
    chatter: opts.empty ? [] : CHATTER.map(row => ({ ...row })),
    here,
    choices: opts.empty ? [] : [...(opts.fightOpen ? MOMENT.fightChoices : MOMENT.choices)],
    closed: {
      date: scene.date,
      time: scene.time,
      place: opts.fightOpen ? scene.shortPlace : scene.place,
      weather: opts.fightOpen ? scene.weather : 'cold drizzle',
      faces: here.map(p => ({ personId: p.personId, name: p.name, portrait: p.portrait })),
      you: { name: MOMENT.you.name ?? 'Astra', portrait: MOMENT.you.portrait ?? null, rank: opts.rpg ? 'F-rank · Bluewatch Guild' : null },
      purse: '1 gold 2 silver',
      tags: [{ tone: 'amber', text: 'tired' }, { tone: 'blue', text: 'left boot soaked' }],
    },
  };
  const newestMenu = {
    at: `${scene.date}, ${scene.time}`,
    lines,
    repaired: false,
    counts: { changes: changes.length, heldBack: changes.filter(c => c.heldBack).length, notApplied: notAppliedCount },
    stateThen: { place: opts.fightOpen ? scene.shortPlace : scene.place, weather: opts.fightOpen ? scene.weather : 'cold drizzle' },
  };
  return {
    replies: opts.empty ? [] : [older, newest],
    head: {
      index: 3,
      actions: {
        fight: opts.fightOpen === true,
        loot: [],
        points: opts.rpg && !opts.empty ? { n: 1, who: ['Astra'] } : null,
        overdue: opts.empty ? null : { n: 1, names: ['Brann’s smith bill'] },
        joins: [],
        offers: 0,
        unrecorded: false,
      },
    },
    replyMenu: structuredClone(newestMenu),
    // The ✦ sheets by reply (not a view key: the sheet tests' replies): 0 an older reply, 1 one with a repair to discard, 2 the newest.
    replyMenus: {
      0: structuredClone(MOMENT.priorReplyMenu),
      1: { at: 'Goldwane 13, 9:20 am', lines: [{ glyph: 'item', line: '+1 Rope', detail: null, applied: true, assist: true }, { glyph: 'coin', line: '−5', detail: null, applied: true, assist: true }], repaired: true, counts: { changes: 2, heldBack: 0, notApplied: 0 }, stateThen: { place: 'Guild Office, Bluewatch', weather: 'cold drizzle' } },
      2: structuredClone(newestMenu),
    },
  };
}
