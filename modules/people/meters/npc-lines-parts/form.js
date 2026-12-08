// A `~ npc Name | form: …` label (rule mark npcForm; owner, 4 Dec): `form: Azure Dragon | look: …` stores that form with the look and puts the person in
// it (their own Look stays), `form: Azure Dragon` alone switches to a form they have, and `form: own` (self, own body, their own name, or a name for
// their everyday self such as Human, ../../appearance/appearance-model-parts/everyday.js) takes them back to their own body, where a look on the same
// line is their own Look and Wears (./look-base.js). The write itself is ../../domain/form-write.js.
import { APPEARANCE_FORM_LIMIT, formKey } from '../../appearance/appearance-text.js';
import { normalizeAppearanceModel } from '../../appearance/appearance-model.js';
import { isEverydayForm } from '../../appearance/appearance-model-parts/everyday.js';
import { clean } from '../npc-meters-config.js';

const OWN = /^(?:(?:their|her|his|my) )?(?:own|self|own (?:body|form|self|shape))$/;
// (a Look that already describes a person: a dragon whose own body the reader set as the girl, so "Human" is that body, not a second one)
const PERSON = /(?<![\p{L}])(?:human|girl|boy|man|woman|child|lad|lass|maiden|person)(?![\p{L}])/iu;

// Whether `name` is their own body: the own words, their name or another name, or an everyday name ("Human") no stored form has. A "Human" for
// someone whose own Look is not a person (a dragon's human shape) is a form: Human is their own body when their stated species is human, their own Look
// describes a person, or nothing about them is known yet.
function isOwn(name, dossier, forms) {
    const key = formKey(name);
    if (OWN.test(key)) return true;
    if ([dossier?.name, ...(Array.isArray(dossier?.aliases) ? dossier.aliases : [])].some(other => formKey(other) === key)) return true;
    if (!isEverydayForm(name) || forms.some(form => formKey(form.name) === key)) return false;
    const species = String(dossier?.species ?? '').trim();
    const own = String(dossier?.overallAppearance ?? '').trim();
    return !/human/i.test(key) || /human/i.test(species) || PERSON.test(own) || (!species && !own);
}

/**
 * The fields a `form:` label writes beside the line's look (`set.appearance`), as { set, problems, own, takes }: `set.form` is the form's name ('' their own
 * body) and `set.formLook` its look; `takes`: the look is the form's, not their own. A form name they do not have, with no look, is a problem and writes nothing.
 */
export function formFields(raw, set, dossier) {
    const name = clean(raw, 120);
    if (!name) return { set: {}, problems: [`form: "${clean(raw, 40)}" says nothing; not used.`], own: false, takes: false };
    const forms = normalizeAppearanceModel(dossier ?? {}).appearanceForms;
    if (isOwn(name, dossier, forms)) return { set: { form: '' }, problems: [], own: true, takes: false };
    const held = forms.find(form => formKey(form.name) === formKey(name));
    const look = set.appearance;
    const who = clean(dossier?.name, 40) || 'they';
    if (!held && !look) return { set: {}, problems: [`form: "${name}" is not one of ${who}'s forms; write | look: with it to store it.`], own: false, takes: true };
    if (!held && Math.max(forms.length, Array.isArray(dossier?.appearanceForms) ? dossier.appearanceForms.length : 0) >= APPEARANCE_FORM_LIMIT) return { set: {}, problems: [`form: "${name}" not stored; ${who} has ${APPEARANCE_FORM_LIMIT} forms already.`], own: false, takes: true };
    return { set: look ? { form: held?.name ?? name, formLook: look } : { form: held.name }, problems: [], own: false, takes: true };
}
