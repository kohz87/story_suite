// Applies the dossier labels of a `~ npc` line to the person: goal, status, condition, where and role (rule mark npcRole) (and look, gender, age, birthday through ./look.js and ./facts.js, level through ./level.js, learns and keepsake through ./abilities.js, aka through ./aka.js, toward through ./toward.js, name through ./rename.js, with you through ../../travel/travel-write.js)
// as one `people.fields` write on the people domain, and mood (rule mark moodMoves: its axes moved, ./mood-line.js; without it one word → the fixed list's V/A/D numbers) on the meter record. Each refusal is a problem;
// the line's other labels still apply. On a reply marked `npcRename`, a person is here when the scene lists any of their names, and a rename takes the scene's entry along.
import { NPC_DOMAIN, clean, isInt, isObject, isReplyId, readLeaf } from '../npc-meters-config.js';
import { labelKey } from '../../dossier/cast-dossier-parts/shared-text.js';
import { applyWord, moodFromWord, restMood, restingMood } from '../npc-mood.js';
import { sentence, writeMood } from '../npc-meters-slice.js';
import { moveLine } from './mood-line.js';
import { factFields, unknownWord } from './facts.js';
import { lookField } from './look.js';
import { levelField } from './level.js';
import { abilityFields } from './abilities.js';
import { guardFields } from './guard.js';
import { noted, fieldWords } from './noted.js';
import { akaField } from './aka.js';
import { towardField } from './toward.js';
import { renameField } from './rename.js';
import { renameRecords } from './rename-records.js';
import { writeWithYou } from '../../travel/travel-write.js';
import { withSplitLook } from '../../appearance/appearance-fill.js';
import { WEAR_CUT, baseLookFields } from './look-base.js';
import { formFields } from './form.js';
import { formKeepFields } from './form-keep.js';
import { normalizeGender } from '../../core/core-identity.js';

// A mood word the list doesn't rate is still kept when it is one plain word (two at most, "on edge"), letters only.
const PLAIN_MOOD = /^[a-z][a-z'-]*(?: [a-z][a-z'-]*)?$/i;

// A condition's words split at commas, trimmed, with empty and repeated ones dropped, joined with ", ".
const tidyWords = text => { const seen = new Set(); return text.split(',').map(word => word.trim()).filter(word => word && !seen.has(word.toLowerCase()) && seen.add(word.toLowerCase())).join(', '); };

const LIVE = Object.freeze({ goal: 300, status: 300, condition: 120, where: 120, role: 60 });

// Story Director's calendar, for a birthday in its month names; null without one.
const storyCalendarOf = ctx => { try { return ctx.query?.('director.calendar', {}) ?? null; } catch { return null; } };

// A role as the Refresh guard compares it: case, a leading article and end punctuation aside.
const roleKey = text => String(text ?? '').trim().toLowerCase().replace(/^(?:the|a|an)\s+/, '').replace(/[.!,;:]+$/, '').replace(/\s+/g, ' ');
const sameRole = (a, b) => roleKey(a) === roleKey(b);

// The goal / status / condition / where / role text as { value } (null = cleared), or a problem. A role is never cleared.
function liveOf(name, raw, { clearable, here }) {
    const text = clean(raw, LIVE[name]);
    if (!text || unknownWord(text)) return { problem: `${name}: "${clean(raw, 40)}" says nothing; not used.` };
    if (clearable && text.toLowerCase() === 'clear') return { value: null };
    if (name === 'role' && text.toLowerCase() === 'clear') return { problem: 'role: a role is never cleared; write their new role.' };
    if (name === 'condition') return { value: tidyWords(text) };
    if (name === 'where' && here) return { problem: 'where: is for someone away from the scene; this person is here (presence follows + present and - present only).' };
    return { value: text };
}

// The receipt's words for a Level, an ability or a keepsake a line stored, with its value (SFF4 #9): "keepsake Guild licence added", "learns Snare craft", "Level 12".
// Any other field is only named (F2, ./noted.js: "place, goal stored").
const VALUED = new Set(['level', 'learns', 'learnsRank', 'keepsake', 'name', 'withYou', 'apparentAge', 'form', 'ownForm', 'role', 'moodNow']);
// (a `form:` line's look and current form are told by its form words: "form Azure Dragon stored")
const FORM_PARTS = new Set(['formLook', 'currentForm']);
const pronounOf = dossier => ({ female: 'her', male: 'his' })[normalizeGender(dossier?.gender)] ?? 'their';
const nameOf = text => String(text ?? '').replace(/^[+-]\s*/, '').split(' — ')[0].trim();
function valuedWords(set) {
    const words = [];
    for (const [field, value] of Object.entries(set)) {
        if (field === 'level') words.push(`Level ${value}`);
        else if (field === 'learns') words.push(`learns ${nameOf(value)}${set.learnsRank ? ` (${set.learnsRank})` : ''}`);
        else if (field === 'name') words.push(`now called ${value}`);
        else if (field === 'apparentAge') words.push(`now looks ${value}`);
        else if (field === 'role') words.push(`role now ${value}`);
        else if (field === 'moodNow') words.push(`mood now ${value}`);
        else if (field === 'form') words.push(set.formLook ? `form ${value} stored` : `in form ${value}`);
        else if (field === 'ownForm') words.push(`back in ${value} own form`);
        else if (field === 'withYou') words.push(`${value ? '' : 'no longer '}travelling with you`);
        else if (field === 'keepsake') words.push(`keepsake ${nameOf(value)} ${String(value).startsWith('-') ? 'removed' : 'added'}`);
    }
    return words;
}

// The receipt telling what the line stored. With a Level, an ability or a keepsake (SFF4 #9): "<Name>: keepsake Guild licence added, goal stored." in place of
// "<Name>: nothing moved." (after the meters' words when meters moved). Only other fields (F2): "<Name>: nothing moved; place, goal stored", which the Journal
// still reads as upkeep; a receipt whose meters moved is then left as it is.
function toldOf(out, done) {
    if (!done.wrote) return out;
    const valued = valuedWords(done.set);
    if (!valued.length) return noted(out, fieldWords(done.stored));
    const formed = 'form' in done.set || 'ownForm' in done.set;
    const rest = done.stored.filter(field => !VALUED.has(field) && !(formed && FORM_PARTS.has(field)) && !(field === 'mood' && 'moodNow' in done.set));
    const name = out.data.name;
    const words = sentence([`${name}: ${[...valued, ...(rest.length ? [fieldWords(rest)] : [])].join(', ')}`]);
    const idle = `${name}: nothing moved.`;
    return { ...out, summary: String(out.summary).includes(idle) ? out.summary.replace(idle, words) : sentence([out.summary, words]) };
}

/** → { problems, wrote, stored (the fields written), set (their values on the dossier) }. `world`: { present: Set (label keys), at, reply, minutes, date, moodOn }; `dossier`: the people record or null. */
function applyLive(ctx, { key, name, record, fields, dossier, world, lines }) {
    const problems = [];
    const set = {};
    const otherNames = ctx.carrier?.rules?.includes('npcRename') ? [dossier?.name, ...(Array.isArray(dossier?.aliases) ? dossier.aliases : [])] : [];
    const isHere = [name, ...otherNames].some(label => world.present.has(labelKey(label)));
    for (const field of ['goal', 'status', 'condition', 'where', 'role']) {
        if (fields[field] === undefined) continue;
        const got = liveOf(field, fields[field], { clearable: field !== 'where' && field !== 'role', here: isHere });
        if (got.problem) { problems.push(got.problem); continue; }
        set[field === 'where' ? 'location' : field] = got.value;
    }
    const aged = ctx.carrier?.rules?.includes('ageAnchor') === true;
    const storyCalendar = aged && fields.birthday !== undefined ? storyCalendarOf(ctx) : null;
    for (const part of [lookField(fields, key, { young: ctx.carrier?.rules?.includes('youngLooks') === true, held: dossier }), factFields(fields, dossier, lines, aged, storyCalendar), levelField(fields, dossier), abilityFields(fields, dossier, ctx.carrier?.rules?.includes('skillsPass') === true), akaField(fields, { key, people: ctx.read('people')?.npcs }), towardField(fields), renameField(fields, { key, people: ctx.read('people')?.npcs, players: world.players, aka: fields.aka })]) { Object.assign(set, part.set); problems.push(...part.problems); }
    // (rule mark npcForm, ./form.js: a named form takes the line's look; their own body leaves it as their own Look)
    const formed = fields.form !== undefined ? formFields(fields.form, set, dossier) : null;
    if (formed) { problems.push(...formed.problems); if (formed.takes) delete set.appearance; Object.assign(set, formed.set); }
    const guarded = guardFields(set, dossier, name);
    problems.push(...guarded.problems);
    for (const key of Object.keys(set)) { if (key in guarded.set) set[key] = guarded.set[key]; else delete set[key]; }
    if (!set.learns) delete set.learnsRank;
    // A look line is the whole look now (rule mark `lookWhole`; owner, 3 Dec: Ys's old "small slender build" stayed beside her new look): its body words
    // become the physical features and the rest what they wear, in place of both, never added to the old ones. A person in a named form keeps it as before.
    // (rule mark `lookBase`: Look and Wears, or a different body's form, by the form's body: ./look-base.js; without it, as before)
    const based = set.appearance && dossier && ctx.carrier?.rules?.includes('lookBase');
    // (rule mark `formKeepsWear`; owner, 5 Dec: a line that is a different body's form look took the place of their Wears too) such a line is that form's
    // look only.
    const keepsWear = ctx.carrier?.rules?.includes('formKeepsWear') === true;
    if (based) {
        const fieldsOfLook = baseLookFields(set.appearance, formed?.own ? { ...dossier, currentForm: '', currentFormUnknown: false } : dossier, ctx.carrier.rules, { aged: Boolean(dossier.apparentAge) && set.apparentAge !== undefined && set.apparentAge !== dossier.apparentAge });
        Object.assign(set, fieldsOfLook);
        if (keepsWear && fieldsOfLook?.formLook !== undefined) delete set.appearance;
    }
    if (!based && set.appearance && ctx.carrier?.rules?.includes('lookWhole') && dossier && !dossier.currentForm && !dossier.currentFormUnknown) {
        // (rule mark `lookWear`: "… hair tucked inside a drab-green wool kirtle, …" is cut before its wearing words, so the clothes never land in the body)
        const look = ctx.carrier.rules.includes('lookWear') ? set.appearance.replace(WEAR_CUT, '; $1 ') : set.appearance;
        const split = withSplitLook({ ...dossier, overallAppearance: '', appearance: look });
        set.overallAppearance = split.overallAppearance || '';
        set.appearance = split.appearance;
    }
    // (rule mark `lookForm`; owner, 3 Dec: Ys and Sai in their Human form kept their thirteen-year-old look through two growth spurts) a look line for a
    // person in a named form is that form's look now, in place of its old one.
    const inForm = String(dossier?.currentForm ?? '').trim().toLowerCase();
    if (!based && set.appearance && inForm && ctx.carrier?.rules?.includes('lookForm') && (dossier.appearanceForms ?? []).some(form => String(form?.name ?? '').trim().toLowerCase() === inForm)) {
        set.formLook = set.appearance;
        if (keepsWear) delete set.appearance;
    }
    // (rule mark `keepsBody`, ./form-keep.js: their own body is in the Look before another body's form, and that form's look is not their Wears after it)
    // (`kept` is housekeeping: the receipt does not call it a look the story gave)
    const kept = ctx.carrier?.rules?.includes('keepsBody') ? formKeepFields(set, dossier) : {};
    Object.assign(set, kept);
    let wrote = false;
    let moodNow = '';
    const stored = [];
    if (isObject(fields.mood)) {
        const moved = moveLine(ctx, { key, record, dossier, asked: fields.mood, world });
        if (moved.problem) problems.push(moved.problem);
        else if (!dossier) { wrote = true; stored.push('mood'); }
        else { const kept = guardFields({ mood: moved.word }, dossier, name); if ('mood' in kept.set) { set.mood = kept.set.mood; moodNow = moved.word; } else problems.push(...kept.problems); }
    } else if (fields.mood !== undefined) {
        const word = clean(fields.mood, 60);
        const target = world.moodOn && isInt(world.minutes) ? moodFromWord(word) : null;
        if (!world.moodOn) problems.push('mood is off; not used.');
        else if (!isInt(world.minutes)) problems.push('mood: there is no story clock; not used.');
        // (a plain word off the list, "shaken", is kept as the word: the numbers stay as they were, "mood word not rated"; owner, 21 Nov: Dora stayed "mortified" until a Refresh)
        else if (!target && !PLAIN_MOOD.test(word)) problems.push(`mood: "${clean(fields.mood, 40)}" is not one plain word; not used.`);
        else {
            const prev = readLeaf(record.mood) ?? restMood(restingMood(), world.minutes);
            const { mood } = applyWord(prev, world.minutes, target, word, '');
            writeMood(ctx, key, record, { prev, mood, day: world.minutes, n: isInt(world.at) ? world.at : null, s: isReplyId(world.reply) ? world.reply : null, date: world.date });
            // (the dossier's mood word too, as a new person's first fill writes it: the headline read the old word until a Refresh, owner 20 Nov)
            if (dossier) { const kept = guardFields({ mood: word }, dossier, name); if ('mood' in kept.set) set.mood = kept.set.mood; else problems.push(...kept.problems); }
            else { wrote = true; stored.push('mood'); }
        }
    }
    if (Object.keys(set).length && !dossier) problems.push(`${name} has no dossier yet; ${Object.keys(set).join(', ')} not stored.`);
    else if (Object.keys(set).length) {
        ctx.call('people.fields', { id: key, fields: set }); wrote = true; stored.push(...Object.keys(set).filter(field => !(field in kept)));
        if (set.name) renameRecords(ctx, { key, name: set.name, dossier });
    }
    const told = dossier ? Object.fromEntries(Object.entries(set).filter(([field]) => !(field in kept))) : {};
    // (the role they have already is written again, as a restated goal is, so it outlasts a delete of the reply that first gave it; the receipt does not call it new)
    if (told.role !== undefined && sameRole(told.role, dossier?.role)) delete told.role;
    if (moodNow) told.moodNow = moodNow;
    if (told.form === '') { delete told.form; if (dossier?.currentForm) told.ownForm = pronounOf(dossier); }
    if (fields.withYou !== undefined) {
        const travel = writeWithYou(ctx, { key, name, dossier, raw: fields.withYou });
        if (travel.problem) problems.push(travel.problem);
        if (travel.on !== undefined) { wrote = true; stored.push('withYou'); told.withYou = travel.on; }
    }
    return { problems, wrote, stored, set: told };
}

/** The line's dossier labels applied after its meters (`out`: the meters' receipt); their problems join the card's and the receipt's. */
export function labelFields(ctx, out, fields, { at, reply, clockMinutes, timeMinutes, clockDay, startDate, moodOn, note, lines = false, players = () => [] }) {
    const key = out.data.key;
    const here = ctx.query?.('scene.present', {});
    // Only this reply's own scene decides who is here (no fallback to NPC State's live flags: a Re-read or swipe must decide the same way).
    const present = new Set((Array.isArray(here) ? here : []).map(item => labelKey(typeof item === 'string' ? item : item?.name)).filter(Boolean));
    const minutes = clockMinutes(at) ?? timeMinutes(ctx);
    const world = { present, at, reply, minutes, moodOn, players: fields.name === undefined ? [] : [...players()], date: clockDay(at) === null ? '' : startDate(at) };
    const slice = ctx.draft(NPC_DOMAIN);
    const done = applyLive(ctx, { key, name: out.data.name, record: slice.npcs[key], fields, dossier: ctx.read('people')?.npcs?.[key] ?? null, world, lines });
    const told = toldOf(out, done);
    if (!done.problems.length) return told;
    note(slice, ctx.rev, done.problems);
    return { ...told, summary: sentence([told.summary, ...done.problems]), data: { ...out.data, problems: [...out.data.problems, ...done.problems] } };
}
