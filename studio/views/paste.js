// The Paste lore and places page (views/route.js PAGES; a part in the World group while a world pack is open): a box for text in the paste format
// (studio/paste/read.js), what each piece would change (studio/paste/plan.js) with a box to tick for each, the lines the narrator would read
// beside it, and one button that puts the ticked ones in as one change, if the pack checker takes them. It calls no AI: "Copy the format" gives the
// rules to take to one. The typed text stays until it is added, also while another part is open.

import { h } from '../../ui/kit/dom.js';
import { copyText } from '../../ui/tabs/you/skill-files.js';
import { pastePatches, pasteRefusal } from '../paste/apply.js';
import { planPaste } from '../paste/plan.js';
import { PASTE_FORMAT } from '../paste/read.js';

const WAIT = 250; // ms after the last key before the preview is drawn again
const CLIP = 260; // characters of an entry's text the preview shows
const EXAMPLE = 'Millbrook\nKind: town\nRegion: The Lowlands\nNote: Mill town on the river; flour and quarrels.\nCheap: flour, river fish\nDear: iron, salt\nLore: A mill town on …\n\nOld Salt Mine\nBeasts: cave bears, blind crabs\n\nThe Millers’ Guild: Three families who …';
const INTRO = 'Paste or type what you wrote: one piece per block, with an empty line between blocks. A block starts with a name. After it comes the lore, or lines like Note: and Lore: for a place. You see what each piece would change before anything changes.';
const AI = 'An AI can write this for you: give it the AI-README.md of the Story Suite repository, or press Copy the format and paste that into any AI chat. Then paste its answer here.';
const BOOK = 'For the lorebook: press Export lorebook at the top (“Lore” on a phone) and import the file under World Info in SillyTavern. Or install the pack and press Create the lorebook from this pack in Settings › Packs; if you made the book before, raise the version on Overview first, then press Update the lorebook.';
const TOLD = 'Notes, goods and beasts need no lorebook: the narrator is told them once the pack is installed.';

const number = n => n.toLocaleString('en-US');
const plural = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
const clip = text => (text.length > CLIP ? `${text.slice(0, CLIP).replace(/\s+\S*$/, '')}…` : text);
const small = (text, cls = null) => h('small', cls ? { class: cls } : null, text);

const typed = new Map(); // pack id → { text, ticks, done, said }: kept while another part is open
function stateOf(doc) {
    const id = String(doc?.id ?? '');
    if (!typed.has(id)) typed.set(id, { text: '', ticks: {}, done: null, said: '' });
    return typed.get(id);
}

const SORTS = { place: 'A place of this pack', new: 'A new place', region: 'A region of this pack', lore: 'Not a place of this pack: lore only' };
const ticked = (state, offer) => !offer.why && (state.ticks[offer.id] ?? offer.tick);

// What went in, counted: "1 new place, 2 lore entries and 1 changed place".
function summary(offers) {
    const of = test => offers.filter(test).length;
    const changed = list => new Set(offers.filter(({ edit }) => edit.set && edit.list === list).map(({ edit }) => edit.index)).size;
    const parts = [[of(({ edit }) => edit.add && edit.list === 'places'), 'new place'], [of(({ edit }) => edit.add && edit.list === 'lore'), 'new lore entry', 'new lore entries'],
        [changed('places'), 'changed place'], [changed('regions'), 'changed region'], [changed('lore'), 'changed lore entry', 'changed lore entries']].filter(([n]) => n).map(part => plural(...part));
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
}

function offerRow(state, item, offer, again) {
    const box = h('input', { type: 'checkbox', class: 'st-tick', disabled: Boolean(offer.why), 'aria-label': `${item.name}: ${offer.label}` });
    box.checked = ticked(state, offer);
    box.addEventListener('change', () => { state.ticks[offer.id] = box.checked; again(); });
    const size = offer.field === 'lore' ? `${plural(offer.now.length, 'character')}, about ${number(Math.ceil(offer.now.length / 4))} tokens` : null;
    return h('label', { class: 'st-offer', dataset: { offer: offer.field } }, box, h('span', { class: 'lb' }, h('b', offer.label),
        offer.keys ? small(`Keys: ${offer.keys.join(', ')}`) : null,
        offer.was ? h('span', { class: 'st-was' }, small('In the pack now'), clip(offer.was)) : null,
        offer.now ? h('span', { class: 'st-now' }, offer.was ? small('From your text') : null, clip(offer.now)) : null,
        size ? small(size) : null, offer.tips.map(text => small(text)), offer.warnings.map(text => small(text, 'st-warn')), offer.why ? small(`Can’t be added. ${offer.why}`, 'st-problem') : null));
}

// Where a region's beasts are told, of the places the pack has.
const wildPlaces = names => (names.length ? `In this pack: ${names.slice(0, 6).join(', ')}${names.length > 6 ? ` and ${number(names.length - 6)} more` : ''}. And at such places the story makes.`
    : 'No place of this pack there is open country; the narrator reads it at a wood, a road or a pass the story makes.');

function itemCard(state, item, again) {
    const region = item.what === 'region';
    const told = item.what === 'lore' ? null : h('div', { class: 'st-told' }, small(region ? 'The narrator is then told in its towns' : 'The narrator is then told while the scene is there'),
        item.told.length ? item.told.map(text => h('p', text)) : h('p', { class: 'fine' }, region ? 'Nothing: it has no goods.' : 'Nothing: it has no note, no goods and no beasts.'));
    const wild = item.wild ? h('div', { class: 'st-told' }, small('And in its open country'), h('p', item.wild.line), small(wildPlaces(item.wild.places))) : null;
    return h('section', { class: 'sgrp st-piece', dataset: { piece: item.id } }, h('div', { class: 'st-piecehead' }, h('b', item.name), small([item.what === 'lore' && !item.offers.length && !item.already.length ? 'Nothing to add' : SORTS[item.what], item.where].filter(Boolean).join(' · '))),
        item.warnings.map(text => h('p', { class: 'fine st-warn' }, text)), item.offers.map(offer => offerRow(state, item, offer, again)),
        item.already.length ? h('p', { class: 'fine' }, `Already so in the pack: ${item.already.join(', ')}.`) : null, told, wild);
}

function unusedCard(unused) {
    return h('section', { class: 'sgrp st-unused' }, h('div', { class: 'gt' }, `Not used · ${unused.length}`), unused.map(({ text, why }) => h('div', { class: 'srow' }, h('div', { class: 'lb' }, h('b', text), small(why)))));
}

function doneCard({ offers, what }) {
    const lore = offers.some(offer => offer.field === 'lore');
    return h('section', { class: 'sgrp st-done', role: 'status' }, h('div', { class: 'lb' }, h('b', `Added: ${what}`), h('p', { class: 'fine' }, 'One Undo takes all of it back.'),
        lore ? h('p', { class: 'fine' }, BOOK) : null, offers.some(offer => offer.field !== 'lore') ? h('p', { class: 'fine' }, TOLD) : null));
}

// Copies the format with the pack's own kinds and regions under it, which an AI that has not seen the pack can't know.
function formatFor(doc) {
    const names = list => (Array.isArray(list) ? list : []).map(item => item?.name ?? item?.id).filter(Boolean).join(', ');
    const [kinds, regions] = [Object.keys(doc?.content?.placeKinds ?? {}).join(', '), names(doc?.content?.regions)];
    return [PASTE_FORMAT, kinds || regions ? '' : null, kinds ? `My pack’s kinds: ${kinds}.` : null, regions ? `My pack’s regions: ${regions}.` : null].filter(line => line !== null).join('\n');
}

/** `ctx`: the page context (views/route.js) of the world pack. */
export function renderPage(ctx) {
    const state = stateOf(ctx.doc);
    // An Undo straight after adding gives the text back, to mend and add again.
    if (state.done && state.done.before === ctx.doc) Object.assign(state, { text: state.text || state.done.text, done: null });
    else if (state.done && state.done.after && state.done.after !== ctx.doc) state.done = null;
    const preview = h('div', { class: 'st-preview' });
    let timer = null, plan = null, read = null;

    const draw = () => {
        if (read !== state.text) { plan = planPaste(ctx.doc, state.text); read = state.text; }
        const offers = plan.items.flatMap(item => item.offers);
        const chosen = offers.filter(offer => ticked(state, offer));
        const rest = offers.filter(offer => offer.all && !offer.why && !ticked(state, offer));
        const again = () => { state.said = ''; draw(); };
        const add = h('button', { type: 'button', class: 'btn2 pri st-addall', disabled: !chosen.length, onClick: () => put(chosen) }, chosen.length ? `Add ${number(chosen.length)} to the pack` : 'Nothing ticked');
        const all = rest.length ? h('button', { type: 'button', class: 'btn2 st-tickall', onClick: () => { for (const offer of rest) state.ticks[offer.id] = true; again(); } }, 'Tick all') : null;
        const focus = preview.contains?.(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
        preview.replaceChildren(...[state.done && !state.text.trim() ? doneCard(state.done) : null,
            offers.length ? h('p', { class: 'fine' }, 'What replaces something or makes a place is not ticked. Tick what you want.') : null,
            ...plan.items.map(item => itemCard(state, item, again)), plan.unused.length ? unusedCard(plan.unused) : null,
            offers.length ? h('div', { class: 'addrow st-pastefoot' }, small(`${number(chosen.length)} of ${number(offers.length)} ticked`), all, add) : null,
            state.said ? h('p', { class: 'st-problem', role: 'alert' }, state.said) : null].filter(Boolean));
        if (focus) [...preview.querySelectorAll('.st-tick')].find(node => node.getAttribute('aria-label') === focus)?.focus({ preventScroll: true });
    };

    // One commit, after the pack checker has read the pack with these in it.
    function put(offers) {
        if (read !== state.text) { draw(); return; } // pressed before the preview caught up with the typing: show it first
        const refusal = pasteRefusal(ctx.doc, offers);
        if (refusal) { state.said = `Nothing was added. The pack check says: ${refusal}`; draw(); return; }
        const was = { text: state.text, ticks: state.ticks, done: state.done };
        Object.assign(state, { text: '', ticks: {}, said: '', done: { offers, what: summary(offers), before: ctx.doc, text: was.text } }); // before the commit: the page is drawn again inside it
        const result = ctx.commit(pastePatches(ctx.doc, offers));
        if (!result?.ok) { Object.assign(state, was, { said: `Nothing was added. ${result?.refusal ?? ''}`.trim() }); draw(); }
    }

    const box = h('textarea', { class: 'txt2 st-long st-pastebox', rows: 14, placeholder: EXAMPLE, 'aria-label': 'Lore and places to add', spellcheck: 'false' });
    box.value = state.text;
    box.addEventListener('input', () => { state.text = box.value; state.said = ''; clearTimeout(timer); timer = setTimeout(draw, WAIT); });
    const told = h('small', { class: 'fine', role: 'status' });
    const shown = h('pre', { class: 'st-format', hidden: true, tabindex: '0' }, formatFor(ctx.doc));
    const copy = h('button', { type: 'button', class: 'btn2 st-copyformat', onClick: async () => {
        const done = await copyText(document, formatFor(ctx.doc)).catch(() => false);
        told.textContent = done ? 'Copied, with your pack’s kinds and regions.' : 'Your browser did not let it be copied. Select the text below.';
        shown.hidden = done;
    } }, 'Copy the format');
    draw();
    if (state.done) state.done.after ??= ctx.doc; // the first draw after adding
    return [h('p', { class: 'fine' }, INTRO), h('section', { class: 'sgrp st-paste', dataset: { rec: 'paste' } }, box, h('p', { class: 'fine' }, AI), h('div', { class: 'addrow' }, copy, told), shown), preview];
}
