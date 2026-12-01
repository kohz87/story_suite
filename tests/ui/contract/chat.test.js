import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkShape } from '../../../ui/contract/shapes.js';
import { CHAT_SHAPE } from '../../../ui/contract/chat.js';

function makeChatVm() {
  return {
    replies: [
      {
        index: 3,
        rolls: [{ who: 'Rav', what: 'Persuade', difficulty: 'vs 10', die: 12, parts: [{ label: 'rank', amount: 1 }], total: 13, band: 'success', tone: 'good', word: 'success', line: 'Persuade 13 · success', against: 'vs 10', sum: 'd20 12 + 1 rank =', note: null }],
        changes: [{ glyph: 'heart', line: 'Sister Temiwa: Trust +2', detail: null, applied: true, assist: false }],
        chatter: [{ name: 'Oyla', text: 'Not again.' }],
        here: [{ personId: 'temiwa', name: 'Sister Temiwa', portrait: 'img/temiwa.webp', meters: { trust: 22, affection: 9, desire: 0, tension: -4 } }],
        choices: ['Wait'],
        closed: { date: 'Goldwane 13', time: '9:30 am', place: 'Guild Office, Bluewatch', weather: 'cold drizzle', faces: [{ personId: 'temiwa', name: 'Sister Temiwa', portrait: null }], you: { name: 'Rav', portrait: null, rank: null }, purse: '3 gold', tags: [{ tone: 'blue', text: 'tired' }] },
      },
    ],
    head: { index: 3, actions: { fight: false, loot: [], points: null, overdue: { n: 1, names: ['the bill'] }, joins: [], offers: 0, unrecorded: false } },
    replyMenu: {
      at: 'Goldwane 13, 9:30 am',
      lines: [
        {
          glyph: 'heart',
          line: 'Sister Temiwa: Trust +2',
          detail: 'you handed back the offering coin she dropped',
          applied: true,
          assist: false,
        },
        {
          glyph: 'clock',
          line: 'Time 9:10 → 9:30 am',
          detail: null,
          applied: true,
          assist: false,
        },
      ],
      repaired: false,
      counts: { changes: 10, heldBack: 1, notApplied: 0 },
      stateThen: { place: 'Guild Office, Bluewatch', weather: 'cold drizzle' },
    },
  };
}

describe('CHAT_SHAPE', () => {
  it('accepts a valid chat view-model, no head and no sheet', () => {
    const vm = makeChatVm();
    assert.deepEqual(checkShape(vm, CHAT_SHAPE), []);
    vm.head = null;
    vm.replyMenu = null;
    vm.replies = [];
    assert.deepEqual(checkShape(vm, CHAT_SHAPE), []);
  });

  it('rejects a bad roll band, a non-boolean fight and a missing sheet place', () => {
    const vm = makeChatVm();
    vm.replies[0].rolls[0].band = 'lucky';
    vm.head.actions.fight = 'no';
    delete vm.replyMenu.stateThen.place;
    const errors = checkShape(vm, CHAT_SHAPE);
    assert.equal(errors.length, 3);
    assert.match(errors.join('\n'), /replies\[0\]\.rolls\[0\]\.band/u);
    assert.match(errors.join('\n'), /head\.actions\.fight: expected boolean, got string/u);
    assert.match(errors.join('\n'), /replyMenu\.stateThen\.place: expected string, got undefined/u);
  });
});
