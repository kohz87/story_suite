// The job: the character card part of the world's Start editor (drawn by start.js after the other start cards): the card's name and
// description (`content.start.card`) and its greetings (`content.start.greetings`): label, text, an own date and place or the pack's, up,
// down and remove, and the start line Export card writes above each greeting. The checker's problems show under their fields.

import { h } from '../../ui/kit/dom.js';
import { START_GREETING_LIMITS as LIMIT } from '../../packs/limits.js';
import { greetingLine } from '../card-export.js';
import { greetingRefusal } from '../greeting-refusal.js';
import { fieldRow, setProblem } from '../form/fields.js';
import { openPicker } from '../form/pick.js';
import { definedIds } from '../model/refs.js';
import { dateRows, problemAt } from './start-parts.js';

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const DATE_HINTS = { era: 'Blank: the pack start\'s era', hour: 'Hour and minute both blank: the pack start\'s time', minute: 'Blank beside an hour: on the hour' };

function cardTextCard(start, ctx, put) {
    const card = isObject(start.card) ? start.card : {};
    // A blank field is the pack's own; a card left with nothing in it goes.
    const change = key => (_, value) => {
        const next = { ...card };
        if (value.trim()) next[key] = value; else delete next[key];
        if (Object.keys(next).length) put(['card'], next);
        else if (start.card !== undefined) put(['card'], undefined);
    };
    const row = (type, key, label, hint) => fieldRow({ type, key: `card.${key}`, label, hint, value: typeof card[key] === 'string' ? card[key] : '', problem: problemAt(ctx, `card.${key}`), ...(type === 'long' ? { rows: 3 } : {}) }, change(key));
    const section = h('section', { class: 'sgrp st-cardtext' }, h('div', { class: 'gt' }, 'Character card'),
        row('text', 'name', 'Card name', `Blank: the pack's name. At most ${LIMIT.cardName} characters`),
        row('long', 'description', 'Card description', 'Blank: none. The narrator reads it'));
    const whole = problemAt(ctx, 'card', true);
    if (whole) section.append(h('p', { class: 'st-problem', role: 'alert' }, whole));
    return section;
}

// The read-only line Export card writes above the greeting's text, or why it writes none.
function lineRow(greeting, start, ctx) {
    const line = greetingLine(ctx.doc?.doc ?? ctx.doc, greeting);
    const why = !greeting.date && !start.date
        ? `No start line: neither this greeting nor the pack has a date${greeting.place ? ', so its place is not used. Give it a date' : ''}.`
        : 'No start line: its date, its place or how you start cannot be written. See the problems.';
    // A line the open game pack's calendar (or the built-in one) would make a chat refuse is said here, under the line as written.
    const refused = greetingRefusal(ctx.doc?.doc ?? ctx.doc, greeting, ctx.other);
    const against = ctx.other ? ctx.other.name || ctx.other.id || 'the open game pack' : 'the Built-in game';
    return h('div', { class: 'srow wide st-gline', dataset: { key: 'line' } },
        h('span', { class: 'lb' }, h('b', 'Start line'), h('small', line ? 'Export card writes it above this greeting\'s text' : why),
            refused ? h('small', { class: 'st-grefused', role: 'alert', style: { color: 'var(--su-warn-t, var(--su-warn))' } }, `With ${against}, a chat will not use this line: ${refused}`) : null),
        line ? h('span', { class: 'ctl' }, h('code', line)) : null);
}

function dateRowsFor(greeting, start, ctx, at, put) {
    const date = isObject(greeting.date) ? greeting.date : null;
    if (!date) {
        const base = isObject(start.date) ? start.date : {};
        const add = () => put(['greetings', at, 'date'], { year: base.year ?? 1, month: base.month ?? 1, day: base.day ?? 1 });
        const row = h('div', { class: 'srow', dataset: { key: `greetings.${at}.date` } },
            h('span', { class: 'lb' }, h('b', 'Date'), h('small', start.date ? 'The pack\'s start date' : 'None: the pack has no start date')),
            h('span', { class: 'ctl' }, h('button', { type: 'button', class: 'btn2 st-gadddate', onClick: add }, '+ Own date')));
        return [setProblem(row, problemAt(ctx, `greetings[${at}].date`))];
    }
    const field = `greetings[${at}].date`;
    const rows = dateRows(date, ctx, field, (key, value) => put(['greetings', at, 'date', key], value), DATE_HINTS);
    const drop = h('div', { class: 'srow subrow' }, h('span', { class: 'lb' }, h('small', 'A date of its own: the pack start\'s day or earlier.')),
        h('span', { class: 'ctl' }, h('button', { type: 'button', class: 'btn2 st-gdropdate', onClick: () => put(['greetings', at, 'date'], undefined) }, 'Use the pack\'s date')));
    const whole = problemAt(ctx, field, true);
    return [...rows, whole ? setProblem(drop, whole) : drop];
}

function placeRow(greeting, start, ctx, at, put) {
    const places = definedIds(ctx.refs, 'place');
    const named = id => places.find(item => item.id === id)?.name ?? id;
    const current = typeof greeting.place === 'string' ? greeting.place : '';
    const packs = typeof start.place === 'string' && start.place ? named(start.place) : 'none';
    const items = [{ id: '', label: 'The pack\'s start place', sub: packs }, ...places.map(item => ({ id: item.id, label: item.name, sub: item.id, tag: item.id === current ? 'now' : '' }))];
    const pick = () => openPicker({}, { title: 'Pick the greeting\'s place', items }, id => { if (id !== current) put(['greetings', at, 'place'], id || undefined); });
    const row = h('div', { class: 'srow', dataset: { key: `greetings.${at}.place`, type: 'pick' } },
        h('span', { class: 'lb' }, h('b', 'Place'), h('small', current ? 'A place of its own' : `The pack's start place: ${packs}`)),
        h('span', { class: 'ctl' }, h('button', { type: 'button', class: 'btn2 st-pickbtn', onClick: pick }, current ? named(current) : 'Pack\'s place')));
    return setProblem(row, problemAt(ctx, `greetings[${at}].place`));
}

function greetingCard(list, at, start, ctx, put) {
    const greeting = list[at];
    // Moving or removing is one change of the whole list; the checker wants at least one greeting, so the last takes the key with it.
    const move = step => { const next = [...list]; [next[at], next[at + step]] = [next[at + step], next[at]]; put(['greetings'], next); };
    const remove = () => put(['greetings'], list.length > 1 ? list.filter((_, n) => n !== at) : undefined);
    const button = (cls, name, glyph, off, onClick) => h('button', { type: 'button', class: `btn2 ${cls}`, 'aria-label': `${name} greeting ${at + 1}`, title: name, disabled: off, onClick }, glyph);
    const head = h('div', { class: 'st-ghd' }, h('b', `Greeting ${at + 1}`), h('small', at === 0 ? 'The card\'s first message' : 'Alternate greeting'),
        h('span', { class: 'ctl' }, button('st-gup', 'Move up', '↑', at === 0, () => move(-1)), button('st-gdown', 'Move down', '↓', at === list.length - 1, () => move(1)),
            button('dng st-gremove', 'Remove', '×', false, remove)));
    const card = h('section', { class: 'sgrp st-greeting', dataset: { greeting: String(at) }, 'aria-label': `Greeting ${at + 1}` }, head);
    if (!isObject(greeting)) {
        card.append(h('p', { class: 'st-problem', role: 'alert' }, problemAt(ctx, `greetings[${at}]`) || 'This greeting is not a record. Edit it in the JSON row below, or remove it.'));
        return card;
    }
    const text = (type, key, label, hint) => fieldRow({ type, key: `greetings.${at}.${key}`, label, hint, value: typeof greeting[key] === 'string' ? greeting[key] : '',
        problem: problemAt(ctx, `greetings[${at}].${key}`), ...(type === 'long' ? { rows: 6 } : { size: 'narrow' }) }, (_, value) => put(['greetings', at, key], value));
    card.append(text('text', 'label', 'Label', `Your name for it, at most ${LIMIT.label} characters; it is not on the card`),
        text('long', 'text', 'Text', '{{user}} and {{char}} may be used'),
        ...dateRowsFor(greeting, start, ctx, at, put), placeRow(greeting, start, ctx, at, put), lineRow(greeting, start, ctx));
    // (`you`, `money`, `skills` and `items` have no rows here: they are edited in the JSON row below, and shown on the start line)
    const whole = problemAt(ctx, `greetings[${at}]`, true) || ['you', 'money', 'skills', 'items'].map(key => problemAt(ctx, `greetings[${at}].${key}`)).find(Boolean);
    if (whole) card.append(h('p', { class: 'st-problem', role: 'alert' }, whole));
    return card;
}

/** `start`: `content.start`; `put(steps, value)`: one change below it (`undefined` takes the key out). Returns the card's cards. */
export function greetingCards(start, ctx, put) {
    const given = start.greetings;
    const list = Array.isArray(given) ? given : [];
    const freeLabel = () => {
        const taken = new Set(list.map(item => String(item?.label ?? '').trim().toLowerCase()));
        if (!list.length) return 'Main';
        let n = list.length + 1;
        while (taken.has(`greeting ${n}`)) n++;
        return `Greeting ${n}`;
    };
    const add = () => put(['greetings'], [...list, { label: freeLabel(), text: '' }]);
    const broken = given !== undefined && !Array.isArray(given);
    const foot = h('section', { class: 'sgrp st-greetfoot' }, h('div', { class: 'gt' }, `Greetings · ${list.length} of ${LIMIT.count}`),
        h('div', { class: 'srow', dataset: { key: 'greetings' } },
            h('span', { class: 'lb' }, h('b', broken ? 'The greetings are not a list' : (list.length ? 'Another opening' : 'No greetings')),
                h('small', 'The first greeting is the card\'s first message, the rest its alternates. Export card needs at least one')),
            h('span', { class: 'ctl' }, broken
                ? h('button', { type: 'button', class: 'btn2 dng st-gdrop', onClick: () => put(['greetings'], undefined) }, 'Remove')
                : h('button', { type: 'button', class: 'btn2 st-gadd', disabled: list.length >= LIMIT.count, onClick: add }, '+ Add a greeting'))));
    setProblem(foot.querySelector('[data-key="greetings"]'), problemAt(ctx, 'greetings', true));
    return [cardTextCard(start, ctx, put), ...list.map((_, at) => greetingCard(list, at, start, ctx, put)), foot];
}
