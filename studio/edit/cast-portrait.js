// The cast editor's portrait group: a person's picture, or one of their forms' (`forms[n].portrait`), added or replaced from a picked file and kept beside the pack's JSON (ctx.setPortrait).
// A picture is taken as the game's install takes it (packs/portraits.js): WebP, PNG or JPEG read from its first bytes, at most 10 MB picked;
// one over 150 KB is made smaller with packs/portrait-fit.js (long side at most 1200 px, WebP) and one already that small is kept byte for byte.

import { h } from '../../ui/kit/dom.js';
import { PORTRAIT_LIMITS } from '../../packs/limits.js';
import { FitProblem, MAX_PIXELS, browserImageIo, fitPortrait, imageSize } from '../../packs/portrait-fit.js';
import { sniffImage } from '../../packs/portraits.js';

const kb = bytes => `${Math.max(1, Math.round(bytes / 1024))} KB`;
const mb = bytes => `${Math.round((bytes / 1048576) * 10) / 10} MB`;

/**
 * A picked file's bytes as the pack would keep them. `bytes`: the file; `imageIo`: `bytes → io` (portrait-fit.js; null: no decoder).
 * → `{ ok: true, bytes, type: 'webp' | 'png' | 'jpg' }` or `{ ok: false, refusal }` in words.
 */
export async function fitPicked(bytes, imageIo) {
    if (!(bytes instanceof Uint8Array) || !bytes.length) return { ok: false, refusal: 'The picture is empty.' };
    const limit = typeof imageIo === 'function' ? PORTRAIT_LIMITS.source : PORTRAIT_LIMITS.bytes;
    if (bytes.length > limit) return { ok: false, refusal: `The picture is ${typeof imageIo === 'function' ? mb(bytes.length) : kb(bytes.length)}; a portrait may be picked at up to ${typeof imageIo === 'function' ? mb(limit) : kb(limit)}.` };
    const type = sniffImage(bytes);
    if (!type) return { ok: false, refusal: 'The picture is not a WebP, PNG or JPEG image.' };
    if (bytes.length <= PORTRAIT_LIMITS.bytes) return { ok: true, bytes, type };
    const size = imageSize(bytes, type);
    if (size && size.width * size.height > MAX_PIXELS) return { ok: false, refusal: `The picture has ${size.width} × ${size.height} pixels, too many to make smaller here (at most ${Math.round(MAX_PIXELS / 1e6)} million).` };
    let io;
    try {
        io = imageIo(bytes);
        const out = await fitPortrait(io);
        return { ok: true, bytes: out.bytes, type: out.type };
    } catch (error) {
        return { ok: false, refusal: error instanceof FitProblem ? `The picture ${error.message}.` : `The picture could not be made smaller (${error?.message ?? error}).` };
    } finally {
        try { io?.close?.(); } catch { /* freed anyway */ }
    }
}

// The picture files the pack's lore figures name (a lore entry's `portrait`): a cast picture never takes one's name, and removing one never drops it.
const loreFiles = ctx => new Set((ctx.doc?.doc?.content?.lore ?? ctx.doc?.content?.lore ?? []).map(entry => entry?.portrait).filter(name => typeof name === 'string' && name));

// The file name a picture of `type` is kept under: the person's own name when its type matches (and no lore figure names it too), else "<id>.<type>"
// (free among the cast's and the lore figures').
// `record`: the person or the form that holds the picture; `others`: the files every other person and form names; `base`: the name without its type.
function nameFor(record, base, others, type, lore = new Set()) {
    const own = typeof record.portrait === 'string' ? record.portrait : '';
    const same = own.replace(/\.jpeg$/i, '.jpg').toLowerCase().endsWith(`.${type}`);
    if (own && same && !lore.has(own)) return own;
    const taken = new Set([...others, ...lore]);
    let name = `${base}.${type}`;
    for (let n = 2; taken.has(name); n++) name = `${base}-${n}.${type}`;
    return name;
}

const formsOf = person => (Array.isArray(person?.forms) ? person.forms : []);
const slug = text => String(text ?? '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20).replace(/-+$/, '');

/**
 * The portrait group for `person` (at `where`, one of `list`). `kit`: `{ ctx, tell(text), say?(text), imageIo? }`
 * (`imageIo` defaults to the browser's; `say` shows a note after a change, which draws the page again; default `tell`). Picking a file
 * is one ctx.setPortrait step: the picture, `portrait` when the name changes, and the old picture when no one else names it. Remove is
 * one step too: the field and, if unshared, the picture. `form`: the place of one of their forms in `person.forms`: the group is that form's picture.
 */
export function portraitGroup(person, where, list, kit, form = null) {
    const { ctx, tell } = kit;
    const say = kit.say ?? tell;
    const record = form === null ? person : person.forms[form];
    const path = [...(form === null ? where : [...where, 'forms', form]), 'portrait'];
    const base = `${String(person.id ?? 'person').slice(0, form === null ? 50 : 30)}${form === null ? '' : `-${slug(record.name) || 'form'}`}`;
    const own = typeof record.portrait === 'string' ? record.portrait : null;
    const others = list.flatMap(other => [other, ...formsOf(other)]).filter(other => other !== record).map(other => other?.portrait);
    const shared = name => others.includes(name) || loreFiles(ctx).has(name);
    const status = h('small', { class: 'fine st-picnote', role: 'status' });
    const input = h('input', { type: 'file', accept: 'image/webp,image/png,image/jpeg', class: 'st-picfile', 'aria-label': `Pick a portrait for ${person.name ?? person.id ?? 'this person'}${form === null ? '' : `, ${record.name}`}`, hidden: true });
    const take = async () => {
        const file = input.files?.[0];
        if (!file) return null;
        status.textContent = 'Reading the picture…';
        let bytes;
        try { bytes = new Uint8Array(await file.arrayBuffer()); } catch { status.textContent = ''; return tell('The picture could not be read.'); }
        const fit = await fitPicked(bytes, kit.imageIo === undefined ? browserImageIo(globalThis) : kit.imageIo);
        status.textContent = '';
        if (!fit.ok) return tell(fit.refusal);
        const name = nameFor(record, base, others, fit.type, loreFiles(ctx));
        // One undo step: the picture, the field that names it and the old picture no one else names.
        const named = name !== own;
        const stored = ctx.setPortrait?.(name, fit.bytes, named ? { patches: [{ op: 'set', path, value: name }], drop: own && !shared(own) ? own : null } : {});
        if (!stored?.ok) return tell(stored?.refusal ?? 'The picture was not kept.');
        // The page was drawn again inside the step, so the note goes where a draw keeps it (kit.say), not into this group.
        if (fit.bytes.length < bytes.length) say(`Made smaller to fit: ${kb(fit.bytes.length)} (was ${kb(bytes.length)}).`);
        return name;
    };
    // `kit.pending` holds the running read, so a caller (a test) can wait for it.
    input.addEventListener('change', () => { kit.pending = take(); });
    const remove = () => {
        if (!own) return;
        const done = ctx.setPortrait?.(null, null, { patches: [{ op: 'remove', path }], drop: shared(own) ? null : own });
        if (!done?.ok) tell(done?.refusal ?? 'The portrait was not removed.');
    };
    const thumb = own ? ctx.portrait?.(own) ?? null : null;
    return h('section', { class: 'sgrp st-portrait', dataset: { key: form === null ? 'portrait' : `forms.${form}.portrait` } }, h('div', { class: 'gt' }, form === null ? 'Portrait' : `Portrait: ${record.name ?? `form ${form + 1}`}`),
        h('div', { class: 'srow' },
            h('span', { class: 'lb' }, thumb, h('b', own ?? 'No portrait'),
                form === null ? null : h('small', 'Shown while they are in this form. Without one, their own portrait is'),
                h('small', `WebP, PNG or JPEG. A picture over ${kb(PORTRAIT_LIMITS.bytes)} is made smaller, as the game does when it installs the pack`)),
            h('span', { class: 'ctl' }, input,
                h('button', { type: 'button', class: 'btn2 st-picadd', onClick: () => input.click() }, own ? 'Replace' : 'Add a portrait'),
                own ? h('button', { type: 'button', class: 'btn2 dng st-picdel', onClick: remove }, 'Remove') : null)),
        status);
}
