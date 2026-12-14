// The Paste lore and places page (views/route.js PAGES; a part in the World group while a world pack is open): a box for text in the paste format
// (studio/paste/read.js), what each piece would change (studio/paste/plan.js) with a box to tick for each, the lines the narrator would read
// beside it, and one button that puts the ticked ones in as one change, if the pack checker takes them. It calls no AI: "Copy the format" gives the
// rules to take to one. The typed text stays until it is added, also while another part is open; what was left out of an Add stays in the box.

import { h } from '../../ui/kit/dom.js';
import { copyText } from '../../ui/tabs/you/skill-files.js';
import { keyOf } from '../../modules/atlas/atlas/domain-parts/text.js';
import { pastePatches, pasteRefusal, toldLines } from '../paste/apply.js';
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

const HUSHED = 'Its beasts are not told: it is a place with a market, or lies in one, and the narrator is told the goods there instead.';

// `{ text, ticks, doubts, past, said }`, kept with the open pack (another pack opened starts with an empty box). `ticks`: tickKey → what the reader chose.
function stateOf(ctx) {
    const state = ctx.stay('paste');
    if (state.text === undefined) Object.assign(state, { text: '', ticks: {}, doubts: {}, past: [], said: '' });
    return state;
}

// A tick is for what the offer says, not for its place in the text: another text's note for the same place starts as any other does. (A new place's
// guessed spot may move while the reader types on, so it does not count.)
const tickKey = offer => JSON.stringify([offer.id, offer.was, offer.field === 'make' ? { ...offer.edit.add, x: 0, y: 0, layer: '' } : offer.now]);

const SORTS = { place: 'A place of this pack', new: 'A new place', region: 'A region of this pack', lore: 'Not a place of this pack: lore only' };
const makeOf = item => item.offers.find(offer => offer.field === 'make');
const ticked = (state, offer) => !offer.why && (state.ticks[tickKey(offer)] ?? offer.tick);

const listed = parts => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '');
// What went in, counted: "1 new place, 2 lore entries and 1 changed place".
function summary(offers) {
    const of = test => offers.filter(test).length;
    const changed = list => new Set(offers.filter(({ edit }) => edit.set && edit.list === list).map(({ edit }) => edit.index)).size;
    const parts = [[of(({ edit }) => edit.add && edit.list === 'places'), 'new place'], [of(({ edit }) => edit.add && edit.list === 'lore'), 'new lore entry', 'new lore entries'],
        [changed('places'), 'changed place'], [changed('regions'), 'changed region'], [changed('lore'), 'changed lore entry', 'changed lore entries']].filter(([n]) => n).map(part => plural(...part));
    return listed(parts);
}

function offerRow(state, item, offer, again) {
    const box = h('input', { type: 'checkbox', class: 'st-tick', disabled: Boolean(offer.why), 'aria-label': `${item.name}: ${offer.label}`, dataset: { tick: offer.id } });
    box.checked = ticked(state, offer);
    box.addEventListener('change', () => { state.ticks[tickKey(offer)] = box.checked; again(); });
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
    const heading = region ? 'The narrator is then told in its towns' : item.what === 'new' && !ticked(state, makeOf(item)) ? 'Once you make it, the narrator is told while the scene is there' : 'The narrator is then told while the scene is there';
    const nothing = region ? 'Nothing: it has no goods.' : 'Nothing: it has no note, no goods and no beasts.';
    const told = item.what === 'lore' ? null : h('div', { class: 'st-told' }, small(heading),
        item.told.length ? item.told.map(text => h('p', text)) : h('p', { class: 'fine' }, nothing));
    const wild = item.wild ? h('div', { class: 'st-told' }, small('And in its open country'), h('p', item.wild.line), small(wildPlaces(item.wild.places))) : null;
    return h('section', { class: 'sgrp st-piece', dataset: { piece: item.id } }, h('div', { class: 'st-piecehead' }, h('b', item.name), small([item.what === 'lore' && !item.offers.length && !item.already.length ? 'Nothing to add' : SORTS[item.what], item.where].filter(Boolean).join(' · '))),
        [...item.warnings, ...(item.hushed ? [HUSHED] : [])].map(text => h('p', { class: 'fine st-warn' }, text)), item.offers.map(offer => offerRow(state, item, offer, again)),
        item.already.length ? h('p', { class: 'fine' }, `Already so in the pack: ${item.already.join(', ')}.`) : null, told, wild);
}

function unusedCard(unused) {
    return h('section', { class: 'sgrp st-unused' }, h('div', { class: 'gt' }, `Not used · ${unused.length}`), unused.map(({ text, why }) => h('div', { class: 'srow' }, h('div', { class: 'lb' }, h('b', text), small(why)))));
}

// What of the pieces an Add leaves in the box: `{ text, said, gone, doubts }`: the text as it was typed, in its order; how much that is, in words; the
// text that went in whole; and each left piece's doubt ('' for none), as it may lose what made it doubtful (the code block it stood outside, the lore above it).
function leftOver(plan, chosen) {
    const unchosen = plan.items.filter(item => item.offers.some(offer => !chosen.includes(offer)) || (!item.offers.length && !item.already.length));
    const lost = plan.items.filter(item => item.lost && !unchosen.includes(item));
    const open = [...unchosen, ...lost];
    const typed = list => list.sort((a, b) => a.n - b.n).map(({ raw }) => raw).join('\n\n');
    const count = [[unchosen.length, 'with something you did not add'], [lost.length, 'with lines that can’t be used'], [plan.unused.length, 'not used']].filter(([n]) => n).map(([n, why]) => `${plural(n, 'piece')} ${why}`);
    return { text: typed([...open, ...plan.unused]), said: count.length ? `Still in the box: ${listed(count)}.` : '', gone: typed(plan.items.filter(item => !open.includes(item))),
        doubts: Object.fromEntries(open.map(({ raw, doubt }) => [raw, doubt])) };
}

// Takes back the Adds that are undone in `doc`, the last one first: each gives its text back. A box edited since gets what went in put before it.
function takeBack(state, doc) {
    while (state.past.some(add => add.before === doc)) {
        const add = state.past.pop();
        state.text = state.text === add.kept ? add.text : [add.gone, state.text].filter(text => text.trim()).join('\n\n');
    }
}

// Once the box is edited only the doubts stay: a piece that had none is read again as any other.
const sure = doubts => Object.fromEntries(Object.entries(doubts).filter(([, doubt]) => doubt));

function doneCard({ offers, what, left }) {
    const lore = offers.some(offer => offer.field === 'lore');
    return h('section', { class: 'sgrp st-done', role: 'status', tabindex: '-1' }, h('div', { class: 'lb' }, h('b', `Added: ${what}`), left ? h('p', { class: 'fine st-left' }, left) : null, h('p', { class: 'fine' }, 'One Undo takes all of it back.'),
        lore ? h('p', { class: 'fine' }, BOOK) : null, offers.some(offer => offer.field !== 'lore') ? h('p', { class: 'fine' }, TOLD) : null));
}

// Copies the format with the pack's own kinds and regions under it, which an AI that has not seen the pack can't know, and the ids of the
// regions that a place has the name of.
function formatFor(doc) {
    const names = list => (Array.isArray(list) ? list : []).map(item => item?.name ?? item?.id).filter(Boolean).join(', ');
    const [kinds, regions] = [Object.keys(doc?.content?.placeKinds ?? {}).join(', '), names(doc?.content?.regions)];
    const placed = new Set((Array.isArray(doc?.content?.places) ? doc.content.places : []).map(place => keyOf(place?.name)));
    const shared = (Array.isArray(doc?.content?.regions) ? doc.content.regions : []).filter(region => region?.id && placed.has(keyOf(region.name))).map(region => `${region.name} is ${region.id}`).join(', ');
    return [PASTE_FORMAT, kinds || regions ? '' : null, kinds ? `My pack’s kinds: ${kinds}.` : null, regions ? `My pack’s regions: ${regions}.` : null,
        shared ? `Some share their name with a place. For a block about the region itself, use its id: ${shared}.` : null].filter(line => line !== null).join('\n');
}

/** `ctx`: the page context (views/route.js) of the world pack. */
export function renderPage(ctx) {
    const state = stateOf(ctx);
    takeBack(state, ctx.doc);
    const last = state.past.at(-1);
    if (last) last.after ??= ctx.doc; // the first draw after adding
    const done = last?.after === ctx.doc ? last : null;
    const preview = h('div', { class: 'st-preview', dataset: { rec: 'paste-preview' } });
    let timer = null, plan = null, read = null;

    const draw = () => {
        if (read !== state.text) { plan = planPaste(ctx.doc, state.text, state.doubts); read = state.text; }
        const offers = plan.items.flatMap(item => item.offers);
        const chosen = offers.filter(offer => ticked(state, offer));
        // The lines with what is ticked; a new place not ticked yet shows what it would tell.
        const unmade = plan.items.filter(item => item.what === 'new' && !ticked(state, makeOf(item)));
        toldLines(ctx.doc, plan.items, chosen);
        if (unmade.length) toldLines(ctx.doc, unmade, [...chosen, ...unmade.map(makeOf).filter(offer => !offer.why)]);
        const rest = offers.filter(offer => offer.all && !offer.why && !ticked(state, offer));
        const again = () => { state.said = ''; draw(); };
        const add = h('button', { type: 'button', class: 'btn2 pri st-addall', disabled: !chosen.length, onClick: () => put(chosen) }, chosen.length ? `Add ${number(chosen.length)} to the pack` : 'Nothing ticked');
        const all = rest.length ? h('button', { type: 'button', class: 'btn2 st-tickall', onClick: () => { for (const offer of rest) state.ticks[tickKey(offer)] = true; again(); } }, 'Tick all') : null;
        const held = preview.contains?.(document.activeElement) ? document.activeElement : null;
        const at = held?.dataset?.tick;
        preview.replaceChildren(...[done && state.text === done.kept ? doneCard(done) : null,
            offers.length ? h('p', { class: 'fine' }, 'What replaces something or makes a place is not ticked. Tick what you want.') : null,
            ...plan.items.map(item => itemCard(state, item, again)), plan.unused.length ? unusedCard(plan.unused) : null,
            offers.length ? h('div', { class: 'addrow st-pastefoot' }, small(`${number(chosen.length)} of ${number(offers.length)} ticked`), all, add) : null,
            state.said ? h('p', { class: 'st-problem', role: 'alert' }, state.said) : null].filter(Boolean));
        // The keyboard stays on the same tick; from a button that went (Tick all, once all is ticked) it goes to Add.
        if (held) ([...preview.querySelectorAll('.st-tick')].find(node => at && node.dataset.tick === at) ?? (add.disabled ? box : add)).focus({ preventScroll: true });
    };

    // One commit, after the pack checker has read the pack with these in it.
    function put(offers) {
        if (read !== state.text) { draw(); return; } // pressed before the preview caught up with the typing: show it first
        const refusal = pasteRefusal(ctx.doc, offers);
        if (refusal) { state.said = `Nothing was added. The pack check says: ${refusal}`; draw(); return; }
        const was = { text: state.text, ticks: state.ticks, doubts: state.doubts, past: state.past };
        const left = leftOver(plan, offers);
        // (what stays in the box keeps its ticks as they are now: an offer left out does not come back ticked)
        const ticks = { ...state.ticks, ...Object.fromEntries(plan.items.flatMap(item => item.offers).filter(offer => !offers.includes(offer)).map(offer => [tickKey(offer), false])) };
        // before the commit: the page is drawn again inside it
        const add = { offers, what: summary(offers), left: left.said, kept: left.text, gone: left.gone, before: ctx.doc, text: was.text };
        Object.assign(state, { text: left.text, ticks, doubts: { ...state.doubts, ...left.doubts }, said: '', past: [...state.past, add] });
        const result = ctx.commit(pastePatches(ctx.doc, offers));
        if (!result?.ok) { Object.assign(state, was, { said: `Nothing was added. ${result?.refusal ?? ''}`.trim() }); draw(); return; }
        document.querySelector('.st-done')?.focus(); // the button that was pressed is gone
    }

    const box = h('textarea', { class: 'txt2 st-long st-pastebox', rows: 14, placeholder: EXAMPLE, 'aria-label': 'Lore and places to add', spellcheck: 'false' });
    box.value = state.text;
    box.addEventListener('input', () => { state.text = box.value; state.said = ''; state.doubts = sure(state.doubts); clearTimeout(timer); timer = setTimeout(draw, WAIT); });
    const told = h('small', { class: 'fine', role: 'status' });
    const shown = h('pre', { class: 'st-format', hidden: true, tabindex: '0' }, formatFor(ctx.doc));
    const copy = h('button', { type: 'button', class: 'btn2 st-copyformat', onClick: async () => {
        const done = await copyText(document, formatFor(ctx.doc)).catch(() => false);
        told.textContent = done ? 'Copied, with your pack’s kinds and regions.' : 'Your browser did not let it be copied. Select the text below.';
        shown.hidden = done;
    } }, 'Copy the format');
    draw();
    return [h('p', { class: 'fine' }, INTRO), h('section', { class: 'sgrp st-paste', dataset: { rec: 'paste' } }, box, h('p', { class: 'fine' }, AI), h('div', { class: 'addrow' }, copy, told), shown), preview];
}
