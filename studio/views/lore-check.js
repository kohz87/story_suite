// The Lore check page (views/route.js PAGES; a part in the Check group while a world pack is open): what studio/lore-check.js finds the narrator
// is left without, as lists of rows, each opening the record at the field to fill in. A town with no lore entry can have one started from
// its row (title and key filled in, the text left to the writer). These are tips: the pack checker does not know them and Export goes on.

import { h } from '../../ui/kit/dom.js';
import { LORE_CHECK_LIMITS, loreCheck, startEntry } from '../lore-check.js';

const SHOWN = 8; // rows drawn in a list before "Show all"
const NAMED = 2; // names said of one key before "and 3 more"
const INTRO = 'The narrator learns of a place in two ways: its note, told while the scene is there or when someone names the place, and its lore entry, which the lorebook sends when one of its keys is said. These are tips. They don’t stop Export.';
const AI = 'To have an AI write what is missing, give it your pack.json and the AI-README.md of the Story Suite repository. “Writing places, notes and lore” in it has the rules and a ready prompt.';

const number = n => n.toLocaleString('en-US');
const plural = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
const some = (list, max) => (list.length > max ? `${list.slice(0, max).join(', ')} and ${list.length - max} more` : list.join(', '));
const quoted = key => `“${key}”`;
const whereOf = item => [item.kind, item.region].filter(Boolean).join(' · ');

// One pack's lists per snapshot: the page is drawn again on every redraw (a note, the check landing).
let memo = null;
function checked(doc) {
    if (memo?.doc !== doc) memo = { doc, found: loreCheck(doc) };
    return memo.found;
}

function riskLine(risks) {
    const of = why => risks.filter(risk => risk.why === why);
    const common = of('common').map(risk => quoted(risk.key));
    return [
        common.length ? `${some(common, 5)}: ${common.length === 1 ? 'an everyday word' : 'everyday words'}` : null,
        ...of('often').map(risk => `${quoted(risk.key)}: in ${number(risk.count)} other texts of this pack`),
        ...of('shared').map(risk => `${quoted(risk.key)}: also a key of ${some(risk.names, NAMED)}`),
        ...of('inside').map(risk => `${quoted(risk.key)}: part of the place name ${some(risk.names, NAMED)}`),
    ].filter(Boolean);
}

const goodsLine = ({ bare, settled }) => (settled === 1 ? '1 settlement, with no goods of its own' : `${bare === settled ? `${number(settled)} settlements, none` : `${number(settled)} settlements, ${number(settled - bare)}`} with goods of ${settled - bare > 1 ? 'their' : 'its'} own`);
const link = (cls, label, title, onClick) => h('button', { type: 'button', class: `lnk ${cls}`, 'aria-label': `${label.replace(' ›', '')}: ${title}`, onClick }, label);
const row = (item, lines, links) => h('div', { class: 'srow st-tip' }, h('div', { class: 'lb' }, h('b', item.title), lines.map(text => h('small', text))),
    h('div', { class: 'ctl', style: { gap: '14px' } }, links));

// One list: its title with the count, what it is about, the rows, and "Show all" past the first few (kept over a redraw).
function listOf(ctx, { id, title, hint, items, draw }) {
    if (!items.length) return null;
    const kept = ctx.keep?.('lore-check') ?? {};
    const rows = h('div', { class: 'st-tips' });
    const more = h('div', { class: 'addrow' }, h('button', { type: 'button', class: 'btn2 st-more', onClick: () => { kept[id] = true; fill(); } }, `Show all ${number(items.length)}`));
    const fill = () => { const all = kept[id] === true || items.length <= SHOWN; rows.replaceChildren(...(all ? items : items.slice(0, SHOWN)).map(draw)); more.hidden = all; };
    fill();
    return h('section', { class: 'sgrp st-tipgrp', dataset: { list: id } }, h('div', { class: 'gt' }, `${title} · ${number(items.length)}`), h('p', { class: 'fine', style: { margin: '2px 0 10px' } }, hint), rows, more);
}

// Starts a place's entry as one undo step and opens it at its text.
function start(ctx, item) {
    const made = startEntry(ctx.doc, item.index);
    if (made && ctx.commit(made.patches)?.ok) ctx.go('lore', `lore.${made.index}`, ['text']);
}

/** `ctx`: the page context (views/route.js) of the world pack. It always draws something: with nothing to say, that. */
export function renderPage(ctx) {
    const found = checked(ctx.doc);
    const open = (part, key, field) => item => () => ctx.go(part, `${key}.${item.index}`, [field]);
    const [place, region, keys, text] = [open('map', 'places', 'note'), open('map', 'regions', 'makes'), open('lore', 'lore', 'keys'), open('lore', 'lore', 'text')];
    const lists = [
        { id: 'notes', title: 'Places with no note', hint: 'Without a note the narrator is told nothing of the place. One line will do; the first 160 characters count most.', items: found.notes,
            draw: item => row(item, [whereOf(item)].filter(Boolean), link('st-tip-go', 'Write it ›', item.title, place(item))) },
        { id: 'entries', title: 'Capitals, cities and towns with no lore entry', hint: 'Villages, camps and single sites can do with their note. Start entry fills in the title and the key; you write the text, and Export waits until you have.', items: found.entries,
            draw: item => row(item, [whereOf(item), item.entry === null ? null : 'Its entry has no text yet'].filter(Boolean), [
                item.entry === null ? link('st-tip-start', 'Start entry ›', item.title, () => start(ctx, item)) : link('st-tip-go', 'Write it ›', item.title, text({ index: item.entry })),
                link('st-tip-place', 'Open place ›', item.title, place(item))]) },
        { id: 'regions', title: 'Regions that don’t say what is cheap or dear', hint: 'With goods under Cheap here and Dear here, the narrator is told what costs less and more in the region’s settlements.', items: found.regions,
            draw: item => row(item, [goodsLine(item)], link('st-tip-go', 'Fill in ›', item.title, region(item))) },
        { id: 'keys', title: 'Lore entries whose keys may fire too often', hint: 'A one-word key fires on that word, in capitals or not. A longer key fires wherever those letters stand. Each time the whole entry is sent.', items: found.keys,
            draw: item => row(item, riskLine(item.risks), link('st-tip-go', 'Open keys ›', item.title, keys(item))) },
        { id: 'long', title: 'Very long lore entries', hint: `Over ${number(LORE_CHECK_LIMITS.text)} characters. Several entries can be sent with one reply, and long ones crowd out the story. Shorten them, or split them by key.`, items: found.long,
            draw: item => row(item, [`${number(item.length)} characters, about ${number(Math.round(item.length / 40) * 10)} tokens`], link('st-tip-go', 'Open text ›', item.title, text(item))) },
    ].map(list => listOf(ctx, list)).filter(Boolean);
    const none = found.places || found.lore ? ['Nothing to add', 'Every place has a note, every capital, city and town has lore, and no key or entry stands out.'] : ['Nothing to check yet', 'This world has no places and no lore entries.'];
    return [
        h('p', { class: 'fine st-tip-intro' }, INTRO),
        ...(lists.length ? lists : [h('section', { class: 'sgrp' }, h('div', { class: 'srow wide' }, h('div', { class: 'lb' }, h('b', none[0]), h('small', none[1]))))]),
        lists.length ? h('p', { class: 'fine st-tip-ai' }, AI) : null,
    ];
}
