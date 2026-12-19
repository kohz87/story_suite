// The People page's death questions (NPC State's death check): which stay open, and the block with Mark dead / Not dead at the top of the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { openDeathAsks } from '../../../ui/select/death-asks.js';
import { deathAsksBlock } from '../../../ui/game/people/death-asks-view.js';
import { buildPeoplePage } from '../../../ui/game/people/people-page.js';
import { ASKS_KEY } from '../../../modules/people/death-check/asks.js';
import { KEY } from '../../../core/persist.js';

const reply = sid => ({ mes: 'x', is_user: false, extra: { [KEY]: { v: 2, sid, ops: [], receipts: [], narrated: [] } } });

test('a question stays open while the person lives and its reply still stands (same record, found earlier after a middle delete); else it is gone', () => {
    const chat = [reply('r0'), reply('r1'), reply('r3')];   // (r2 was deleted: r3 moved from index 3 to 2)
    const ctx = () => ({ chat, chatMetadata: { [ASKS_KEY]: [
        { id: 'a', name: 'Hessa', index: 1, sid: 'r1' }, { id: 'b', name: 'Brelka', index: 2, sid: 'swiped' }, { id: 'c', name: 'Velt', index: 2, sid: 'r3' },
        { id: 'd', name: 'Gone', index: 9, sid: 'r9' }, { id: 'e', name: 'Nobody', index: 1, sid: 'r1' }, { id: 'f', name: 'Wat', index: 3, sid: 'r3' },
        { id: 'g', name: 'Kit', index: 1, sid: null },
    ] } });
    const list = [{ id: 'a', name: 'Hessa' }, { id: 'b', name: 'Old Brelka' }, { id: 'c', name: 'Sander Velt', lifeState: 'deceased' }, { id: 'd', name: 'Gone' }, { id: 'f', name: 'Wat' }, { id: 'g', name: 'Kit' }];
    assert.deepEqual(openDeathAsks(ctx, list), [{ personId: 'a', name: 'Hessa', index: 1 }, { personId: 'f', name: 'Wat', index: 2 }]);
    assert.deepEqual(openDeathAsks(() => null, list), []);
});

test('the block asks about each person and answers Mark dead or Not dead; none, or no way to answer, draws nothing', () => {
    installFakeDom();
    const answered = [];
    const block = deathAsksBlock([{ personId: 'a', name: 'Hessa', index: 373 }, { personId: 'b', name: 'Brelka', index: 373 }], (id, dead) => answered.push([id, dead]));
    assert.match(block.querySelector('[data-ask="a"] p').textContent, /^Did Hessa die\? Message #373 reads like it/);
    block.querySelector('[data-ask="a"] [data-answer="dead"]').click();
    block.querySelector('[data-ask="b"] [data-answer="alive"]').click();
    assert.deepEqual(answered, [['a', true], ['b', false]]);
    assert.equal(deathAsksBlock([], () => {}), null);
    assert.equal(deathAsksBlock([{ personId: 'a', name: 'Hessa', index: 1 }], null), null);
});

test('the People page shows the questions under its head, only with an answer to give', () => {
    installFakeDom();
    const vm = { here: [], elsewhere: [], deceased: [], deathAsks: [{ personId: 'a', name: 'Hessa', index: 3 }] };
    const page = buildPeoplePage(vm, { answerDeath: () => {} });
    assert.ok(page.querySelector('[data-note="death-asks"] [data-ask="a"]'));
    assert.equal(buildPeoplePage(vm, {}).querySelector('[data-note="death-asks"]'), null);
});
