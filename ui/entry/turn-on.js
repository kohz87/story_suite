// Mounts the new view on the Story Block port (styles, menu entry, the Extensions drawer, the cards under the replies, listeners) and returns the one function that removes it all.

import { mountSuite } from '../mount.js';
import { createSbPort } from '../port/sb-port.js';
import { addMenuEntry, chatPrefs } from '../port/st-chat.js';
import { userFolds } from '../port/user-folds.js';
import { createChatSurfaces, drawnReplies } from '../chat/chat-surfaces.js';
import { createCardPanels } from '../chat/card-panels.js';
import { createPrefs } from '../runtime/prefs.js';
import { runCardAction } from '../chat/reply-cards.js';
import { replyMenuButton, replySheet } from '../chat/reply-menu.js';
import { buildSelectors } from '../select/build.js';
import { liveOffer } from '../port/live-offer.js';
import { packs as livePacks, refreshLore } from '../../packs/index.js';
import { readCharacterLorebook, stCharacters, stLorebooks, stSettings } from '../../packs/st-adapter.js';
import { isCarrier } from '../../core/persist.js';
import { addDrawerButtons, DRAWER_ROW_ID } from './drawer-buttons.js';
import { frameCoalesced } from '../runtime/redraw.js';
import { attachScreens } from '../wizard/attach.js';
import { SUITE_VERSION } from '../../core/version.js';
import { pageHandles } from '../../modules/people/runtime/handles.js';
import { putChoice as putChoiceIn } from './put-choice.js';
import { openSetStart } from '../tabs/start/start-window.js';
import { bumpPersonaStamp } from '../select/persona-stamp.js';

const STYLES = ['base', 'shell', 'kit', 'card', 'now', 'chat', 'reply-card', 'reply-folds', 'bag', 'you-tab', 'trackers', 'bag-table', 'bag-text-edit', 'start-edit', 'scene', 'here', 'fold', 'people', 'dossier', 'dossier-sheet', 'dossier-story', 'dossier-boxes', 'dossier-text', 'dossier-map', 'world', 'world-view', 'map-window', 'journal', 'story', 'settings', 'prompts', 'game-screen', 'sheet-desk', 'skills-edit', 'game', 'game-pages', 'game-budget-bar', 'edit-window', 'model-calls'];
// The Packs page's handle: the same installed-packs store and lorebook reader the old Packs panel uses, and SillyTavern's World Info for a world pack's lorebook.
const PACKS_HANDLE = Object.freeze({ packs: livePacks, readLorebook: readCharacterLorebook, lore: { read: refreshLore }, lorebooks: { books: stLorebooks(), settings: stSettings() }, characters: stCharacters() });
const EVENTS = ['head', 'committed', 'turn', 'feature', 'offer'];
// SillyTavern events that move or redraw a reply's action bar (a swipe, a delete and an edit send none of the three before).
const ST_EVENTS = ['CHAT_CHANGED', 'MESSAGE_RECEIVED', 'MESSAGE_SENT', 'MESSAGE_SWIPED', 'MESSAGE_DELETED', 'MESSAGE_EDITED', 'PERSONA_CHANGED', 'PERSONA_RENAMED'];
// (a persona's picture replaced or a persona made over an old one: the picture is fetched again, then the surfaces redraw: owner, 20 Nov)
const PERSONA_PICTURE_EVENTS = ['PERSONA_UPDATED', 'PERSONA_CREATED'];

// The drawer's status line: the version and the modules that started.
const drawerStatus = sdk => { let names = []; try { names = [...new Set((sdk?.modules?.() ?? []).filter(module => !module.hidden).map(module => module.name))]; } catch { names = []; } return `Story Suite ${SUITE_VERSION} · ${names.join(', ')}`; };

// This device's store for the device preferences (Panel background, Developer tools, folds); none reachable keeps them in memory.
function deviceStorage(doc) {
  try { return doc.defaultView?.localStorage ?? globalThis.localStorage ?? null; } catch { return null; }
}

function addStyles(doc, base) {
  return STYLES.map(name => {
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = `${base}css/${name}.css`;
    link.setAttribute('data-ss-next', '1');
    doc.head.appendChild(link);
    return link;
  });
}

// Draws the new view and returns the one function that takes it all away again.
export function turnOn({ doc, base, ctx, StoryBlock }) {
  const links = addStyles(doc, base);
  const prefs = { chat: chatPrefs(ctx), device: userFolds(ctx) };
  const port = createSbPort({ sdk: StoryBlock.sdk, writes: StoryBlock.writes, tools: StoryBlock.tools, packs: PACKS_HANDLE, selectors: buildSelectors(ctx, StoryBlock.sdk, StoryBlock.tools, StoryBlock.cards), prefs, offer: liveOffer, screens: { open: (...args) => plugged?.open(...args) ?? false }, onError: (tab, error) => console.warn(`[Story Suite] the ${tab} view could not be built`, error), chat: ctx, generating: () => doc.body?.dataset?.generating === 'true' }); // (SillyTavern marks its page while it writes a reply)
  // One device store for the suite and the chat (each write keeps the whole map, so two stores would undo each other's folds).
  const folds = createPrefs({ port, storage: deviceStorage(doc) });
  const suite = mountSuite({ port, doc, host: doc.body, prefs: folds, theme: 'follow', look: () => StoryBlock.sdk?.settings?.() });
  // The screens plug-in modules declare (the port's `open` reaches them first: the page event is sent only for an id they do not own).
  const plugged = attachScreens({ doc, ctx, sdk: StoryBlock.sdk, suite, screens: StoryBlock.screens });
  const entry = addMenuEntry(doc, { label: 'Story Suite', onClick: () => suite.open('game') });
  const chatEl = () => doc.querySelector('#chat');
  const putChoice = text => putChoiceIn(doc, text); // (adds to the message box on its own line: put-choice.js)
  const openPersonOr = (id, name) => { if (!pageHandles.openPerson?.({ id, name })) suite.open('people'); }; // (the person's own page, the same opener NPC State's "open dossier" uses)
  // A refused Re-read (a reply with no story record, one being written) is said in SillyTavern's own notice.
  const rereadAt = async index => { const answer = await port.reread(index); if (answer?.ok === false && answer.message) doc.defaultView?.toastr?.warning?.(answer.message, 'Story Suite'); };
  // A reply's Edit is SillyTavern's own message edit.
  const editReply = index => chatEl()?.querySelector(`.mes[mesid="${index}"] .mes_edit`)?.click();
  // The greeting card's Set start: the window floats in the suite's layer; Save writes the greeting and the cards are drawn again.
  const setStart = () => {
    const model = port.view('startSetup');
    if (model) openSetStart({ doc, backStack: suite.backStack, lift: () => suite.lift() }, model, { onSave: line => port.command('greeting.setStart', { line, opened: model.opened }) });
  };
  const surfaces = createChatSurfaces({
    messagesEl: chatEl(),
    prefs: folds,
    panels: createCardPanels({ port, prefs: folds, backStack: suite.backStack, doc, onSuite: page => suite.open(page), openWindow: spec => suite.window(spec), lift: () => suite.lift(), onOpenPerson: openPersonOr }),
    handlers: {
      onEdit: editReply, onRereadAt: rereadAt,
      onCardAction: action => runCardAction(port, action), onReread: () => { const at = (ctx()?.chat ?? []).findLastIndex(isCarrier); if (at >= 0) rereadAt(at); },
      onOpenSuite: () => suite.open('game'), onOverdue: () => suite.open('story'), onOffers: () => suite.open('packs'), // (the pack offers are drawn on the Packs page)
      onOpenPerson: openPersonOr, onChoice: putChoice, onSetStart: setStart,
    },
  });
  // NPC State's "open this person's dossier" (a present card, the world's People list, its public openDossier) opens it here.
  const openPerson = ({ id, name } = {}) => suite.person([String(id ?? ''), String(name ?? '').trim().toLocaleLowerCase()]);
  pageHandles.openPerson = openPerson;
  let button = null;
  let sheet = null;
  const refresh = () => {
    addDrawerButtons(doc, { onSettings: () => suite.settings(), onOpen: () => suite.open('game'), title: `Story Suite ${SUITE_VERSION}`, status: drawerStatus(StoryBlock.sdk) });
    const vm = port.view('chat', { replies: drawnReplies(chatEl()) });
    surfaces.refresh(vm);
    // The head reply's own action bar (the reply the sheet is about), not the last message's: that may be the reader's.
    const at = (ctx()?.chat ?? []).findLastIndex(isCarrier);
    const bar = (at >= 0 ? doc.querySelector(`#chat .mes[mesid="${at}"] .extraMesButtons`) : null) ?? [...doc.querySelectorAll('#chat .mes .extraMesButtons')].pop() ?? null;
    if (!vm?.replyMenu) { button?.remove(); sheet?.remove(); button = null; sheet = null; return; }
    if (!bar) return;
    if (button && button.parentNode === bar) return;
    button?.remove();
    sheet?.remove();
    sheet = null;
    button = replyMenuButton({
      onOpen: () => {
        if (sheet) { sheet.remove(); sheet = null; return; }
        const close = () => { sheet?.remove(); sheet = null; };
        sheet = replySheet(port.view('chat', { replies: [] })?.replyMenu, {
          onOpenSuite: () => suite.open('game'),
          // The sheet is the head reply's: Re-read reads its (possibly edited) text again.
          onReread: () => { const at = (ctx()?.chat ?? []).findLastIndex(isCarrier); close(); if (at >= 0) port.reread(at); },
          // The sheet is the head reply's: its repaired lines are taken out and the reply is read again (the repair is not asked again).
          onDiscard: () => { const at = (ctx()?.chat ?? []).findLastIndex(isCarrier); close(); if (at >= 0) port.reread(at, { discardRepair: true }); },
          onClose: close,
        });
        // (in the message body, above the reply's block, at full width: inside SillyTavern's button row it was squeezed beside the icons, owner 20 Nov)
        const block = bar.closest?.('.mes')?.querySelector?.('.mes_block');
        const card = block?.querySelector?.('.rframe');
        if (card) card.parentNode.insertBefore(sheet, card); else (block ?? bar.parentNode)?.appendChild(sheet);
      },
    });
    bar.appendChild(button);
  };
  // A burst of port and SillyTavern events redraws the chat surfaces once, in the next frame (always: their DOM may change with an equal view).
  const frame = frameCoalesced(refresh);
  // A settings change sends no engine event, but the reply cards read some (the switches): the chat redraws after each one.
  const command = port.command.bind(port);
  port.command = async (type, ...rest) => { const answer = await command(type, ...rest); if (type === 'settings.set' || type === 'settings.action') frame.request(); return answer; };
  const offs = EVENTS.map(event => port.on(event, frame.request));
  const types = ctx()?.eventTypes ?? ctx()?.event_types ?? {};
  for (const name of ST_EVENTS) if (types[name]) ctx()?.eventSource?.on?.(types[name], frame.request);
  const pictureChanged = () => { bumpPersonaStamp(); frame.request(); };
  for (const name of PERSONA_PICTURE_EVENTS) if (types[name]) ctx()?.eventSource?.on?.(types[name], pictureChanged);
  refresh();
  // When the page is idle the first tap on the card's buttons is made as quick as a later one. A chat loaded later (the welcome page, a chat switch) has its own
  // people and scene, so the warm-up runs again for it, once the chat's first events have settled.
  let stopWarm = suite.warm();
  let warmTimer = null;
  const rewarm = () => { clearTimeout(warmTimer); warmTimer = setTimeout(() => { stopWarm(); stopWarm = suite.warm(); }, 400); };
  if (types.CHAT_CHANGED) ctx()?.eventSource?.on?.(types.CHAT_CHANGED, rewarm);
  return () => {
    clearTimeout(warmTimer);
    if (types.CHAT_CHANGED) ctx()?.eventSource?.removeListener?.(types.CHAT_CHANGED, rewarm);
    stopWarm();
    frame.cancel();
    for (const off of offs) off();
    for (const name of ST_EVENTS) if (types[name]) ctx()?.eventSource?.removeListener?.(types[name], frame.request);
    for (const name of PERSONA_PICTURE_EVENTS) if (types[name]) ctx()?.eventSource?.removeListener?.(types[name], pictureChanged);
    if (pageHandles.openPerson === openPerson) pageHandles.openPerson = null;
    plugged.destroy();
    suite.destroy();
    entry?.remove();
    doc.querySelector(`#${DRAWER_ROW_ID}`)?.remove();
    button?.remove();
    sheet?.remove();
    surfaces.clear();
    for (const link of links) link.remove();
  };
}
