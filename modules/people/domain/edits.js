// The reader's narrow edits of one person in the people domain, stored on the head's reply as reader edits (`data.edit`, so the reply card lists them):
//   people.edit { id, fields: { [field]: value } }: sets dossier fields of an existing record (never its id; an undefined/null value removes the field);
//   people.follow { id, on }: the Follow star (`followed: true`, removed when off), the reader's own attention mark;
//   people.withYou { id, on }: whether they are travelling with the reader (`withYou: true`, removed when off): the story's mark, written by its change line too (npc-lines-parts/live-fields.js);
//   people.portrait.set { id, portrait: { path, type, hash } | null }: the person's portrait as a file reference (never image bytes), or none.
// The domain's validator checks the whole slice after each edit (plain JSON, no image bytes, file-ref portraits), so a bad value refuses the command.

import { BUILT_IN_LIMITS, normalizeLevel, normalizeStoryList } from '../core/core-record-parts/built-in-fields.js';
import { storedLevel } from '../core/core-record-parts/stored-level.js';
import { DURABLE_PROFILE_LIMITS } from '../core/core-relationship-model-parts/profile-defaults.js';
import { stampChanged } from './change-stamp.js';
import { anchorLineAge } from './age-anchor.js';
import { inferNpcIdentityKind } from '../core/core-identity.js';
import { renamedNames } from '../meters/npc-lines-parts/rename.js';
import { carryAgeToForms } from '../appearance/appearance-physical-parts/age-carry.js';
import { writeForm } from './form-write.js';
import { keptFormLook } from '../appearance/keep-body.js';

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const clone = value => JSON.parse(JSON.stringify(value));
const FIELD = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const NOT_EDITABLE = new Set(['id', '__proto__', 'constructor', 'prototype']);

// The record the edit is about, or a refusal.
function recordOf(ctx, domain, id) {
    if (typeof id !== 'string' || !id) return ctx.fail('INVALID', 'Say which person: { id }.');
    const slice = ctx.read(domain);
    if (!isObject(slice?.npcs) || !isObject(slice.npcs[id])) return ctx.fail('REFUSED', 'There is no such person in this story.');
    return ctx.draft(domain).npcs[id];
}
const nameOf = record => (typeof record?.name === 'string' && record.name ? record.name : 'someone');
const edited = (summary, data) => ({ summary, data: { ...data, edit: true }, narrate: false });

// people.fields { id, fields }: the dossier fields a story change line states (NPC State's `~ npc` labels); only a module's own command may send it, and only
// these fields, as short text (null removes one). It is a story change, not a reader edit: the reply card does not list it as one.
const LINE_FIELDS = new Set(['goal', 'status', 'condition', 'location', 'appearance', 'gender', 'age', 'birthday', 'level', 'learns', 'learnsRank', 'keepsake', 'aka', 'mood', 'relationshipSummary', 'name', 'apparentAge', 'overallAppearance', 'formLook', 'currentForm', 'form', 'role']);
const ALIASES_MAX = 8;   // (npc-lines-parts/aka.js has already refused a name that is someone else's)
const LINE_TEXT_MAX = 300;
// (who the reader is to them keeps the dossier's own longer limit; counted in characters, as npc-lines-parts/toward.js clips it)
// (rule mark keepsBody: a look with the body it keeps may be as long as a pack person's own words)
const LOOKS = new Set(['overallAppearance', 'appearance', 'formLook']);
const LOOK_KEPT_MAX = 1800;
const fits = (name, text, keeps) => (keeps && LOOKS.has(name) ? text.length <= LOOK_KEPT_MAX : name === 'relationshipSummary' ? [...text].length <= DURABLE_PROFILE_LIMITS.relationshipSummary : text.length <= LINE_TEXT_MAX);

// `level` is the built-in whole Level (1-99), written as a number text and never lowered. `learns` adds one ability and `keepsake` adds ("+ Name — line") or removes
// ("- Name") one keepsake, on the built-in lists (names unique without regard to case, at most 16 and 12); the narrator's line reader has already checked the lists.
function writeLevel(record, text) {
    const value = normalizeLevel(text);
    if (value === null || value <= (storedLevel(record) ?? 0)) return;
    record.level = value;
}
function writeList(record, key, max, entries) {
    const list = normalizeStoryList(record[key], max);
    const next = normalizeStoryList([...list, ...entries], max);
    if (next.length) record[key] = next; else delete record[key];
}
// (rule mark skillsPass, `asWritten`: the learned ability's description keeps its own dashes)
const learnt = (text, rank, asWritten) => (rank || asWritten ? { ...normalizeStoryList([text], 1, { asWritten })[0], ...(rank ? { rank } : {}) } : text);
// `aka` adds one alias (another name the story uses for them), unique without regard to case, at most ALIASES_MAX.
function writeAlias(record, text) {
    const aliases = Array.isArray(record.aliases) ? record.aliases.filter(item => typeof item === 'string') : [];
    if (aliases.length >= ALIASES_MAX || aliases.some(item => item.toLowerCase() === text.toLowerCase()) || String(record.name ?? '').toLowerCase() === text.toLowerCase()) return;
    record.aliases = [...aliases, text];
}
// `formLook` (rule mark lookForm) is the look of the named form the person is in now, in place of that form's old look.
// `keep` (rule mark keepsBody): the look to store from the form's held look and the line's.
function writeFormLook(record, text, keep) {
    const key = String(record.currentForm ?? '').trim().toLowerCase();
    const forms = Array.isArray(record.appearanceForms) ? record.appearanceForms : [];
    const at = key ? forms.findIndex(form => String(form?.name ?? '').trim().toLowerCase() === key) : -1;
    // (a form on their own body holds only its change: a look line for one goes to the Look, lookBase, never into the form)
    if (text && at >= 0 && forms[at]?.body !== 'same') record.appearanceForms = carryAgeToForms(forms.map((form, index) => (index === at ? { ...form, appearance: keep(form.appearance, text) } : form)), record.currentForm, forms[at].appearance, text);
}
function writeKeepsake(record, text) {
    if (text.startsWith('-')) {
        const name = text.slice(1).trim().toLowerCase();
        const left = normalizeStoryList(record.keepsakes, BUILT_IN_LIMITS.keepsakes).filter(entry => entry.name.toLowerCase() !== name);
        if (left.length) record.keepsakes = left; else delete record.keepsakes;
    } else if (text.startsWith('+')) writeList(record, 'keepsakes', BUILT_IN_LIMITS.keepsakes, [text.slice(1).trim()]);
}

/** The narrow edit commands of the people domain named `domain`. */
export function peopleEdits(domain) {
    return {
        'people.fields': {
            internal: false,
            handler(ctx, payload) {
                if (typeof ctx.caller !== 'string' || !ctx.caller || ctx.caller.startsWith('event:')) return ctx.fail('REFUSED', 'Only a module\'s own command may write a person\'s story fields.');
                const fields = payload?.fields;
                const names = isObject(fields) ? Object.keys(fields) : [];
                const keeps = ctx.carrier?.rules?.includes('keepsBody') === true;
                if (!names.length || names.some(name => !LINE_FIELDS.has(name) || !(fields[name] === null || (typeof fields[name] === 'string' && fits(name, fields[name], keeps))))) return ctx.fail('INVALID', 'people.fields takes { id, fields } of goal, status, condition, location, mood, appearance, gender, age, birthday, level, learns, learnsRank, keepsake, aka, relationshipSummary, name, apparentAge, overallAppearance, formLook, currentForm, form or role as short text (or null).');
                const record = recordOf(ctx, domain, payload.id);
                const before = clone(record);
                const formed = names.includes('form');
                // (rule mark keepsBody: a look line keeps the body it does not restate, unless the line gives another age they look)
                const aged = names.includes('apparentAge') && Boolean(before.apparentAge) && fields.apparentAge !== before.apparentAge;
                const keep = keeps ? (held, said) => keptFormLook(held, said, { aged, yearsOld: ctx.carrier.rules.includes('yearsOld'), ages: ctx.carrier.rules.includes('bodyKept') ? [before.age, before.apparentAge] : null }) : (held, said) => said;
                // `name` renames (npc-lines-parts/rename.js has refused a bad one); last, so an `aka` of the same write is among the other names it keeps.
                for (const name of [...names].sort((a, b) => (a === 'name') - (b === 'name'))) {
                    if (name === 'name') {
                        if (fields.name) Object.assign(record, renamedNames(record, fields.name, { key: payload.id, people: ctx.read(domain).npcs }), { identityKind: inferNpcIdentityKind(fields.name) });
                        continue;
                    }
                    if (name === 'level') { if (/^\d+$/.test(fields.level ?? '')) writeLevel(record, fields.level); continue; }
                    // (`learnsRank`, rule mark skillsPass: the rank the learned ability is stored at, ./skill-grow.js reads it as the row's base)
                    if (name === 'learns') { if (fields.learns) writeList(record, 'abilities', BUILT_IN_LIMITS.abilities, [learnt(fields.learns, fields.learnsRank, ctx.carrier?.rules?.includes('skillsPass') === true)]); continue; }
                    if (name === 'learnsRank') continue;
                    if (name === 'keepsake') { if (fields.keepsake) writeKeepsake(record, fields.keepsake); continue; }
                    if (name === 'aka') { if (fields.aka) writeAlias(record, fields.aka); continue; }
                    // `form` (rule mark npcForm, ./form-write.js) writes the form with its look and the form they are in, in place of formLook and currentForm.
                    if (name === 'form') { writeForm(record, fields.form ?? '', fields.formLook ?? '', keep); continue; }
                    if (formed && (name === 'formLook' || name === 'currentForm')) continue;
                    if (name === 'formLook') { writeFormLook(record, fields.formLook, keep); continue; }
                    if (fields[name] === null || fields[name] === '') delete record[name];
                    else record[name] = fields[name];
                    // (only a `toward:` line writes the summary here: the same write marks it as the story's own sentence)
                    if (name === 'relationshipSummary') {
                        if (record.relationshipSummary) record.relationshipSummarySource = 'line';
                        else delete record.relationshipSummarySource;
                    }
                }
                // (a rename always makes the stamps container: the Party tab tells a story rename by its `name` stamp; a replay without this reply makes the
                // object again under a later reply's own stamp, replay rule i)
                if (names.includes('name') && !isObject(record.fieldChangeMessages)) record.fieldChangeMessages = {};
                if (ctx.carrier?.rules?.includes('ageAnchor')) anchorLineAge(record, names, (query, args) => ctx.query?.(query, args));
                stampChanged(ctx, { domain, id: payload.id, record, before }, (names.includes('name') ? [...names, 'aliases'] : names).map(name => (name === 'formLook' || name === 'form' ? 'appearanceForms' : name)), { look: formed });   // (the dossier's last change is this reply)
                return { summary: `${nameOf(record)}: ${names.join(', ')}.`, data: { id: payload.id, fields: names }, narrate: false };
            },
        },
        'people.edit': {
            handler(ctx, payload) {
                const fields = payload?.fields;
                if (!isObject(fields) || !Object.keys(fields).length) return ctx.fail('INVALID', 'people.edit takes { id, fields } with at least one field.');
                const names = Object.keys(fields);
                if (names.some(name => !FIELD.test(name) || NOT_EDITABLE.has(name))) return ctx.fail('INVALID', 'A field name is not one that can be edited.');
                const record = recordOf(ctx, domain, payload.id);
                for (const name of names) {
                    const value = fields[name];
                    if (value === undefined || value === null) delete record[name];
                    else record[name] = clone(value);
                }
                if (names.includes('relationshipSummary') && !names.includes('relationshipSummarySource')) delete record.relationshipSummarySource;
                return edited(`Edited ${nameOf(record)}: ${names.join(', ')}.`, { id: payload.id, fields: names });
            },
        },
        'people.follow': {
            handler(ctx, payload) {
                if (typeof payload?.on !== 'boolean') return ctx.fail('INVALID', 'people.follow takes { id, on: true | false }.');
                const record = recordOf(ctx, domain, payload.id);
                if (payload.on) record.followed = true;
                else delete record.followed;
                return edited(`${payload.on ? 'Following' : 'No longer following'} ${nameOf(record)}.`, { id: payload.id, followed: payload.on });
            },
        },
        'people.withYou': {
            handler(ctx, payload) {
                if (typeof payload?.on !== 'boolean') return ctx.fail('INVALID', 'people.withYou takes { id, on: true | false }.');
                const record = recordOf(ctx, domain, payload.id);
                if (payload.on) record.withYou = true;
                else delete record.withYou;
                return edited(`${nameOf(record)} is ${payload.on ? '' : 'no longer '}travelling with you.`, { id: payload.id, withYou: payload.on });
            },
        },
        'people.portrait.set': {
            handler(ctx, payload) {
                const portrait = payload?.portrait;
                if (portrait !== null && !isObject(portrait)) return ctx.fail('INVALID', 'people.portrait.set takes { id, portrait: { path, type, hash } | null }.');
                const record = recordOf(ctx, domain, payload.id);
                const draft = ctx.draft(domain);
                if (portrait === null) {
                    if (isObject(draft.portraitAssets)) delete draft.portraitAssets[payload.id];
                } else {
                    if (!isObject(draft.portraitAssets)) draft.portraitAssets = {};
                    draft.portraitAssets[payload.id] = { path: portrait.path, type: portrait.type, hash: portrait.hash };
                }
                return edited(`${portrait === null ? 'Removed the portrait of' : 'New portrait for'} ${nameOf(record)}.`, { id: payload.id });
            },
        },
    };
}
