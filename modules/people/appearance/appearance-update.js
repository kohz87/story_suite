/* Appearance update rules: form/local reconciliation, omitted physical-trait carry, and applying a
   scanner flat/form/current-form update into the canonical model. A pure part of appearance.js (same
   owner, moved without change); appearance.js keeps the public facade and re-exports every public name.
   Never imports appearance.js. */
import {
    DURABLE_PROFILE_LIMITS,
    normalizeName,
    durableSeedGrounded,
    durableRefinementCandidateGrounded,
    groundedAppearanceCorrection,
    isSafeUnmarkedDurableRefinement,
    isSafeUnmarkedDurableReplacement,
} from '../core/core-mechanics.js';
import { APPEARANCE_FORM_LIMIT, APPEARANCE_MODEL_VERSION, appearanceText, clean, combineAppearance, formKey, formState, hasOwn, sameAppearance, stripOverallPrefix } from './appearance-text.js';
import { agreeWithStoredAge, appendedLooks, attemptsExtension, withSplitLook } from './appearance-fill.js';
import { filledGuess, guessedTraits, mergeRefinement, physicalTraitSwaps, settledGuess, preserveOmittedPhysicalTraits, statedGrowth, withoutSharedPieces, withoutTraitSwaps } from './appearance-physical.js';
import { groundedTraitEvent } from '../core/core-durable-grounding.js';
import { completeFormWithShared, currentPresentationText, normalizeAppearanceForms, normalizeAppearanceModel, resolveNpcAppearance } from './appearance-model.js';
import { foldEverydayForms, isEverydayForm } from './appearance-model-parts/everyday.js';
import { carryAgeToForms } from './appearance-physical-parts/age-carry.js';

// A new form that is their own body: its look is their own Look (the same words), or its name is their everyday self with a person word ("Human child",
// "Human girl") while their own Look describes a person.
const PERSON_WORD = /(?<![\p{L}])(?:girl|boy|man|woman|child|kid|lad|lass|maiden|person)(?![\p{L}])/iu;
const squash = text => String(text ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function isOwnBodyForm(form, overall) {
    const own = squash(overall);
    if (own && squash(form.appearance) === own) return true;
    const key = formKey(form.name);
    return /^human\b/.test(key) && PERSON_WORD.test(key.replace(/^human\s*/, '')) && (PERSON_WORD.test(own) || /\bhuman\b/.test(own));
}

function reconcileFormAppearance(existing, update, context = '', npc = {}) {
    const current = appearanceText(existing);
    const incoming = appearanceText(update?.appearance);
    if (!incoming) return current;
    if (!current) return context && !durableSeedGrounded(incoming, context) ? '' : incoming;
    if (normalizeName(current) === normalizeName(incoming)) return current;
    const state = formState(update?.state);
    if (state === 'change') {
        const reason = clean(update?.reason, 500);
        if (!reason || (context && (!durableSeedGrounded(reason, context) || !durableSeedGrounded(incoming, context)))) return current;
        const swaps = physicalTraitSwaps(current, incoming, guessedTraits(npc));
        if (swaps.length && !groundedTraitEvent(npc, swaps.map(swap => swap.said).join(' '), reason, context)) return current;
        return incoming;
    }
    // (card traits win) A refine keeps every established physical value.
    const kept = withoutTraitSwaps(current, incoming, guessedTraits(npc)).text;
    if (!kept) return current;
    const compatible = state === 'refine'
        ? (isSafeUnmarkedDurableRefinement(current, kept)
            || groundedAppearanceCorrection(current, kept, context))
        : isSafeUnmarkedDurableReplacement(current, kept);
    if (!compatible || (context && !durableRefinementCandidateGrounded('appearance', current, kept, context))) return current;
    return mergeRefinement(current, kept, DURABLE_PROFILE_LIMITS?.appearance || 800);
}

// The core merge applies an accepted flat Appearance update before this model sees it, so the
// flat-slot protection above would compare against text that already lost its physical traits.
// Carry them forward from the pre-scan record. Form slots keep their own text and are protected
// inside applyAppearanceUpdate.
export function carryOmittedPhysicalTraits(previous = {}, next = {}) {
    const prior = normalizeAppearanceModel(previous);
    const model = normalizeAppearanceModel(next);
    if (prior.currentForm || prior.currentFormUnknown || model.currentForm || model.currentFormUnknown) return next;
    const before = appearanceText(prior.appearance);
    const after = appearanceText(next.appearance);
    if (!before || !after || sameAppearance(before, after)) return next;
    const appearance = preserveOmittedPhysicalTraits(before, after, { alsoPresent: model.overallAppearance });
    return appearance === after ? next : { ...next, appearance };
}

/**
 * The durable look the scan refused (NSDMAP2 §5): `before`/`after` are a person's overallAppearance before and after the scan's
 * update, `rawUpdate` the scanner's row. → { incoming } when a look was already set, the row offered a different one and the
 * record still holds the old one (no accepted refinement, no grounded `change`); { incoming, swaps } when the record took the
 * rest of it but kept a trait the row swapped (physicalTraitSwaps: [{ trait, said, kept }]); otherwise null. Forms never count.
 */
export function rejectedOverallLook(before, after, rawUpdate = {}) {
    const held = appearanceText(before);
    if (!held || !rawUpdate || typeof rawUpdate !== 'object') return null;
    if (!hasOwn(rawUpdate, 'overallAppearance') && !hasOwn(rawUpdate, 'overall_appearance')) return null;
    const incoming = appearanceText(rawUpdate.overallAppearance ?? rawUpdate.overall_appearance);
    if (!incoming || normalizeName(incoming) === normalizeName(held)) return null;
    if (normalizeName(appearanceText(after)) === normalizeName(held)) return { incoming };
    // (card traits win) The rest of a refine was taken but a trait it swapped was kept: { incoming, swaps } names each.
    const swaps = physicalTraitSwaps(after, incoming);
    return swaps.length ? { incoming, swaps } : null;
}

export function applyAppearanceUpdate(record = {}, rawUpdate = {}, { locked = false, context = '', seedContext = '', fillBlank = false, statedGrowth: readGrowth = false } = {}) {
    const next = normalizeAppearanceModel(record, { locked });
    if (locked || !rawUpdate || typeof rawUpdate !== 'object') return { ...next, appearance: resolveNpcAppearance(next) };
    const priorOverall = next.overallAppearance;

    const overallProvided = hasOwn(rawUpdate, 'overallAppearance') || hasOwn(rawUpdate, 'overall_appearance');
    if (overallProvided) {
        const incoming = appearanceText(rawUpdate.overallAppearance ?? rawUpdate.overall_appearance);
        if (!next.overallAppearance) {
            // First physical features may come from anywhere in the scene (an NPC is often
            // introduced before it is named) or from the NPC's own stored appearance, when enduring
            // traits move out of the current-presentation slot. Changes to established features
            // below stay grounded in story text about this NPC.
            const narration = String(seedContext || context || '').trim();
            const seedSupport = narration
                ? [narration, next.appearance, next.unclassifiedAppearance, ...next.appearanceForms.map(form => form.appearance)].filter(Boolean).join(' ')
                : '';
            // fillBlank (the Refresh of a new person, appearance-fill.js): this BLANK slot takes a fitted look without quoted support.
            if (fillBlank || !seedSupport || durableSeedGrounded(incoming, seedSupport)) next.overallAppearance = fillBlank ? agreeWithStoredAge(incoming, record) : incoming;
        } else if (fillBlank && attemptsExtension(next.overallAppearance, incoming)) {
            // A fill call (appearance-fill.js): the written text survives word for word and only a missing hair/eyes/build is added;
            // an extension that does not pass (clash, over the limit, a changed word) leaves the record as it is.
            next.overallAppearance = appendedLooks(next.overallAppearance, incoming) || next.overallAppearance;
        } else if (incoming && normalizeName(incoming) !== normalizeName(next.overallAppearance)) {
            const reason = clean(rawUpdate.overallAppearanceReason ?? rawUpdate.overall_appearance_reason, 500);
            // The reader's own Refresh: growth the story states is no trait swap, and what was outgrown is not carried (statedGrowth).
            const growth = readGrowth ? statedGrowth(record, next.overallAppearance, incoming, reason, context) : null;
            const replaceable = growth?.size ? new Set([...(guessedTraits(record) || []), ...growth]) : guessedTraits(record);
            const swaps = physicalTraitSwaps(next.overallAppearance, incoming, replaceable);
            // (a refine cannot make a clause larger: with nothing else swapped, stated growth is the change it is)
            const state = growth?.size && !swaps.length ? 'change' : formState(rawUpdate.overallAppearanceState ?? rawUpdate.overall_appearance_state);
            if (state === 'change') {
                if (reason && (!swaps.length || groundedTraitEvent(record, swaps.map(swap => swap.said).join(' '), reason, context))
                    && (!context || (durableSeedGrounded(reason, context) && durableSeedGrounded(incoming, context)))) {
                    next.overallAppearance = preserveOmittedPhysicalTraits(next.overallAppearance, incoming, { outgrown: Boolean(growth) });
                }
            } else {
                // (card traits win) A refine or correction never swaps a trait the pack card names (the card's brown eyes stay brown when the
                // narrator writes "pale eyes"): the held clause stays and the rest of the refine is weighed; none of it when it cannot be.
                const kept = withoutTraitSwaps(next.overallAppearance, incoming, replaceable).text;
                const compatible = kept && (state === 'refine'
                    ? (isSafeUnmarkedDurableRefinement(next.overallAppearance, kept)
                        || groundedAppearanceCorrection(next.overallAppearance, kept, context))
                    : isSafeUnmarkedDurableReplacement(next.overallAppearance, kept));
                if (compatible && (!context || durableRefinementCandidateGrounded('appearance', next.overallAppearance, kept, context))) {
                    next.overallAppearance = mergeRefinement(next.overallAppearance, kept, DURABLE_PROFILE_LIMITS?.appearance || 800);
                }
            }
        }
    }

    const formsProvided = hasOwn(rawUpdate, 'appearanceForms') || hasOwn(rawUpdate, 'appearance_forms');
    // (owner, 4 Dec: a Refresh gave Ys a "Human child" form that was her own Look word for word: a new form that is their own body is no form)
    const ownBody = new Set();
    if (formsProvided) {
        for (const form of normalizeAppearanceForms(rawUpdate.appearanceForms ?? rawUpdate.appearance_forms, { updates: true })) {
            const index = next.appearanceForms.findIndex(item => formKey(item.name) === formKey(form.name));
            if (index < 0 && isOwnBodyForm(form, next.overallAppearance)) { ownBody.add(formKey(form.name)); continue; }
            if (index >= 0) {
                const held = next.appearanceForms[index];
                const reconciled = reconcileFormAppearance(held.appearance, form, context, record);
                // (the update's body holds only when its text was taken as it is)
                const body = form.body && reconciled === appearanceText(form.appearance) ? form.body : (held.body || 'own');
                // A form on their own body ('same') is only its change: no body trait is carried into it.
                const appearance = body === 'same' ? reconciled : preserveOmittedPhysicalTraits(held.appearance, reconciled);
                if (appearance) next.appearanceForms[index] = { ...held, name: held.name || form.name, appearance, body };
            } else if (next.appearanceForms.length < APPEARANCE_FORM_LIMIT) {
                const appearance = reconcileFormAppearance('', form, context, record);
                // (a change on their own body is never padded with the shared body)
                if (appearance) next.appearanceForms.push({ name: form.name, appearance: overallProvided && form.body !== 'same' ? completeFormWithShared(next.overallAppearance, appearance) : appearance, ...(form.body ? { body: form.body } : {}) });
            }
        }
        // (their everyday self is no form: a new one without a body named for it folds into Look and Wears, ./appearance-model-parts/everyday.js)
        Object.assign(next, foldEverydayForms(next));
    }

    const currentStateRaw = String(rawUpdate.currentFormState ?? rawUpdate.current_form_state ?? '').trim().toLowerCase();
    const named = clean(rawUpdate.currentForm ?? rawUpdate.current_form, 120);
    // (a current form naming their own self that no form lists, or "" with "select", is their own self)
    const incomingCurrent = named && (isEverydayForm(named) || ownBody.has(formKey(named))) && !next.appearanceForms.some(form => formKey(form.name) === formKey(named)) ? '' : named;
    const selecting = ['select', 'switch', 'change', 'current'].includes(currentStateRaw);
    const toSelf = (Boolean(named) && !incomingCurrent) || (selecting && !named && (hasOwn(rawUpdate, 'currentForm') || hasOwn(rawUpdate, 'current_form')));
    const currentAppearanceProvided = hasOwn(rawUpdate, 'appearance');
    if (['unknown', 'unspecified', 'clear'].includes(currentStateRaw)) {
        next.currentForm = '';
        next.currentFormUnknown = true;
        const incomingAppearance = appearanceText(rawUpdate.appearance);
        const reason = clean(rawUpdate.appearanceReason ?? rawUpdate.appearance_reason ?? rawUpdate.currentFormReason ?? rawUpdate.current_form_reason, 500);
        const explicitChange = formState(rawUpdate.appearanceState ?? rawUpdate.appearance_state) === 'change';
        next.unclassifiedAppearance = currentAppearanceProvided
            && incomingAppearance
            && (!context || durableSeedGrounded(incomingAppearance, context))
            && (!explicitChange || (reason && (!context || durableSeedGrounded(reason, context))))
            ? incomingAppearance
            : '';
        next.appearance = '';
    } else if (incomingCurrent || selecting || toSelf) {
        const before = next.currentForm;
        if (incomingCurrent) next.currentForm = incomingCurrent;
        else if (toSelf) next.currentForm = '';
        next.currentFormUnknown = false;
        // A named form owns its own anatomy. Do not carry the old compatibility scalar across
        // a switch, since that scalar may describe the previous form; their own self, or a form
        // on their own body, keeps what they wore.
        if (!currentAppearanceProvided && (incomingCurrent || formKey(before) !== formKey(next.currentForm))) {
            const target = next.appearanceForms.find(form => formKey(form.name) === formKey(next.currentForm));
            next.appearance = !next.currentForm || target?.body === 'same' ? currentPresentationText(record) : '';
        }
    }
    // A valid flat appearance update describes the CURRENT presentation. Reconcile it into
    // that canonical slot before resolving the compatibility/display scalar, so a selected
    // named form cannot replay stale clothing or anatomy over an accepted current update.
    if (currentAppearanceProvided) {
        const incomingAppearance = appearanceText(rawUpdate.appearance);
        if (incomingAppearance) {
            const localAppearance = stripOverallPrefix(incomingAppearance, next.overallAppearance) || incomingAppearance;
            const update = {
                appearance: localAppearance,
                state: rawUpdate.appearanceState ?? rawUpdate.appearance_state,
                reason: rawUpdate.appearanceReason ?? rawUpdate.appearance_reason,
            };
            const index = next.currentForm ? next.appearanceForms.findIndex(form => formKey(form.name) === formKey(next.currentForm)) : -1;
            if (index >= 0 && next.appearanceForms[index].body === 'same') {
                // In a form on their own body the update is what they wear: the body and the change stay where they are.
                const body = combineAppearance(next.overallAppearance, next.appearanceForms[index].appearance);
                const previous = stripOverallPrefix(next.appearance, body);
                const wears = { ...update, appearance: stripOverallPrefix(incomingAppearance, body) || incomingAppearance };
                next.appearance = withoutSharedPieces(preserveOmittedPhysicalTraits(previous, reconcileFormAppearance(previous, wears, context, record), { alsoPresent: body }), body);
            } else if (next.currentForm) {
                if (index >= 0) {
                    // A named form is its own complete appearance, so the reconciled current text is
                    // stored as given, with omitted body traits carried from the form.
                    const existingLocal = next.appearanceForms[index].appearance;
                    const resolved = reconcileFormAppearance(existingLocal, { ...update, appearance: incomingAppearance }, context, record);
                    const appearance = preserveOmittedPhysicalTraits(existingLocal, resolved);
                    if (appearance) next.appearanceForms[index] = { ...next.appearanceForms[index], appearance };
                } else {
                    // A flat presentation may describe a selected-but-not-yet-established form,
                    // but it cannot fabricate that named form after its own form detail failed
                    // grounding. Keep the accepted current presentation in the compatibility slot.
                    next.appearance = reconcileFormAppearance('', { ...update, appearance: incomingAppearance }, context, record);
                }
            } else if (next.currentFormUnknown) {
                const previous = next.unclassifiedAppearance;
                const standalone = next.appearanceForms.length > 0;
                next.unclassifiedAppearance = preserveOmittedPhysicalTraits(previous,
                    reconcileFormAppearance(previous, standalone ? { ...update, appearance: incomingAppearance } : update, context, record),
                    { alsoPresent: standalone ? '' : next.overallAppearance });
            } else {
                // Without a selected/unknown form the shared physical features are prepended when resolved,
                // so traits already held there are not carried into the current presentation again.
                const previous = next.appearance;
                next.appearance = withoutSharedPieces(
                    preserveOmittedPhysicalTraits(previous, reconcileFormAppearance(previous, update, fillBlank && !previous ? '' : context, record), { alsoPresent: next.overallAppearance }),
                    next.overallAppearance,
                );
            }
        }
    }

    // New or changed physical features own their traits: the current presentation of an NPC without
    // a selected form stops repeating pieces they already cover.
    if (next.overallAppearance && next.overallAppearance !== priorOverall && !next.currentForm && !next.currentFormUnknown) {
        next.appearance = withoutSharedPieces(stripOverallPrefix(next.appearance, priorOverall), next.overallAppearance);
    }
    // A body the scan left in the clothes field (overallAppearance blank or short) moves to overallAppearance, in its own words (appearance-fill.js splitLook).
    if (!next.currentForm && !next.currentFormUnknown && !next.appearanceForms.length) {
        const split = withSplitLook({ ...record, ...next });
        if (split.overallAppearance !== next.overallAppearance) { next.overallAppearance = split.overallAppearance; next.appearance = split.appearance; }
    }
    next.appearanceModelVersion = APPEARANCE_MODEL_VERSION;
    // (owner, 3 Dec) the person's other forms follow a change of age in the one they are in (age-carry.js).
    const formKeyNow = formKey(next.currentForm ?? '');
    const formBefore = formKeyNow ? (Array.isArray(record.appearanceForms) ? record.appearanceForms : []).find(form => formKey(form?.name) === formKeyNow) : null;
    const formAfter = formKeyNow ? next.appearanceForms.find(form => formKey(form?.name) === formKeyNow) : null;
    if (formBefore && formAfter) next.appearanceForms = carryAgeToForms(next.appearanceForms, next.currentForm, formBefore.appearance, formAfter.appearance);
    // (card traits win) Provenance of a fill guess: what a fill call newly wrote is replaceable, a story-given value is not.
    const lookBefore = [priorOverall, record.appearance].filter(Boolean).join('; ');
    const lookAfter = [next.overallAppearance, next.appearance].filter(Boolean).join('; ');
    const guess = fillBlank ? filledGuess(record, lookBefore, lookAfter) : settledGuess(record, lookBefore, lookAfter);
    if (guess.join() !== (Array.isArray(record.lookGuess) ? record.lookGuess : []).join()) next.lookGuess = guess;
    next.appearance = resolveNpcAppearance(next);
    return next;
}
