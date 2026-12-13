// The job: the Export card sheet: the JSON card, the PNG card with a picture (a portrait the Studio holds, or one picked for this export
// only, never kept in the pack) and the lorebook link, off until ticked. Each download checks the pack as it is at that moment.

import { h } from '../ui/kit/dom.js';
import { openSheet } from '../ui/kit/sheet.js';
import { buildCard, cardState } from './card-export.js';
import { cardPicture } from './card-picture.js';
import { writeCardPng } from './card-png.js';
import { castPortraitNames } from '../packs/portrait-names.js';
import { loreState } from './lorebook-export.js';

// The portraits the cast names and the Studio holds: `[{ name, bytes, label }]` (a card's picture is a cast portrait, never a lore figure's).
function heldPortraits(pack) {
    const cast = Array.isArray(pack.doc?.content?.cast) ? pack.doc.content.cast : [];
    return castPortraitNames(pack.doc).flatMap(name => {
        const file = pack.portraits.find(item => item.name === name);
        const inForm = item => (Array.isArray(item?.forms) ? item.forms : []).find(form => form?.portrait === name);
        const person = cast.find(item => item?.portrait === name) ?? cast.find(inForm);
        const form = person?.portrait === name ? null : inForm(person);
        return file ? [{ name, bytes: file.bytes, label: `${person?.name ?? person?.id ?? name}${form ? `, ${form.name}` : ''} (${name})` }] : [];
    });
}

const row = (title, hint, control, cls = '') => h('div', { class: `srow ${cls}`.trim() }, h('span', { class: 'lb' }, h('b', title), h('small', hint)), h('span', { class: 'ctl' }, control));

/**
 * Opens the sheet for `pack` (a session), or nothing when `cardState` says no once the pack is checked. `save(file, type)` downloads,
 * `say(text)` writes the Studio's note line. `draw(bytes) → PNG bytes` is the canvas step. Returns the sheet, or null.
 */
export function openCardSheet(pack, { save, say, draw = cardPicture }) {
    pack?.flush();
    if (!cardState(pack).on) return null;
    let png = null, shown = null, turn = 0;
    const forget = () => { if (shown) URL.revokeObjectURL(shown); shown = null; png = null; };
    const sheet = openSheet({}, { title: 'Export card', id: 'st-card', onClose: () => { turn++; forget(); } });
    const said = h('p', { class: 'st-problem', role: 'alert', hidden: true });
    const tell = message => { said.textContent = message; said.hidden = !message; };
    const lore = loreState(pack).on;
    const link = h('input', { type: 'checkbox', class: 'st-card-link', 'aria-label': 'Link the lorebook', disabled: !lore });
    const give = withPicture => {
        pack.flush();
        if (!cardState(pack).on || (withPicture && !png)) { tell('The pack has changed and the card cannot be exported now. Close this and look at the problems.'); return; }
        const card = buildCard(pack.doc, { lorebook: lore && link.checked });
        const file = withPicture ? { name: `${card.base}.png`, bytes: writeCardPng(png, card.json) } : { name: `${card.base}.json`, bytes: new TextEncoder().encode(card.json) };
        save(file, withPicture ? 'image/png' : 'application/json');
        say(`Exported ${file.name}.`);
        sheet.close();
    };
    const asJson = h('button', { type: 'button', class: 'btn2 st-card-json', onClick: () => give(false) }, 'Download JSON');
    const asPng = h('button', { type: 'button', class: 'btn2 st-card-png', disabled: true, onClick: () => give(true) }, 'Download PNG');
    const pngRow = row('PNG card', '', asPng);
    const needs = chosen => { pngRow.querySelector('small').textContent = chosen ? 'With the picture shown above.' : 'Choose a picture first.'; };
    const thumb = h('img', { class: 'st-card-thumb', alt: 'The card\'s picture', hidden: true });
    const take = async bytes => {
        const mine = ++turn;
        forget();
        asPng.disabled = true; thumb.hidden = true; needs(false);
        if (!bytes) { tell(''); return; }
        tell('');
        try {
            const made = await draw(await bytes());
            if (mine !== turn) return;
            png = made;
            shown = URL.createObjectURL(new Blob([made], { type: 'image/png' }));
            thumb.src = shown; thumb.hidden = false;
            asPng.disabled = false; needs(true);
        } catch (error) {
            if (mine === turn) tell(`The picture ${error?.message ?? 'cannot be used'}.`);
        }
    };
    const held = heldPortraits(pack);
    const upload = h('input', { type: 'file', class: 'st-card-file', accept: 'image/webp,image/png,image/jpeg', hidden: true, 'aria-label': 'Upload a picture for this card' });
    const pick = h('select', { class: 'sel2 st-card-pick', 'aria-label': 'Card picture' },
        h('option', { value: '' }, 'No picture'), held.map((item, at) => h('option', { value: String(at) }, item.label)));
    const uploaded = h('small', { class: 'fine st-card-uploaded', hidden: true });
    pick.addEventListener('change', () => {
        uploaded.hidden = true;
        const item = pick.value === '' ? null : held[Number(pick.value)];
        take(item ? () => item.bytes : null);
    });
    upload.addEventListener('change', () => {
        const file = upload.files?.[0];
        upload.value = '';
        if (!file) return;
        pick.value = '';
        uploaded.textContent = `Uploaded: ${file.name} (used for this export only)`; uploaded.hidden = false;
        take(async () => new Uint8Array(await file.arrayBuffer()));
    });
    needs(false);
    sheet.body.append(
        h('p', { class: 'fine' }, 'The card carries the card name, the description and the greetings you wrote, with each greeting\'s start line, and the pack\'s name, author and version. No cast, lore or secrets go in. Players install the pack separately.'),
        h('div', { class: 'st-card-form' },
            row('Link the lorebook', lore ? `Names "${buildCard(pack.doc, { lorebook: true }).base.replace(/-card$/, '-lorebook')}" in the card; whoever imports the card must import that lorebook too (Export lorebook).` : 'Off: this world has no lorebook to export.', link),
            row('JSON card', 'Without a picture.', asJson),
            row('Picture', 'For the PNG card. It is redrawn as a PNG, at most 1024 px on its long side.', [pick, h('button', { type: 'button', class: 'btn2 st-card-upload', onClick: () => upload.click() }, 'Upload…'), upload], 'st-card-picrow'),
            uploaded, thumb,
            pngRow),
        said);
    return sheet;
}
