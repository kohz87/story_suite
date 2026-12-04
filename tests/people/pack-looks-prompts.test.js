// The owner-approved wording (3 Dec) for looks in the pack's structure, in every prompt that asks for looks: Look is the person's own body, a form only
// what it changes (body "same") or a different body in full (body "own"), and their everyday self is no form. The JSON shape names the body.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBackfillPrompt, buildDossierImportPrompt, buildProfileRefreshPrompt, buildScannerPrompt, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { PROFILE_STYLE_LINE } from '../../modules/people/core/core-prompts-targeted.js';

const FORM_RULES = 'overallAppearance is always the person\'s own body (kind, age look, build, hair, eyes, marks) and appearance what they wear, forms or not. Their everyday self is not a form. A named form is only what it changes: appearanceForms:[{name,appearance,body:"same|own",state:"refine|change",reason}]; body "same"=their body with this change ("a six-foot tail of azure scale coils from the base of her spine"); body "own"=a different body described in full (a dragon). currentForm/currentFormState:"select" for the form they are in, "" for their own self; switches preserve other forms. A person who grew changes overallAppearance, never each form. Unknown transformed form=>currentFormState:"unknown"+grounded current appearance; never reuse another form\'s anatomy. Omission preserves; Appearance lock protects all appearance state.';
const ys = normalizeNpcRecord({ id: 'npc_ys', name: 'Ys', present: true, overallAppearance: 'Tall girl', currentForm: 'Tail', appearanceForms: [{ name: 'Tail', appearance: 'A six-foot tail', body: 'same' }] });
const transcript = '[m1] Ys turns into her dragon form.';

test('the form rules reach the scanner, backfill, import and Refresh word for word', () => {
    const prompts = {
        scanner: buildScannerPrompt({ transcript, existingNpcs: [ys] }),
        backfill: buildBackfillPrompt({ transcript, targetName: 'Ys', existingNpc: ys }),
        import: buildDossierImportPrompt({ dossierText: 'Name: Ys', targetName: 'Ys', existingNpc: ys }),
        refresh: buildProfileRefreshPrompt({ transcript, targetNpc: ys, existingNpcs: [ys] }),
    };
    for (const [name, prompt] of Object.entries(prompts)) assert.ok(prompt.includes(FORM_RULES), name);
    assert.match(prompts.scanner, /"body":"same"/, 'the established forms show their body');
});

test('import rule 2, the style line and Refresh rule 5 say a form is its change or a different body', () => {
    assert.ok(buildDossierImportPrompt({ dossierText: 'Name: Ys', targetName: 'Ys' }).includes('named forms=>only what each changes from the body, or the full body of a different one (a dragon);'));
    assert.ok(PROFILE_STYLE_LINE.includes('overallAppearance=readable: kind, apparent age, build, hair, eyes, then unmistakable marks;'));
    assert.ok(!PROFILE_STYLE_LINE.includes('(no named forms)'));
    assert.ok(buildProfileRefreshPrompt({ transcript, targetNpc: ys }).includes('no explicit age in appearance. Named forms: only what each changes from the body, or the full body of a different one; a person who grew changes overallAppearance, never each form.'));
    assert.match(buildProfileRefreshPrompt({ transcript, targetNpc: ys }), /appearanceForms:\[\{name,appearance,body:same\|own,state:refine\|change,reason\}\]/);
});
