// The `profile` settings field type (MODULES §G): what its dropdown offers (the view draws it, ui/select/connections.js): SillyTavern's
// Connection Manager profiles plus "Same as chat", for the connection a module's sdk.callModel uses. It stores the
// profile's name ('' for the chat's connection). The list is read when the field is drawn
// (listProfiles: names only, never a profile's address or key).

import { listProfiles, profileName } from '../model-call.js';

export const PROFILE_TEXT = Object.freeze({
    same: 'Same as chat',
    missing: '{name} (not found)',
    none: 'There are no connection profiles yet, so calls use the chat\'s connection. Make one in SillyTavern\'s Connection Manager to pick it here.',
    gone: 'The profile "{name}" is not in the Connection Manager any more; calls with it fail until you pick another.',
});

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => (Object.hasOwn(values, key) ? String(values[key]) : all));

/**
 * What the field shows for the stored `value`: { options: [{ value, label }], selected, note }. The first
 * option is "Same as chat" (''); then the profiles by name; a stored name no profile has any more stays
 * as an option ("… (not found)"), so it is not changed behind the reader's back. `note` is a plain
 * sentence, or '' when there is nothing to say: no Connection Manager, it is turned off, no profiles, or
 * the stored one is gone. `list` is listProfiles()'s answer (read from SillyTavern by default).
 */
export function profileChoices(value, list = listProfiles()) {
    const selected = profileName(value);
    const usable = list?.usable === true;
    const names = [];
    for (const profile of usable && Array.isArray(list.profiles) ? list.profiles : []) {
        const name = profileName(profile?.name);
        if (name && !names.includes(name)) names.push(name);
    }
    const options = [{ value: '', label: PROFILE_TEXT.same }, ...names.map(name => ({ value: name, label: name }))];
    const known = !selected || names.includes(selected);
    if (!known) options.push({ value: selected, label: fill(PROFILE_TEXT.missing, { name: selected }) });
    let note = '';
    if (!usable) note = String(list?.why || PROFILE_TEXT.none);
    else if (!names.length && !selected) note = PROFILE_TEXT.none;
    else if (!known) note = fill(PROFILE_TEXT.gone, { name: selected });
    return { options, selected, note };
}
