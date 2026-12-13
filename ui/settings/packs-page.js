// The Packs page: what the card offers, the installed packs, this chat's custom data and the import line, with the page's own open and waiting states.
import { h } from '../kit/dom.js';
import { offerGroup } from './pack-offers.js';
import { renderPackList, importButton } from './packs-list.js';
import { renderTrackerCard } from './trackers-list.js';

const EMPTY = { rows: [], trackers: { rows: [], count: 0, cap: 0, canAdd: false } };

// A newer copy the character's card brings is what makes a pack's row say "update ready".
const withUpdates = (rows, offers) => rows.map(row => {
  const offer = offers.find(item => item.update && item.packId === row.id && item.state === 'offer');
  return offer ? { ...row, status: 'update ready', updateVersion: offer.version } : row;
});

/** `settings` = the view-model, `ctx` = the overlay's { onChange, onAction, view(name), repaint() }. Returns `() => nodes`. */
export function createPacksPage(settings, ctx) {
  let packs = structuredClone(settings.packs ?? EMPTY);
  const opened = new Set();
  let asking = '';
  let keptFor = '';    // the world whose suggested game the reader kept their own over (Keep mine); asked again for another world
  let status = null;
  let lorebook = { confirming: '', use: {}, busy: '', result: null };   // a world pack's lorebook rows: the Update question, the ticks changed, the one being made, its result line
  let card = { asking: null, busy: '', result: null };   // "Make a card from this pack": the name question, the pack being made, its result line
  const redraw = () => ctx.repaint?.();

  // A change or an action: the engine answers, then the page reads the packs again (the host's answer, or the snapshot when there is none) and draws.
  const read = () => {
    const fresh = ctx.view?.('settings', { sent: false, costs: false });
    if (!fresh?.packs) return;
    packs = fresh.packs;
    // The suite category's own rows say what the game in use gives (Blank: …), so a new pick changes them too.
    const mine = settings.sections?.find(item => item.id === 'start'), now = fresh.sections?.find(item => item.id === 'start');
    if (mine && now) mine.rows = now.rows;
  };
  const settle = answer => {
    if (typeof answer?.text === 'string') status = { text: answer.text, errors: answer.errors ?? [] };
    else if (answer?.ok === false) status = { text: String(answer.message ?? 'That did not work.'), errors: [] };
    read();
    redraw();
  };
  const after = answer => (typeof answer?.then === 'function' ? answer.then(settle, error => settle({ ok: false, message: String(error?.message ?? error) })) : settle(answer));
  const change = (key, on) => after(ctx.onChange?.(key, on));
  const act = (key, value) => { status = null; return after(ctx.onAction?.(key, value)); };

  // Create or Update a world pack's lorebook, and make a card from it: the result line goes under its row; a taken name or book opens a question.
  const run = (key, value, begin, done) => {
    begin();
    redraw();
    const finish = answer => { done(answer); read(); redraw(); };
    const answer = ctx.onAction?.(key, value);
    return typeof answer?.then === 'function' ? answer.then(finish, error => finish({ ok: false, message: String(error?.message ?? error) })) : finish(answer);
  };
  const resultText = answer => String(answer?.text ?? answer?.message ?? 'That did not work.');
  const makeLorebook = value => run('packs.lorebook.make', value, () => { lorebook = { ...lorebook, busy: value.id, result: null }; }, answer => {
    const use = { ...lorebook.use };
    if (answer?.ok) delete use[value.id];
    lorebook = { ...lorebook, use, busy: '', confirming: answer?.confirm ? value.id : lorebook.confirming, result: answer?.confirm ? null : { id: value.id, text: resultText(answer), ok: answer?.ok === true } };
  });
  const makeCard = value => run('packs.card.make', value, () => { card = { asking: null, busy: value.id, result: null }; }, answer => {
    card = { busy: '', asking: answer?.confirm ? { id: value.id, taken: answer.taken, other: answer.other } : null, result: answer?.confirm ? null : { id: value.id, text: resultText(answer) } };
  });

  // The tracker rows' keys: a switch is a pack's data module used in this chat; the others open or move it.
  const tracker = (key, value) => {
    if (key === 'trackers.toggle') return change(`packs.module.${value.id}`, value.on);
    if (key === 'trackers.migrate') return act('packs.migrate', value);
    return ctx.onAction?.('trackers.open', key === 'trackers.new' ? { template: true } : value);
  };

  return function body() {
    const offers = ctx.view?.('now')?.offers ?? [];
    const world = packs.pairing?.worldName ?? '';
    const state = {
      change, act, opened, asking, kept: Boolean(world) && keptFor === world, lorebook, card, makeLorebook, makeCard,
      toggleOpen: id => { if (opened.has(id)) opened.delete(id); else opened.add(id); asking = ''; redraw(); },
      setAsking: id => { asking = id; redraw(); },
      setKept: on => { keptFor = on ? world : ''; redraw(); },
      setLorebook: patch => { lorebook = { ...lorebook, ...patch }; redraw(); },
      setCard: patch => { card = { ...card, ...patch }; redraw(); },
    };
    return [
      h('div', { class: 'pkh' }, h('h2', 'Packs'), importButton({ act })),
      offerGroup(offers, payload => act('packs.offer', payload)),
      ...renderPackList({ packs: withUpdates(packs.rows ?? [], offers), pairing: packs.pairing, status }, state),
      renderTrackerCard(packs.trackers, { act: tracker }),
      h('p', { class: 'pkhint' }, 'Re-import a pack’s zip to update it; a running chat picks up the new world from its next day.'),
      h('div', { class: 'pkmore' }, h('button', { type: 'button', class: 'lnk', onClick: () => act('packs.lorebook') }, 'Read from the character’s lorebook'),
        h('a', { class: 'lnk', href: new URL('../../studio/index.html', import.meta.url).href, target: '_blank', rel: 'noopener' }, 'Open Studio')),
    ].filter(Boolean);
  };
}
