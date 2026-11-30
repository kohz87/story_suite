// The job: "Make a card from this pack", told in words: ask when a character of that name is there, make the pack's lorebook through the same
// code as "Create the lorebook" (never linking it to the open chat's character), build the card (packs/card-build.js), give it to
// SillyTavern's card import and check what SillyTavern kept. No character is ever written over.

import { buildCard } from '../card-build.js';
import { lorebookFromPack } from '../lorebook-make/convert.js';
import { makeLorebook } from '../lorebook-make/run.js';
import { cardRowState, freeName, keptName } from './plan.js';

const said = (ok, text, extra = {}) => ({ ok, text, errors: [], ...extra });
const reason = error => String(error?.message ?? error ?? 'it did not work');
const running = new Set();   // the packs a card is being made from: a second press meanwhile makes nothing

// The pack's lorebook → `{ name, note }` (name '' for a pack with no lore to put in one) or `{ stop }` with why no character is made. A book
// of an earlier version is linked as it is: replacing it loses the reader's edits, which only the lorebook row's Update asks about.
async function lorebookFor({ packs, books, settings }, id) {
    const { name, counts } = lorebookFromPack(packs.get(id));
    if (!counts.entries) return { name: '', note: '' };
    const done = await makeLorebook({ packs, books, settings }, { id, use: false });
    if (done.confirm) return { name, note: ` ${name} was already there from an earlier version and is left as it is: Update the lorebook refreshes it.` };
    return done.ok ? { name, note: '' } : { stop: done.text };
}

// What SillyTavern kept that is not what was sent, in words.
function lost(sent, kept) {
    const data = kept?.data ?? {};
    const alike = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    return [
        data.name !== sent.name && 'its name',
        data.first_mes !== sent.first_mes && 'its first message',
        !alike(data.alternate_greetings ?? [], sent.alternate_greetings) && 'its other greetings',
        sent.extensions.world && data.extensions?.world !== sent.extensions.world && 'its lorebook link',
    ].filter(Boolean);
}

async function make(deps, id, another) {
    const { packs, characters } = deps;
    const row = packs?.list?.().find(item => item.id === id);
    if (!row || row.kind !== 'world') return said(false, 'That world pack is not installed.');
    const state = cardRowState(row);
    const written = packs.written(id);
    if (!state.on || !packs.get(id) || !written) return said(false, state.note);
    if (characters.busy()) return said(false, 'A reply is being written. Wait for it to finish, then press again.');
    const own = keptName(JSON.parse(buildCard(written).json).name) || keptName(row.name) || id;
    let taken;
    try { taken = await characters.names(); } catch (error) { return said(false, `SillyTavern’s characters could not be read (${reason(error)}). No character was made.`); }
    const name = freeName(own, taken);
    if (name !== own && !another) return said(false, `A character named ${own} is already there. It is left as it is.`, { confirm: true, taken: own, other: name });
    let book;
    try { book = await lorebookFor(deps, id); } catch (error) { book = { stop: reason(error) }; }
    if (book.stop) return said(false, `No character was made. ${book.stop}`);
    const card = buildCard(written, { lorebook: book.name || false, name });
    const sent = JSON.parse(card.json).data;
    let avatar;
    try { avatar = await characters.importCard(card.json, `${card.base}.json`); } catch (error) { return said(false, `No character was made (${reason(error)}).`); }
    let missing;
    try { missing = lost(sent, await characters.read(avatar)); } catch (error) { missing = null; }
    let listed = true;
    try { await characters.refresh(); } catch { listed = false; }
    const reload = listed ? '' : ' Reload SillyTavern to see it in the character list.';
    if (missing === null) return said(false, `${name} was made, but it could not be read back: check it in SillyTavern.${reload}`);
    if (missing.length) return said(false, `${name} was made, but SillyTavern did not keep ${missing.join(', ')}.${reload}`);
    const count = 1 + sent.alternate_greetings.length;
    const linked = book.name ? `, linked to the lorebook ${book.name}` : '';
    return said(true, `Made the character ${name} with ${count} ${count === 1 ? 'greeting' : 'greetings'}${linked}.${book.note}${reload}`, { avatar });
}

/**
 * `deps` = { packs (installed.js: `list()`, `get(id)`, `written(id)`), books and settings (as makeLorebook takes them), characters
 * (st-adapter stCharacters()) }; `request` = { id, another }. → `{ ok, text, errors }`; `confirm: true` with `taken` and `other` (the name
 * another one would get) when a character of that name is there and `another` was not said; `avatar` (the new card's file) when made.
 */
export async function makeCharacterCard(deps, { id, another = false } = {}) {
    const key = String(id ?? '');
    if (running.has(key)) return said(false, 'This card is being made already.');
    running.add(key);
    try { return await make(deps, key, another === true); } finally { running.delete(key); }
}
