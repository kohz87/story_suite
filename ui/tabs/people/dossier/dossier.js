// Composes one person's dossier: the header, the sheet (portrait column and sections), the relationship map behind More, and the library at the foot;
// Escape closes through the back-stack (the menu, then the dossier).
import { h } from '../../../kit/dom.js';
import { tabTrap } from '../../../kit/trap.js';
import { can } from '../../../runtime/can.js';
import { dossierSheet } from '../dossier-view/sheet.js';
import { dossierBar, dossierMenu } from './top-bar.js';
import { dossierLibrary } from './library.js';
import { libraryPeople, stepPerson } from './library-sets.js';
import { dossierMapTab } from './map-tab.js';
import { sendFollow } from './follow.js';
import { deathSection } from './death.js';
import { expectingRow } from '../../../sheets/expecting-row.js';
import { openedBoxes, reopenBoxes } from '../dossier-view/box-open.js';

/**
 * Builds the dossier for a `dossier` view-model. ctx = { port, prefs, backStack, go(tab, args), onClose(), onPerson(id) (another person is shown in place), you, youName }.
 * Commands: people.follow (the store's Follow flag; the chip goes back if the engine refuses), npc.edit (opens NPC State's editor), npc.refresh, npc.portrait, npc.inspect, npc.merge,
 * npc.delete (asks twice; the dossier closes once they are gone), npc.markAlive, npc.memory.add. The library reads the port's `dossierList` rows; one person's page is `port.view('dossier', { personId })` (no personId gives null); the map reads `people`.
 * Returns the root element; `root.close()` takes the dossier down from the back-stack too; `root.update(vm)` redraws it from a fresh record.
 */
export function dossierPage(first, ctx = {}) {
  let d = first;
  const state = { tab: 'dossier', menu: false, sure: false, following: Boolean(d.following), lib: false, libQuery: '', map: {} };
  const cmd = (type, extra = {}) => ctx.port?.command?.(type, { personId: d.id, ...extra });
  const releases = { dossier: null, menu: null };
  const release = (key) => { releases[key]?.(); releases[key] = null; };
  const hold = (key, layer, close) => { release(key); releases[key] = ctx.backStack?.push({ id: `dossier-${d.id}-${key}`, layer, close }) ?? null; };

  const barSlot = h('div', { class: 'dbar-slot' });
  const noteSlot = h('div', { class: 'fine dnote', role: 'status', 'aria-live': 'polite' });
  const body = h('div', { class: 'dbody' });
  const libSlot = h('div', { class: 'dlib-slot' });
  // (it covers the tabs, so it is modal: Tab stays inside it until it closes)
  const root = h('div', { class: 'dossier dov', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${d.name}’s dossier`, dataset: { personId: d.id } }, barSlot, noteSlot, body, libSlot);
  let shut = false;
  let drawnId = null; // whose sheet is on screen: opened "more" texts are kept across a redraw of the same person
  // The port's views are worked out afresh on every read: the library's people and the map's are read once, and again only after an update.
  const views = { lib: null, people: null };
  const libPeople = () => (views.lib ??= libraryPeople(ctx.port?.view?.('dossierList')));
  const peopleView = () => (views.people ??= ctx.port?.view?.('people') ?? {});
  root.addEventListener('keydown', tabTrap(root, { isOn: () => !shut }));

  function closeMenu() { release('menu'); state.menu = false; state.sure = false; draw(); }
  function toggleMenu() {
    if (state.menu) { closeMenu(); return; }
    state.menu = true;
    hold('menu', 'menu', () => { state.menu = false; state.sure = false; draw(); });
    draw();
  }
  function close() { shut = true; release('menu'); release('dossier'); ctx.onClose?.(); }
  root.close = close;
  // The person changed while the dossier is open (a reply, an Edit save): the sheet is drawn again from the fresh record, where the reader was.
  root.update = (next) => {
    if (!next || shut) return;
    d = next;
    views.lib = null; views.people = null;
    state.following = Boolean(d.following);
    draw();
  };
  // Another person from the library, a tie or the map: shown in place (the library and the map's lens stay), from the top of their sheet.
  function show(id) {
    const next = ctx.port?.view?.('dossier', { personId: id });
    if (!next || shut) return;
    views.lib = null;
    release('menu');
    Object.assign(state, { menu: false, sure: false, tab: 'dossier', following: Boolean(next.following), map: { ...state.map, sel: null, focus: null } });
    d = next;
    root.dataset.personId = d.id;
    root.setAttribute('aria-label', `${d.name}’s dossier`);
    hold('dossier', 'page', downFromStack);
    ctx.onPerson?.(d.id);
    draw();
    for (const sel of SCROLLERS) { const el = root.querySelector?.(sel); if (el) el.scrollTop = 0; }
  }

  // Refresh runs a model call: the line under the header says it is going and then what came of it (the answer's own words).
  function refresh() {
    noteSlot.textContent = `Re-reading the recent story for ${d.name}…`;
    Promise.resolve(cmd('npc.refresh', { name: d.name })).then(
      (result) => { noteSlot.textContent = result?.ok === false ? (result.message ?? 'Refresh did not run.') : (result?.message ?? `Refresh sent for ${d.name}.`); },
      (error) => { noteSlot.textContent = String(error?.message || 'Refresh did not run.'); });
  }
  // Portrait opens a page dialog; a refusal (NPC State off, no NPC State dossier for this person) is shown in the same line as Refresh's.
  function portrait() {
    Promise.resolve(cmd('npc.portrait', { name: d.name })).then(
      (result) => { if (result?.ok === false) noteSlot.textContent = result.message ?? 'Portrait tools did not open.'; },
      (error) => { noteSlot.textContent = String(error?.message || 'Portrait tools did not open.'); });
  }
  // Edit, Delete, Merge and the like: what the engine answers is told under the header when it refuses; a deleted person takes the dossier down with them.
  function act(type) {
    Promise.resolve(cmd(type)).then(
      (result) => { if (result?.ok === false) noteSlot.textContent = result.message ?? 'That did not work.'; else if (type === 'npc.delete') close(); },
      (error) => { noteSlot.textContent = String(error?.message || 'That did not work.'); });
  }
  function pick(id) {
    if (id === 'delete' && !state.sure) { state.sure = true; draw(); return; }
    if (id === 'map') state.tab = 'map'; else if (id === 'portrait') portrait(); else if (id === 'add-memory') act('npc.memory.add'); else act(`npc.${id}`);
    closeMenu();
    // (after the menu is gone, so the card's Escape layer sits above the dossier's own)
  }
  function follow() {
    const on = !state.following;
    state.following = on;
    Promise.resolve(sendFollow(ctx, d, on)).then(result => { if (result?.ok === false && state.following === on) { state.following = !on; draw(); } });
    draw();
  }

  function drawSheet() {
    const alive = d.life === 'alive';
    const kept = drawnId === d.id ? openedBoxes(body) : [];
    body.replaceChildren(dossierSheet(d, {
      following: state.following, canEdit: can(ctx, 'npc.edit'), canRefresh: can(ctx, 'npc.refresh'),
      menu: state.menu ? dossierMenu({ ctx, sure: state.sure, onPick: pick }) : null,
      lead: alive ? null : deathSection(d, ctx),
      expecting: expectingRow(d.expecting, { ...ctx, command: (type, payload) => ctx.port?.command?.(type, payload), refresh: () => root.update(ctx.port?.view?.('dossier', { personId: d.id })) }),
      onFollow: follow, onPortrait: portrait, onEdit: () => act('npc.edit'), onRefresh: refresh, onMore: toggleMenu,
      openPerson: show,
    }));
    reopenBoxes(body, kept);
    drawnId = d.id;
  }
  function drawMap() {
    const vm = peopleView();
    const people = [...(vm.here ?? []).map(p => ({ ...p, here: true })), ...(vm.elsewhere ?? []).map(p => ({ ...p, here: false }))];
    const you = ctx.you ?? ctx.port?.view?.('card')?.you ?? { name: ctx.youName ?? 'You' };
    body.replaceChildren(dossierMapTab(d, {
      people, ties: vm.ties ?? [], you: { ...you, name: you?.name ?? ctx.youName ?? 'You' }, map: state.map,
      onMap: (next) => { state.map = next; drawMap(); },
      onOpen: (id) => { if (id === d.id) { state.tab = 'dossier'; draw(); } else show(id); },
    }));
  }

  // The library's own controls redraw it alone. After the fold changes, the list starts at the open person (or its start).
  function relist() {
    keeping(drawLibrary);
    const row = root.querySelector?.(CARDS);
    if (row) row.scrollLeft = 0;
    fitSearch();
    reveal();
  }
  // A sheet narrower than 700 px (the phone layout) has room for the short word only.
  function fitSearch() {
    const input = root.querySelector?.('.dlib .lsearch');
    if (input && root.clientWidth) input.setAttribute('placeholder', root.clientWidth < 700 ? 'Search…' : 'Search name, role, place…');
  }
  function pickPerson(id) {
    if (id === d.id) return;
    show(id);
    reveal();
  }
  // ‹ › and the arrow keys go through the library's order; focus that was on a card moves to the new person's.
  function stepBy(delta) {
    const people = libPeople();
    const id = stepPerson(people, people, d.id, delta);
    if (!id) return;
    const onCard = Boolean(root.ownerDocument?.activeElement?.closest?.('.dlib [data-person-id]'));
    pickPerson(id);
    if (onCard) (root.querySelector?.('.dlib [aria-current="true"]') ?? root.querySelector?.('.dlib [data-act="library"]'))?.focus?.({ preventScroll: true });
  }
  // The open person's card is brought into the library's row (the row alone scrolls, never the page behind it).
  function reveal() {
    const list = root.querySelector?.(CARDS);
    const mine = list?.querySelector?.('[aria-current="true"]');
    if (!mine?.getBoundingClientRect || !list.getBoundingClientRect) return;
    const outer = list.getBoundingClientRect();
    const inner = mine.getBoundingClientRect();
    if (inner.left < outer.left) list.scrollLeft -= outer.left - inner.left; else if (inner.right > outer.right) list.scrollLeft += inner.right - outer.right;
  }
  function drawLibrary() {
    libSlot.replaceChildren(dossierLibrary(libPeople(), {
      currentId: d.id, open: state.lib, query: state.libQuery,
      onToggle: () => { state.lib = !state.lib; relist(); },
      onQuery: (text) => { state.libQuery = text; },
      onStep: stepBy, onPick: pickPerson,
    }));
  }

  // A redraw keeps where the reader was: the sheet's (phone) and its right column's (desktop) scroll, the map's and the library's, and the focus on the control it was on.
  const CARDS = '.dlib .lrow';
  const SCROLLERS = ['.dsheet', '.dsheet .dcol-right'];
  const KEEP = [...SCROLLERS, '.dmapv .rmain', CARDS];
  const keyOf = (el) => {
    if (el?.closest?.('.dlib') && el.dataset?.personId) return `.dlib [data-person-id="${el.dataset.personId}"]`;
    if (el?.closest?.('.menu') && el.dataset?.act) return `.menu [data-act="${el.dataset.act}"]`;
    return el?.dataset?.act ? `[data-act="${el.dataset.act}"]` : null;
  };
  function keeping(redraw) {
    const scrolls = KEEP.map(sel => { const el = root.querySelector?.(sel); return [el?.scrollTop ?? 0, el?.scrollLeft ?? 0]; });
    const active = root.ownerDocument?.activeElement;
    const focus = active && root.contains(active) ? keyOf(active) : null;
    const inLibrary = Boolean(focus && active.closest?.('.dlib'));
    redraw();
    KEEP.forEach((sel, i) => { const el = root.querySelector?.(sel); const [top, left] = scrolls[i]; if (el && top) el.scrollTop = top; if (el && left) el.scrollLeft = left; });
    if (!focus) return;
    // (a library control that is gone or switched off hands the focus to the library's head, so the arrow keys keep working)
    let next = root.querySelector?.(focus);
    if (inLibrary && (!next || next.disabled)) next = root.querySelector?.('.dlib [data-act="library"]');
    next?.focus?.({ preventScroll: true });
  }

  function draw() {
    keeping(() => {
      const map = state.tab === 'map';
      barSlot.replaceChildren(dossierBar(d, { map, onBack: () => { state.tab = 'dossier'; draw(); }, onClose: close }));
      root.classList.toggle('maptab', map);
      if (map) drawMap(); else drawSheet();
      drawLibrary();
    });
    soon(() => { fitSearch(); reveal(); });
  }
  // On a first draw the dossier is not in the page yet (no layout to measure): the open person is brought into view on the next frame (UI check 26 Nov).
  function soon(fn) { const win = root.ownerDocument?.defaultView; if (win?.requestAnimationFrame) win.requestAnimationFrame(() => fn()); else setTimeout(fn, 0); }

  function downFromStack() { shut = true; release('menu'); ctx.onClose?.(); }
  draw();
  hold('dossier', 'page', downFromStack);
  return root;
}
