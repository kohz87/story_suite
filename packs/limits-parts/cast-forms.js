// A world cast entry's forms (`forms: [{ name, look, body? }]`): `body` "same" is only what the form changes on the person's own body (a tail,
// wings; the look of `look` and `wears` stays under it), "own" a different body described in full (a dragon). A row without `body` is "same":
// packs write forms as changes (NPC State dossier/cast-dossier-parts/entry-story.js castForms).
export const CAST_FORM_FIELDS = Object.freeze(['name', 'look', 'body']);
export const CAST_FORM_BODIES = Object.freeze(['same', 'own']);
