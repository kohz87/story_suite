// The chat surfaces (ui/chat/chat-surfaces.js): one block under every story reply, each with its own data; only the newest has the closed card and
// the action line; a picked tab outlives a redraw until a new reply comes; the folds are kept per user; the modules' cards sit below the head block.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../helpers/dom.js';
import { latestReplyOf, drawnReplies, createChatSurfaces } from '../../../ui/chat/chat-surfaces.js';
import { fixture } from '../../../ui/fixtures/index.js';
import { createCardPanels } from '../../../ui/chat/card-panels.js';

// SillyTavern's chat: one .mes per message (mesid its index), the reply column .mes_block inside.
function chat(doc, kinds = ['reply', 'user', 'reply', 'user', 'reply']) {
  const messages = doc.createElement('div');
  const msgs = kinds.map((k, i) => {
    const mes = doc.createElement('div');
    mes.className = k === 'user' ? 'mes user' : 'mes';
    mes.setAttribute('mesid', String(i));
    const block = doc.createElement('div');
    block.className = 'mes_block';
    mes.appendChild(block);
    messages.appendChild(mes);
    return mes;
  });
  doc.body.appendChild(messages);
  return { messages, msgs };
}
const cardIn = mes => mes.querySelector('.rframe');
const vmOf = (opts = 'default') => { const vm = fixture(opts).chat; vm.replies[0].index = 2; vm.replies[1].index = 4; vm.head.index = 4; return vm; };
const folds = el => el.querySelectorAll('.rfold').map(section => `${section.dataset.section}${section.classList.contains('open') ? '+' : ''}`);
const tabOn = el => el.querySelectorAll('.tb.on').map(tab => tab.dataset.tab);

test('latestReplyOf and drawnReplies skip the reader\'s messages', () => {
  const doc = installFakeDom();
  const { messages, msgs } = chat(doc, ['reply', 'user', 'reply', 'user']);
  assert.equal(latestReplyOf(messages), msgs[2]);
  assert.deepEqual(drawnReplies(messages), [0, 2]);
  assert.deepEqual(drawnReplies(null), []);
  assert.equal(latestReplyOf(null), null);
});

test('one block under each reply with its own data; none under the reader\'s messages; only the newest has the card and the action line', () => {
  const doc = installFakeDom();
  const { messages, msgs } = chat(doc);
  createChatSurfaces({ messagesEl: messages }).refresh(vmOf());
  assert.equal(cardIn(msgs[0]), null, 'no block asked for the greeting');
  assert.equal(cardIn(msgs[1]) ?? cardIn(msgs[3]), null);
  const older = cardIn(msgs[2]);
  const newest = cardIn(msgs[4]);
  assert.equal(older.dataset.reply, '2');
  assert.equal(newest.dataset.reply, '4');
  assert.match(older.textContent, /Persuade 12 · success/u, 'the older reply keeps its own roll');
  assert.match(newest.textContent, /Archery 17 · success/u);
  assert.equal(older.querySelectorAll('.ccard').length + older.querySelectorAll('.cnr').length + older.querySelectorAll('.ssrc-acts').length, 0);
  assert.equal(newest.querySelectorAll('.ccard').length, 1);
  assert.equal(newest.querySelectorAll('.ssrc-acts').length, 1);
  assert.equal(newest.querySelector('.ctabs'), null, 'the tab row waits for a tap');
  assert.deepEqual(folds(older), ['rolls', 'changes']);
  assert.deepEqual(folds(newest), ['rolls', 'changes', 'next+']);
  assert.equal(msgs[4].querySelector('.mes_block').querySelectorAll('.rframe').length, 1);
});

test('a tap on the card opens the part the reply touched; the picked tab outlives a redraw; a new reply shuts the row', () => {
  const doc = installFakeDom();
  const { messages, msgs } = chat(doc, ['reply', 'user', 'reply', 'user', 'reply', 'user', 'reply']);
  const surfaces = createChatSurfaces({ messagesEl: messages, panels: { sig: () => '', node: tab => `panel ${tab}` } });
  const vm = () => { const out = vmOf(); out.replies[1].changes = [{ glyph: 'coin', line: '+2 gold', detail: null, applied: true, assist: false }]; return out; };
  surfaces.refresh(vm());
  cardIn(msgs[4]).querySelector('.cc-you').click();
  assert.deepEqual(tabOn(cardIn(msgs[4])), ['bag']);
  assert.equal(cardIn(msgs[4]).querySelector('.tp').textContent, 'panel bag');
  cardIn(msgs[4]).querySelector('[data-tab="here"]').click();
  surfaces.refresh(vm());
  assert.deepEqual(tabOn(cardIn(msgs[4])), ['here'], 'kept across a redraw');
  cardIn(msgs[4]).querySelector('.cc-you').click();
  assert.equal(cardIn(msgs[4]).querySelector('.ctabs'), null, 'a second tap on the card shuts the row');
  cardIn(msgs[4]).querySelector('.cc-you').click();
  const next = vm();
  next.replies.push({ ...structuredClone(next.replies[1]), index: 6 });
  delete next.replies[1].closed;
  next.head.index = 6;
  surfaces.refresh(next);
  assert.equal(cardIn(msgs[4]).querySelector('.ccard'), null, 'the older reply loses its card');
  assert.equal(cardIn(msgs[6]).querySelector('.ctabs'), null, 'a new reply: its row is shut');
});

test('a tab\'s panel is drawn again when what it shows changes', () => {
  const doc = installFakeDom();
  const { messages, msgs } = chat(doc);
  let seen = 'one';
  const surfaces = createChatSurfaces({ messagesEl: messages, panels: { sig: () => seen, node: () => seen } });
  surfaces.refresh(vmOf());
  cardIn(msgs[4]).querySelector('.cc-you').click();
  seen = 'two';
  surfaces.refresh(vmOf());
  assert.equal(cardIn(msgs[4]).querySelector('.tp').textContent, 'two');
});

// A suite port with two people here, as the Here selector answers.
const herePort = () => ({
  view: tab => (tab === 'here' ? { people: [{ personId: 'np_rorke', name: 'Rorke', thought: 'Rorke will ask.' }, { personId: 'np_pella', name: 'Pella', travelling: true }], arrived: [] } : tab === 'party' ? { members: [] } : null),
  command: () => ({ ok: true }),
});

test('the card\'s Here tab is the suite\'s Here view: portrait cards, travelling first, and a tap opens the person', () => {
  const doc = installFakeDom();
  const { messages, msgs } = chat(doc);
  const opened = [];
  const panels = createCardPanels({ port: herePort(), doc, onOpenPerson: id => opened.push(id) });
  createChatSurfaces({ messagesEl: messages, panels }).refresh(vmOf());
  cardIn(msgs[4]).querySelector('.cc-you').click();
  if (!tabOn(cardIn(msgs[4])).includes('here')) cardIn(msgs[4]).querySelector('.tb[data-tab="here"]').click();
  const cards = cardIn(msgs[4]).querySelector('.tp').querySelectorAll('.here-card');
  assert.deepEqual(cards.map(card => card.dataset.personId), ['np_pella', 'np_rorke']);
  assert.match(cardIn(msgs[4]).querySelector('.tp').textContent, /Rorke will ask/u);
  cards[1].click();
  assert.deepEqual(opened, ['np_rorke']);
});

test('a tap on a face in the card\'s top row opens Here on that person, once for each tap', () => {
  const doc = installFakeDom();
  const { messages, msgs } = chat(doc);
  const asked = [];
  const panels = { sig: () => '', node: (tab, takeFace) => `${tab}:${takeFace?.() ?? '-'}` };
  const surfaces = createChatSurfaces({ messagesEl: messages, panels });
  const vm = vmOf();
  vm.replies[1].closed.faces = [{ personId: 'np_pella', name: 'Pella', portrait: null }];
  surfaces.refresh(vm);
  const tap = () => { cardIn(msgs[4]).querySelector('.cc-face').click(); asked.push(cardIn(msgs[4]).querySelector('.tp').textContent); };
  tap();
  assert.deepEqual(tabOn(cardIn(msgs[4])), ['here']);
  tap();
  assert.deepEqual(asked, ['here:np_pella', 'here:np_pella']);
  // a redraw for new data does not jump back to the face
  const next = vmOf();
  next.replies[1].closed.faces = [{ personId: 'np_pella', name: 'Pella', portrait: null }];
  next.replies[1].choices = ['Wait'];
  surfaces.refresh(next);
  assert.equal(cardIn(msgs[4]).querySelector('.tp').textContent, 'here:-');
});

test('a fold is kept per user: a tap changes every reply\'s section and the store, and a new view opens the same way', () => {
  const doc = installFakeDom();
  const { messages, msgs } = chat(doc);
  const kept = new Map();
  const prefs = { getFold: (key, fallback) => (kept.has(key) ? kept.get(key) : fallback), setFold: (key, value) => kept.set(key, value) };
  createChatSurfaces({ messagesEl: messages, prefs }).refresh(vmOf());
  cardIn(msgs[4]).querySelector('[data-fold="rolls"]').click();
  assert.deepEqual(folds(cardIn(msgs[4])), ['rolls+', 'changes', 'next+']);
  assert.deepEqual(folds(cardIn(msgs[2])), ['rolls+', 'changes'], 'the older reply opens the same way');
  assert.deepEqual([...kept], [['reply.rolls', false]]);
  const again = chat(installFakeDom());
  createChatSurfaces({ messagesEl: again.messages, prefs }).refresh(vmOf());
  assert.deepEqual(folds(cardIn(again.msgs[2])), ['rolls+', 'changes']);
});

test('the buttons reach their handlers with their reply: the game screen, Edit and Re-read, and a choice', () => {
  const doc = installFakeDom();
  const { messages, msgs } = chat(doc);
  const calls = [];
  createChatSurfaces({ messagesEl: messages, handlers: { onOpenSuite: tab => calls.push(['suite', tab]), onEdit: index => calls.push(['edit', index]), onRereadAt: index => calls.push(['reread', index]), onChoice: text => calls.push(['choice', text]) } }).refresh(vmOf());
  cardIn(msgs[4]).querySelector('.cnr').click();
  cardIn(msgs[2]).querySelector('[data-fold="changes"]').click();
  cardIn(msgs[2]).querySelector('[data-act="edit"]').click();
  cardIn(msgs[2]).querySelector('[data-act="reread"]').click();
  const choice = cardIn(msgs[4]).querySelector('.cho');
  choice.click();
  assert.deepEqual(calls, [['suite', 'game'], ['edit', 2], ['reread', 2], ['choice', choice.textContent]]);
});

test('a swipe redraws that reply\'s block with its new data; a delete takes its block away; an unchanged one is left as it is', () => {
  const doc = installFakeDom();
  const { messages, msgs } = chat(doc);
  const surfaces = createChatSurfaces({ messagesEl: messages });
  surfaces.refresh(vmOf());
  const older = cardIn(msgs[2]);
  const swiped = vmOf();
  swiped.replies[1].closed.place = 'The swiped place';
  surfaces.refresh(swiped);
  assert.equal(cardIn(msgs[2]), older, 'the older block did not change: the same element');
  assert.match(cardIn(msgs[4]).textContent, /The swiped place/u);
  const deleted = vmOf();
  deleted.replies.splice(0, 1);
  surfaces.refresh(deleted);
  assert.equal(cardIn(msgs[2]), null);
  surfaces.clear();
  assert.equal(cardIn(msgs[4]), null);
});

test('the modules\' cards go under the head reply, below its card', () => {
  const doc = installFakeDom();
  const { messages, msgs } = chat(doc);
  const vm = vmOf();
  vm.replyCards = { index: 4, list: [{ key: 'join', card: { tone: 'accent', title: 'Mara asks to join', text: '', rows: [], actions: [] } }] };
  createChatSurfaces({ messagesEl: messages }).refresh(vm);
  const kids = msgs[4].querySelector('.mes_block').children;
  assert.deepEqual(kids.map(el => (el.dataset.reply ? 'card' : el.dataset.ssCards ? 'cards' : 'other')), ['card', 'cards']);
});

test('nothing to show (no replies, no view) draws nothing', () => {
  const doc = installFakeDom();
  const { messages } = chat(doc);
  const surfaces = createChatSurfaces({ messagesEl: messages });
  surfaces.refresh(null);
  surfaces.refresh(fixture('empty').chat);
  assert.equal(messages.querySelectorAll('.rframe').length, 0);
  createChatSurfaces({}).refresh(vmOf());
});
