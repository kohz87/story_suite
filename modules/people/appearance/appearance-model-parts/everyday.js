/* A person's everyday self is never a named form (owner, 3 Dec: Look is their own body, Wears their clothes, a form only what it changes or a
   different body). Reading a dossier written before forms had a `body`, a form named for that self (Human, Base, Normal, Default, True form or
   self, Everyday, Usual, with an optional form/self/shape ending; never their kind's word, which can be a real form: "Azure Dragon") folds
   into Look and Wears: its body words become the Look and the rest the Wears when they are in it (appearance-fill splitLook), and only an empty Look takes its body words when they are not. Every other form without a body was a complete copy: 'own'.
   Deterministic, at read; nothing is migrated in storage. A part of appearance-model.js. */
import { splitLook } from '../appearance-fill-parts/split-look.js';
import { formKey, stripOverallPrefix } from '../appearance-text.js';

const EVERYDAY = new Set(['human', 'base', 'normal', 'default', 'true form', 'true self', 'everyday', 'usual']);
const bare = key => key.replace(/\s+(?:form|self|shape)$/, '');

/** Whether a form named `name` is the person's everyday self. */
export function isEverydayForm(name) {
    const key = formKey(name);
    return Boolean(key) && (EVERYDAY.has(key) || EVERYDAY.has(bare(key)));
}

const lookOf = text => {
    const split = splitLook({ overallAppearance: '', appearance: text });
    return split.moved ? { body: split.overall, wears: stripOverallPrefix(split.appearance, split.overall) } : { body: '', wears: text };
};

/** `{ overallAppearance, appearance, appearanceForms, currentForm }` of a model with its everyday-self forms folded and every other form given a body. */
export function foldEverydayForms(model) {
    let { overallAppearance, appearance, currentForm } = model;
    const forms = [];
    const folded = [];
    for (const form of model.appearanceForms) {
        if (!form.body && isEverydayForm(form.name)) folded.push(form);
        else forms.push(form.body ? form : { ...form, body: 'own' });
    }
    const key = formKey(currentForm);
    const current = folded.find(form => formKey(form.name) === key);
    if (current) {
        const look = lookOf(current.appearance);
        if (look.body) overallAppearance = look.body;
        appearance = look.wears;
    }
    for (const form of folded) {
        if (form === current || overallAppearance) continue;
        overallAppearance = lookOf(form.appearance).body;
    }
    // (their own self is no form: a current form naming it that no form lists is none)
    if (key && isEverydayForm(currentForm) && !forms.some(form => formKey(form.name) === key)) currentForm = '';
    return { overallAppearance, appearance, appearanceForms: forms, currentForm };
}
