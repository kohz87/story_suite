// Settings › Packs: the world pack's "Make a card from this pack" row: off with its reason, the question when the name is taken (make
// another or cancel), the result line, and no row for a game pack.
import test from 'node:test';
import assert from 'node:assert/strict';
import { store, world, game } from './packs-v4-helpers.js';
import { pairingView, ownView } from '../../../packs/index-parts/page-queries.js';
import { selectPacks } from '../../../ui/select/packs.js';
import { packsCommand } from '../../../ui/port/packs.js';
import { fakeSettings } from '../../packs/helpers/fake-settings.js';
import { mountSettings } from './sections/mount.js';

const tick = () => new Promise(resolve => setImmediate(resolve));
const MAKE = 'Make a card from this pack';
const greeted = () => world({ content: { start: { date: { year: 611, month: 10, day: 1 }, greetings: [{ label: 'Dock', text: 'Gulls.' }] }, places: [{ id: 'dock', name: 'The Dock', x: 1, y: 1 }] } });

function mountCard(installed, { taken = [] } = {}) {
    const cards = [];
    const characters = { busy: () => false, names: async () => [...taken, ...cards.map(card => card.data.name)], importCard: async json => { cards.push(JSON.parse(json)); return 'a.png'; }, read: async () => cards.at(-1), refresh: async () => {} };
    const handle = { packs: installed, characters, lorebooks: { books: { refresh: async () => [] }, settings: fakeSettings() } };
    const view = () => ({ packs: selectPacks({ list: installed.list(), setup: [], pairing: pairingView(installed), own: ownView(installed) }), sections: [{ id: 'start', rows: [] }] });
    const sent = [];
    const mounted = mountSettings({ packs: view().packs }, {
        onView: name => (name === 'settings' ? view() : null),
        onChange: () => ({ ok: true }),
        onAction: (key, value) => { sent.push([key, value]); return packsCommand(handle, null, 'settings.action', { key, value }); },
    });
    return { ...mounted, sent, cards };
}
const row = el => el.querySelector('[data-card="ersveil"]');
const button = (el, label) => el.querySelectorAll('button').find(b => b.textContent === label);
const settled = async () => { for (let i = 0; i < 5; i += 1) await tick(); };

test('a world with greetings has the button; pressing it makes the card and says so; a game pack has no row', async () => {
    const { page, sent, cards } = mountCard(await store(greeted(), game('ersveil-game', 'Ersveil rules')));
    const el = page('packs');
    assert.equal(el.querySelectorAll('.pkcard').length, 1);
    assert.equal(button(row(el), MAKE).hasAttribute('disabled'), false);
    button(row(el), MAKE).click();
    await settled();
    assert.deepEqual(sent, [['packs.card.make', { id: 'ersveil', another: false }]]);
    assert.equal(cards.length, 1);
    assert.ok(page('packs').textContent.includes('Made the character Ersveil with 1 greeting.'));
});

test('without greetings the button is off and the row says why', async () => {
    const { page } = mountCard(await store(world()));
    const el = page('packs');
    assert.equal(button(row(el), MAKE).hasAttribute('disabled'), true);
    assert.ok(row(el).textContent.includes('Off: this pack has no greetings'));
});

test('a stored pack with errors keeps its row, off with that reason', () => {
    const view = selectPacks({ list: [{ id: 'bad', kind: 'world', name: 'Bad', version: '1.0.0', problem: 'content.start is wrong' }], setup: [], pairing: {}, own: {} });
    assert.deepEqual(view.v4.installed[0].card, { id: 'bad', on: false, note: 'Off: this pack has errors, so no card is made from it.' });
});

test('a taken name asks: Cancel makes nothing; "Make Ersveil (2)" makes another', async () => {
    const { page, sent, cards } = mountCard(await store(greeted()), { taken: ['Ersveil'] });
    button(row(page('packs')), MAKE).click();
    await settled();
    assert.ok(page('packs').textContent.includes('A character named Ersveil is already there'));
    assert.equal(cards.length, 0);
    button(page('packs'), 'Cancel').click();
    assert.equal(page('packs').textContent.includes('is already there'), false);
    assert.equal(sent.length, 1);
    button(row(page('packs')), MAKE).click();
    await settled();
    button(page('packs'), 'Make Ersveil (2)').click();
    await settled();
    assert.deepEqual(sent.at(-1), ['packs.card.make', { id: 'ersveil', another: true }]);
    assert.deepEqual(cards.map(card => card.data.name), ['Ersveil (2)']);
    assert.ok(page('packs').textContent.includes('Made the character Ersveil (2)'));
});
