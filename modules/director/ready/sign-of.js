// The sign a world pack gives one secret of someone: read live from the pack's own entry each time it is wanted, never copied into the chat.

import { flat } from '../../time/tracker/scene.js';
import { normalizeSecrets } from '../../people/meters/npc-meters-secrets-parts/notes.js';

/** The sign for the secret `note` of a dossier, '' for none: the note's own id in the pack, on the person the dossier was made from. `cast()`: packs.content's cast rows. */
export function packSign(dossier, note, cast) {
    const from = dossier?.castFrom;
    const packId = normalizeSecrets(dossier?.secrets).find(item => item.id === note)?.packId;
    const entry = from && packId ? cast().find(person => person?.id === from.id && person.pack === from.pack) : null;
    return flat(entry?.secrets?.find?.(secret => secret?.id === packId)?.sign);
}
