// The `packForms` rule mark (static: set on a reply's first live capture): a pack person's dossier made in a reply's step takes each pack form's body and the
// current look version only when that reply has the mark. An older reply's Re-read makes the dossier as it did (no body, no version); replay == live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite } from './helpers/pacing-suite.js';
import { resolveNpcAppearance } from '../../modules/people/core/core.js';
import { carryAgeToForms } from '../../modules/people/appearance/appearance-physical-parts/age-carry.js';
import { ENTRY, torka, fills, same, story, quiet } from './helpers/remade-torka.js';

const DRAGON = 'A great azure dragon, scales hard as river-slate.';
const TAIL = 'A six-foot tail of azure scale coils from the base of her spine.';
const FORMS = [{ name: 'Tail', look: TAIL }, { name: 'Azure Dragon', look: DRAGON, body: 'own' }];
const castModule = {
    id: 'story-director', name: 'Cast stand-in',
    features: [{ id: 'story-director.world-events', label: 'World events', describe: 'The world switch (a stand-in).', default: false }],
    domains: {}, commands: {},
    queries: {
        'director.cast': (state, args, tools) => {
            const scene = (() => { try { return tools.query('scene.present', {}); } catch { return []; } })();
            if (!(args?.present === true && (Array.isArray(scene) ? scene : []).some(name => String(name?.name ?? name).toLowerCase() === 'torka'))) return [];
            return [{ key: 'ersveil:torka', pack: 'ersveil', id: 'torka', name: 'Torka', aliases: [], met: null, alive: true, entry: { ...structuredClone(ENTRY), forms: FORMS } }];
        },
    },
};
const made = s => Object.values(s.host.head().domains.people.npcs).find(npc => npc.name === 'Torka');
const shape = record => ({ forms: record.appearanceForms, version: record.appearanceModelVersion });
// An older reply: every rule mark it would get except `packForms` (`names` is changed in place: the live capture reads the same list).
function older(s) {
    const { setRuleMarks } = s.host.store;
    s.host.store.setRuleMarks = (index, names) => {
        if (names.includes('packForms')) names.splice(names.indexOf('packForms'), 1);
        return setRuleMarks(index, names);
    };
    return () => { s.host.store.setRuleMarks = setRuleMarks; };
}

test('an old reply without the mark makes the pack dossier as before, live and on Re-read; a new reply gives the forms their body', async () => {
    const s = await suite({ lines: true, modules: [castModule], records: {} });
    const restore = older(s);
    const at = await s.say(['+ present Torka']);
    restore();
    // (as origin/next stored it: made without body or version, so the normalizer read the forms as version 1 and padded them with the look; a form
    // without a body reads as 'own' now)
    const old = { forms: FORMS.map(row => ({ name: row.name, appearance: `${ENTRY.look.replace(/\.$/, '')}; ${row.look}`, body: 'own' })), version: 2 };
    assert.deepEqual(shape(made(s)), old, 'made as before');
    await s.say(['~ npc Torka | goal: rest']);
    assert.equal((await quiet(() => s.host.sdk.reread(at))).ok, true);
    assert.deepEqual(shape(made(s)), old, 'the Re-read of the old reply');
    s.host.store.rebuild();
    assert.deepEqual(shape(made(s)), old, 'rebuild');

    const fresh = await suite({ lines: true, modules: [castModule], records: {} });
    const now = await fresh.say(['+ present Torka']);
    const forms = [{ name: 'Tail', appearance: TAIL, body: 'same' }, { name: 'Azure Dragon', appearance: DRAGON, body: 'own' }];
    assert.deepEqual(made(fresh).appearanceForms, forms);
    assert.equal(made(fresh).appearanceModelVersion, 2);
    assert.equal(resolveNpcAppearance({ ...made(fresh), currentForm: 'Azure Dragon' }), DRAGON, 'never padded with the look');
    assert.equal((await quiet(() => fresh.host.sdk.reread(now))).ok, true);
    assert.deepEqual(made(fresh).appearanceForms, forms, 'its Re-read');
    const live = JSON.stringify(fresh.host.head().domains.people);
    fresh.host.store.rebuild();
    assert.equal(JSON.stringify(fresh.host.head().domains.people), live, 'replay equals live');
});

test('a refill carries the look version with the forms: an own pack form is not padded with the look', async () => {
    const { s } = await story({ entry: { ...ENTRY, forms: FORMS } });
    const at = await s.say(['+ present Torka']);
    assert.deepEqual(fills(s), [at]);
    const record = torka(s);
    assert.deepEqual(record.appearanceForms.map(form => [form.name, form.body]), [['Tail', 'same'], ['Azure Dragon', 'own']]);
    assert.equal(record.appearanceModelVersion, 2);
    assert.equal(resolveNpcAppearance({ ...record, currentForm: 'Azure Dragon' }), DRAGON, 'not padded');
    same(s, 'refill with forms');
});

test('the age carry passes over only a same-body form: forms made the old way (no body, or own) follow the age as before', () => {
    const forms = [{ name: 'Fox', appearance: 'A twelve-year-old fox girl' }, { name: 'Moth', appearance: 'A twelve-year-old moth', body: 'own' }, { name: 'Tail', appearance: 'A twelve-year-old tail', body: 'same' }];
    assert.deepEqual(carryAgeToForms(forms, '', 'twelve-year-old girl', 'thirteen-year-old girl').map(form => form.appearance), ['A thirteen-year-old fox girl', 'A thirteen-year-old moth', 'A twelve-year-old tail']);
});
