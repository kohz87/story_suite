// The Packs and trackers page's commands for the port: switch a pack on or off, import a pack file or the lorebook's packs, remove a pack, and use a data module in this chat.

import { importPicked, importFromLorebook } from '../../packs/import-run.js';
import { makeLorebook } from '../../packs/lorebook-make/run.js';
import { makeCharacterCard } from '../../packs/card-make/run.js';

// The reader's own start rows on Settings › Start (packs/own.js): row key → the stored field.
const OWN_KEYS = Object.freeze({ 'packs.you.rankLabel': 'rankLabel', 'packs.start.money': 'money', 'packs.start.items': 'items' });

const NO = message => ({ ok: false, code: 'FAILED', message });

/**
 * `handle` = { packs (installed.js), readLorebook(), lore? ({ read() }), lorebooks? ({ books, settings }: the pack lorebook's SillyTavern side), characters? (st-adapter stCharacters()) }; `sdk` sends the data-module command.
 * `settings.set` `packs.on.<id>` (bool) switches a pack (a format 4 world or game: on picks it, off clears the pick); `packs.you.rankLabel`, `packs.start.money` and `packs.start.items` set the reader's own rank label and starting money and items; `settings.set` `packs.module.<module>` (true) uses a data module in this chat, as the old page's Enable did (`dm.pin` with the hashes read now);
 * `settings.action` `packs.migrate` (value: the module) moves a tracker to its pack's newer version (`dm.migrate`);
 * `settings.action` `packs.import` (value: the picked files) → `{ ok, text, errors }`, `packs.lorebook`, `packs.remove` (value: the pack id), `packs.lorebook.make`
 * (value: { id, use, confirmed, move }: Create or Update a world pack's lorebook and use it with the chat's character, or move it there from the chat lorebook → `{ ok, text, errors, confirm? }`), `packs.card.make`
 * (value: { id, another }: make a SillyTavern character from a world pack → `{ ok, text, errors, confirm?, taken?, other? }`; a settings action, not a story action).
 * Any other command is not this page's: returns null.
 */
export async function packsCommand(handle, sdk, type, payload) {
  const key = String(payload?.key ?? '');
  if (!key.startsWith('packs.') || (type !== 'settings.set' && type !== 'settings.action')) return null;
  const packs = handle?.packs;
  if (!packs) return NO('The engine has no packs to change.');
  if (type === 'settings.set' && key.startsWith('packs.on.')) {
    return (await packs.setEnabled(key.slice('packs.on.'.length), payload.value === true)) ? { ok: true } : NO('That pack is not installed.');
  }
  if (type === 'settings.set' && OWN_KEYS[key]) {
    return (await packs.setOwn(OWN_KEYS[key], payload.value)) ? { ok: true } : NO('That value cannot be used.');
  }
  if (type === 'settings.set' && key.startsWith('packs.module.')) {
    const module = key.slice('packs.module.'.length);
    const row = (sdk?.query?.('dataModules.setup', {}) ?? []).find(item => item?.module === module);
    if (payload.value !== true) return NO('A data module in use cannot be switched off here.');
    if (!row || row.pinned || row.available === false) return NO('That data module cannot be used now.');
    return sdk.command('dm.pin', { module, hash: row.hash, packHash: row.packHash, subjects: [] });
  }
  if (type !== 'settings.action') return null;
  // Migrate: the chat's tracker takes its pack's newer definition (the old values are kept; the added fields start at their defaults).
  if (key === 'packs.migrate') {
    const row = (sdk?.query?.('dataModules.setup', {}) ?? []).find(item => item?.module === String(payload.value ?? ''));
    if (!row || row.status !== 'Migration available') return NO('That tracker has no newer version to move to.');
    return sdk.command('dm.migrate', { module: row.module, hash: row.hash, packHash: row.packHash });
  }
  if (key === 'packs.import') {
    const done = await importPicked(packs, payload.value);
    return done ? { ok: done.errors.length === 0, ...done } : NO('No file was picked.');
  }
  if (key === 'packs.lorebook') { const done = await importFromLorebook(packs, handle.readLorebook, handle.lore ?? null); return { ok: done.errors.length === 0, ...done }; }
  if (key === 'packs.lorebook.make') return handle.lorebooks ? makeLorebook({ packs, ...handle.lorebooks }, payload.value ?? {}) : NO('SillyTavern lorebooks are not available here.');
  if (key === 'packs.card.make') return handle.lorebooks && handle.characters ? makeCharacterCard({ packs, ...handle.lorebooks, characters: handle.characters }, payload.value ?? {}) : NO('SillyTavern characters are not available here.');
  if (key === 'packs.remove') {
    const id = String(payload.value ?? '');
    const name = packs.list().find(pack => pack.id === id)?.name ?? id;
    await packs.remove(id);
    return { ok: true, text: `Removed ${name}.`, errors: [] };
  }
  return null;
}
