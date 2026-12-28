// Read-only NPC meter queries and screen views. A pure part of npc-meters.js (same owner, moved without change);
// npc-meters.js re-exports every public name it exported before. Never imports npc-meters.js.
import { MAX_STAGES_PER_METER, SECRET_TEXT_MAX, SECRET_TITLE_MAX, NAME_MAX, FEATURE_NOTES, isObject, isInt, isReplyId, sameReply, clean, own, bandWord, needMet, thresholdReached, stageAt, clamp, intOr, readLeaf } from './npc-meters-config.js';
import { meterValue, rungMet, conflictOn } from './npc-meters-slice.js';
import { ownersOf } from './npc-meters-parts/owners.js';
import { bondsOf } from './npc-meters-parts/fold.js';
import { isTerminalNpcDeath } from '../core/terminal-lifecycle.js';
import { eventLog, readEvent } from './npc-meters-pacing.js';
import { INSTINCT_KEYS } from './npc-instincts.js';
import { moodBars, moodShown, normalizeMood, readMoodLog } from './npc-mood.js';
import { dossierNotes, NOTE_FIELDS } from '../notes/npc-notes-kinds.js';
import { openSecrets } from './npc-meters-secrets-parts/open-list.js';
import { normalizeSecrets } from './npc-meters-secrets-parts/notes.js';
import { FEATURE_SOCIAL, SOCIAL_QUERY, socialModifier, socialSettings, socialSkill } from '../social/social-check.js';

// The switch a pack's gated secrets are read under.
const WORLD_EVENTS = 'story-director.world-events';
// Story Director's secrets notebook (Let people tell their secrets on): the secrets it has told, null while the switch is off.
const NOTEBOOK_TOLD = 'director.notebook.told';

export function createNpcQueries({
    call, hooks, resolve, presentNames, featureOn, storedSettings, defsFrom, setupFor, rungsFor, limitsFor, identify, rulesFor,
}) {
    // ---- queries ----

    // The meters are the people domain's `bonds`, keyed by npc_ id (src/npc-meters-parts/fold.js).
    const sliceOf = state => bondsOf(state);
    const ownersIn = state => ownersOf(state?.domains?.people?.npcs);
    // The store's people as the cast lists them: every dossier in the store's order that is not a confirmed death (the same people as npc.known; a record has no
    // archive flag any more), with its bonds entry, or where that entry would start.
    const castPeople = (state, npcs, defs, owners) => {
        const people = state?.domains?.people;
        if (!isObject(people?.npcs) || !Array.isArray(people.order)) return [];
        return people.order.map(id => people.npcs[id]).filter(person => isObject(person) && !isTerminalNpcDeath(person) && typeof person.name === 'string' && person.name).map(person => {
            const key = owners.entryKey(npcs, person);
            const seed = isObject(person.relationship) ? person.relationship : {};
            const record = key ? npcs[key] : { name: person.name, meters: Object.fromEntries(defs.map(def => [def.id, intOr(seed[def.id], null) === null ? def.start : clamp(intOr(seed[def.id], 0), def.min, def.max)])), stages: {}, unlocked: [] };
            return { id: person.id, key: key ?? person.id, name: person.name, record, asked: { name: person.id, labels: [person.id] } };
        });
    };
    // The dead whose own hidden note has been opened, with those notes' rows alone: what their dossier still shows (the cast list leaves the dead out).
    // An opened note's row on the cast: id, title, the line of what opened it, and its text (body) with `untitled` when it has no title of its own.
    const openedRow = ({ id, title, text, body, untitled }) => ({ id, title, text, ...(body ? { body } : {}), ...(untitled ? { untitled: true } : {}) });
    const departedNotes = (state, npcs, defs, owners) => {
        const people = state?.domains?.people;
        return (Array.isArray(people?.order) ? people.order : []).map(id => people.npcs?.[id]).filter(person => isObject(person) && isTerminalNpcDeath(person)).flatMap(person => {
            const record = npcs[owners.entryKey(npcs, person)];
            if (!record?.unlocked?.length) return [];
            const notes = notesView(record, defs, { name: person.id, labels: [person.id], gone: true });
            if (!notes.opened.length) return [];
            return [{ key: person.id, name: person.name, locked: notes.locked.map(({ id, meter, at, event, opens, text }) => ({ id, ...(meter ? { meter, at } : {}), event, opens, text })), opened: notes.opened.map(openedRow) }];
        });
    };
    // The secrets the story has told, from the notebook (read from its state, no row built): `made`, its made-up ones told as opened rows by person id: the
    // player has heard them; their words are an opened note's own. `pack(person, note)`, a pack secret's words where the reader gave their own (an edit of a
    // gated secret of that person, as the notebook reads it), for its opened note's body; the note itself is listed as before. Both empty while the notebook
    // does not answer.
    const toldRows = (state, tools) => {
        const made = new Map();
        let book = null;
        try { book = tools?.hasQuery?.(NOTEBOOK_TOLD) === false ? null : tools?.query?.(NOTEBOOK_TOLD, {}); } catch { book = null; }
        for (const row of Array.isArray(book?.made) ? book.made : []) {
            const body = typeof row?.person === 'string' && typeof row.key === 'string' ? clean(row.text, SECRET_TEXT_MAX) : '';
            if (body) made.set(row.person, [...(made.get(row.person) ?? []), { id: row.key, title: 'A hidden note', text: 'Opened · with the story', body, untitled: true }]);
        }
        const edited = isObject(book?.edited) ? book.edited : {};
        const gated = (person, note) => normalizeSecrets(state?.domains?.people?.npcs?.[person]?.secrets).some(item => item.id === note && item.gate);
        const pack = (person, note) => (typeof edited[note] === 'string' && gated(person, note) ? clean(edited[note], SECRET_TEXT_MAX) : '');
        return { made, pack };
    };
    // An opened note with the notebook's words for it as its body, only where they are not the pack's own (the reader's edit; the pack's words stay whole).
    const reworded = (words, note) => (words && words !== clean(note.body, SECRET_TEXT_MAX) ? { ...note, body: words } : note);
    const entryView = (key, record, defs, rungs) => ({
        key,
        name: record.name,
        meters: Object.fromEntries(defs.map(def => [def.id, meterValue(record, def)])),
        stages: { ...(record.stages ?? {}) },
        unlocked: [...(record.unlocked ?? [])],
        ...(Array.isArray(record.held) && record.held.length ? { held: [...record.held] } : {}),
        ...(record.disposition ? { disposition: record.disposition } : {}),
        // The window's reply by its index (as before record IDs): `at` beside a record ID.
        ...(isInt(record.turn?.at) ? { reply: record.turn.at } : isInt(record.turn?.reply) ? { reply: record.turn.reply } : {}),
        // The window's own start values and the meters a story line named on that reply (read only; the dossier's net change card).
        ...(isObject(record.turn?.from) ? { window: { from: { ...record.turn.from }, story: Array.isArray(record.turn.story) ? [...record.turn.story] : [] } } : {}),
        // The reply's last event (tier, held, asked, date) only while it is the window's own reply (read only; the card's details).
        ...(isObject(record.turn) && record.turn.reply !== undefined && readEvent(record.lastEvent)?.at === record.turn.reply ? { event: readEvent(record.lastEvent) } : {}),
        // The last three changes (this reply's event and the two before it), newest first: the dossier's Recent changes (read only).
        ...(eventLog(readEvent(record.lastEvent)).length ? { recent: eventLog(readEvent(record.lastEvent)) } : {}),
        ...(isObject(record.progress) && Object.keys(record.progress).length ? { progress: { ...record.progress } } : {}),
        ...(isObject(record.milestones) && Object.keys(record.milestones).length ? { milestones: { ...record.milestones } } : {}),
        ...(rungs.find(step => step.key === record.rank) ? { rank: rungs.find(step => step.key === record.rank).name } : {}),
    });

    /**
     * What the NPC's ladder looks like from here: { rank, step, next, risk, text } (null without a ladder).
     *   rank  the rung reached (its name) or null
     *   step  { at, of }: the reached rung's place (0 before the first) and the number of rungs
     *   next  { name, needs: [{ meter, label, value, at, below, met }], milestone: { name, met } | null,
     *         held } for the rung after it, or null at the top
     *   risk  { name, needs, replies, of } while the reached rung's needs fail (it falls back after
     *         `of` replies in a row; `replies` so far), or null
     *   text  one line: "Next: Confidant — affection 40/55, milestone “saved her brother”"
     */
    const byName = record => ({ name: record.name, labels: [record.name] });
    function ladderView(record, settings, defs, asked = byName(record)) {
        const setup = setupFor(asked.name, asked.labels);
        const rungs = rungsFor(settings, setup);
        if (!rungs.length) return null;
        const byId = new Map(defs.map(def => [def.id, def]));
        const at = rungs.findIndex(step => step.key === record.rank);
        const needsOf = step => step.needs.map(need => {
            const def = byId.get(need.meter);
            const value = def ? meterValue(record, def) : null;
            return { meter: need.meter, label: def?.label ?? need.meter, value, at: need.at, below: need.below, met: def ? needMet(need, value) : false };
        });
        const missing = needs => needs.filter(need => !need.met).map(need => (need.value === null ? `${need.label} (no such meter)` : `${need.label.toLocaleLowerCase()} ${need.value}/${need.at}`));
        const upcoming = rungs[at + 1] ?? null;
        const next = upcoming ? {
            name: upcoming.name,
            needs: needsOf(upcoming),
            milestone: upcoming.milestone ? { name: upcoming.milestone.name, met: own(record.milestones, upcoming.milestone.key) } : null,
            held: rungMet(record, upcoming, defs) && conflictOn(record, defs, settings.conflictAt),
        } : null;
        const current = at >= 0 ? rungs[at] : null;
        const risk = current && !rungMet(record, current, defs) && settings.demoteAfter > 0
            ? { name: current.name, needs: needsOf(current), replies: isInt(record.low) ? record.low : 0, of: settings.demoteAfter } : null;
        const parts = [];
        if (next) {
            const lacking = [...missing(next.needs), ...(next.milestone && !next.milestone.met ? [`milestone “${next.milestone.name}”`] : [])];
            if (next.held) parts.push(`Next: ${next.name} — waits while tension is above ${settings.conflictAt}`);
            else if (lacking.length) parts.push(`Next: ${next.name} — ${lacking.join(', ')}`);
        }
        if (risk) parts.push(`${risk.name} slipping — ${missing(risk.needs).join(', ') || 'milestone'} (${risk.replies}/${risk.of} replies)`);
        return { rank: current?.name ?? null, step: { at: at + 1, of: rungs.length }, next, risk, text: parts.join('; ') };
    }

    // The notes of a dossier for screens. A locked one shows only its rule ("Opens at Trust 60", "Opens with the
    // story"), never its title, text or event wording; an opened one its title and what opened it ("Opened · Trust 20").
    function notesView(record, defs, asked = byName(record)) {
        const byId = new Map(defs.map(def => [def.id, def]));
        const unlocked = new Set(Array.isArray(record.unlocked) ? record.unlocked : []);
        const locked = [];
        const opened = [];
        for (const rule of rulesFor(asked.name, asked.labels)) {
            if (!rule || typeof rule.id !== 'string') continue;
            const meter = isInt(rule.at) && typeof rule.meter === 'string' && rule.meter ? `${byId.get(rule.meter)?.label ?? rule.meter} ${rule.at}` : '';
            const event = typeof rule.when === 'string' && rule.when.trim() !== '';
            // A pack note with a gate (S2PA B3) opens only with the story (its `~ reveal` line, once the gate is open): counted, in the Edit dialog's words.
            const gated = !meter && !event && typeof rule.gate === 'string' && rule.gate.trim() !== '';
            if (!meter && !event && !gated) continue;
            const title = clean(rule.title, SECRET_TITLE_MAX) || 'A hidden note';
            if (unlocked.has(rule.id)) {
                // What opened it: its meter (when the meter is past the rule), else the story's event, else the reader's hand.
                const def = byId.get(rule.meter);
                const reached = Boolean(meter) && Boolean(def) && isObject(record.meters) && thresholdReached(meterValue(record, def), rule.at);
                const how = reached ? meter : event || gated ? 'with the story' : 'by you';
                // (`untitled`: the title above is the fallback; its text, `body`, is asked for below)
                opened.push({ id: rule.id, title, rule: how, text: `Opened · ${how}`, untitled: !clean(rule.title, SECRET_TITLE_MAX) });
                continue;
            }
            if (asked.gone && meter && !event) continue;   // (no meter opens a note of the dead: nothing to promise)
            const opens = meter && event && !asked.gone ? `Opens at ${meter} or with the story` : meter && !asked.gone ? `Opens at ${meter}` : gated ? 'Opens when the story earns it' : 'Opens with the story';
            locked.push({ id: rule.id, ...(meter && !asked.gone ? { meter: rule.meter, at: rule.at } : {}), event, opens, text: `Hidden note · ${opens[0].toLocaleLowerCase()}${opens.slice(1)}` });
        }
        // An opened note's text, for the dossier's Secrets part (the player has heard it): the host's secretTexts hook, which gives opened notes only
        // (the rules above never carry a note's text); none for a locked one.
        if (opened.length) {
            const given = call(hooks.secretTexts, [], asked.name, opened.map(note => note.id));
            const texts = new Map((Array.isArray(given) ? given : []).filter(row => isObject(row) && typeof row.text === 'string').map(row => [row.id, row.text]));
            for (const note of opened) note.body = texts.get(note.id) ?? '';
        }
        return { locked, opened };
    }

    function bars(record, defs, settings, { headReply: head = undefined, reply = null, asked = byName(record) } = {}) {
        const setup = setupFor(asked.name, asked.labels);
        const limits = limitsFor(settings, setup);
        const rungs = rungsFor(settings, setup);
        // A window that belongs to a reply other than the head's is not "since the last reply". The head
        // is asked by index; a window keyed by record ID is the head's when the query's reply
        // (`tools.reply`, the head) is at that index with that ID.
        const headKey = isInt(head) && reply?.index === head && isReplyId(reply?.sid) ? reply.sid : head;
        const fresh = head === undefined || (isInt(head) && (sameReply(record.turn, head) || sameReply(record.turn, headKey)));
        return defs.filter(def => def.show).map(def => {
            const value = meterValue(record, def);
            const stage = record.stages?.[def.id] ?? '';
            const band = bandWord(def.bands, value);
            const ticks = [
                ...(settings.stages[def.id] ?? []).map(item => ({ at: item.at, label: item.name })),
                ...rungs.flatMap(step => step.needs.filter(need => need.meter === def.id).map(need => ({ at: need.at, label: step.name }))),
            ].filter(item => item.at >= def.min && item.at <= def.max).sort((a, b) => a.at - b.at).slice(0, MAX_STAGES_PER_METER);
            const limit = limits[def.id];
            const from = record.turn?.from?.[def.id];
            const delta = fresh && isInt(from) ? value - from : 0;
            const bar = {
                id: def.id, label: def.label, value, min: def.min, max: def.max, stage, tone: def.tone,
                text: stage ? `${value} · ${stage}` : band ? `${value} · ${band}` : String(value),
                ...(isInt(limit?.ceiling) ? { ceiling: limit.ceiling } : {}),
                ...(isInt(limit?.floor) ? { floor: limit.floor } : {}),
                ...(ticks.length ? { ticks } : {}),
            };
            return delta ? { ...bar, delta } : bar;
        });
    }
    // The keys of the people present now: an entry found for the name (its dossier's id first), else the dossier's own id (someone with no meters yet).
    // A name several dossiers carry is each of them who is present.
    const presentKeys = (npcs, owners) => new Set(presentNames().flatMap(name => {
        const here = owners.named(name).filter(item => item.present === true && !isTerminalNpcDeath(item));
        return (here.length ? here.map(item => item.id) : [name]).map(label => identify(npcs, label, owners)?.key);
    }).filter(Boolean));

    // The dossier's mood and pull (feature mood-pull; only a record that has them): `mood` { word, valence, energy, control, bars,
    // cause, day, rest (the resting axes it fades toward), log (the last moves of the axes, newest first: { n, date, v, a, d, why }) } and `pull` { kind, cause, since, days, level (1..3, the top item's score), inst }. Plain data: the UI escapes the text.
    function moodPullView(record) {
        const mood = normalizeMood(readLeaf(record.mood));
        const [pullRaw, instRaw] = [readLeaf(record.pull), readLeaf(record.inst)];
        const pull = isObject(pullRaw) ? pullRaw : null;
        const inst = isObject(instRaw) ? instRaw : null;
        return {
            ...(mood ? { mood: { word: moodShown(mood), valence: mood.v, energy: mood.a, control: mood.d, bars: moodBars(mood), cause: mood.cause, day: mood.day, rest: mood.rest ?? { v: 0, a: 0, d: 0 }, log: readMoodLog(readLeaf(record.moodLog)) } } : {}),
            ...(pull ? { pull: { kind: pull.kind, cause: pull.cause, since: pull.since, days: isInt(record.day) ? Math.max(0, record.day - pull.since) : 0, level: inst && isInt(inst[INSTINCT_KEYS[pull.kind]]) ? inst[INSTINCT_KEYS[pull.kind]] : 0, inst: { ...(inst ?? {}) } } } : {}),
        };
    }

    const queries = {
        /**
         * npc.meters({ name }) → { key, name, meters, stages, unlocked, disposition?, reply?,
         * milestones?, rank? } | null; without a name, every entry (in key order). Meters are filled
         * in for every meter in use. With `id` (a caller that holds the dossier: { id, name, aliases }), that person's own entry.
         */
        'npc.meters'(state, args = {}) {
            const { npcs } = sliceOf(state);
            const settings = storedSettings();
            const defs = defsFrom(settings);
            const owners = ownersIn(state);
            const view = key => { const asked = owners.asking(npcs, key); return entryView(key, npcs[key], defs, rungsFor(settings, setupFor(asked.name, asked.labels))); };
            if (args && typeof args.name === 'string') {
                const key = typeof args.id === 'string' && args.id ? owners.entryKey(npcs, args) : identify(npcs, args.name, owners)?.key;
                return key && Object.hasOwn(npcs, key) ? view(key) : null;
            }
            return Object.keys(npcs).sort().map(view);
        },
        /** npc.replySid({ asOf: index }) → the record ID of the reply at `index` (its shown swipe's), or null: the key a reply's own work is kept under (it stays with the reply when an earlier message is deleted). */
        'npc.replySid'(state, args = {}, tools = null) {
            return typeof tools?.reply?.sid === 'string' ? tools.reply.sid : null;
        },
        /**
         * npc.cast() → the store's people (castPeople): [{ key (the npc_ id of its meters), name, present, bars, still, rank?, next?, notesOn?, locked, opened }], present
         * first. `bars`: [{ id, label, value, min, max, stage, text, tone, ceiling?, floor?, ticks?,
         * delta? }] (ss.meter's props; `delta` is the change of the entry's latest reply window),
         * `still`: the same without `delta`. `locked`: the hidden notes still locked, as teasers with no
         * title ({ id, meter?, at?, event, opens: "Opens at Trust 60", text: "Hidden note · opens at Trust 60" });
         * `opened`: [{ id, title, text: "Opened · Trust 20" }]. The dead are not listed; with { departed: true } the answer is instead
         * [{ key, name, locked, opened }] of the dead who have an opened note.
         */
        'npc.cast'(state, args = {}, tools = null) {
            const { npcs } = sliceOf(state);
            const settings = storedSettings();
            const defs = defsFrom(settings);
            const owners = ownersIn(state);
            if (args?.departed === true) return departedNotes(state, npcs, defs, owners);
            const here = presentKeys(npcs, owners);
            const head = isObject(args) && Object.hasOwn(args, 'headReply') ? args.headReply : undefined;
            const { made, pack } = toldRows(state, tools);
            return castPeople(state, npcs, defs, owners)
                .map(({ id, key, name, record, asked }) => {
                    const list = bars(record, defs, settings, { headReply: head, reply: tools?.reply ?? null, asked });
                    const ladder = ladderView(record, settings, defs, asked);
                    const notes = notesView(record, defs, asked);
                    return {
                        key, name, present: here.has(key), bars: list, still: list.map(({ delta, ...bar }) => bar),
                        ...(ladder?.rank ? { rank: ladder.rank } : {}),
                        ...(ladder?.text ? { next: ladder.text } : {}),
                        ...(record.mood || record.pull ? moodPullView(record) : {}),
                        // Dossier notes (feature notes): lies, knows, tastes, ties map and drives; an uncaught lie and a secret read as hidden rows.
                        ...(featureOn(FEATURE_NOTES) ? { notesOn: true } : {}),
                        ...(featureOn(FEATURE_NOTES) && NOTE_FIELDS.some(field => record[field]) ? { notes: dossierNotes(record) } : {}),
                        locked: notes.locked.map(({ id, meter, at, event, opens, text }) => ({ id, ...(meter ? { meter, at } : {}), event, opens, text })),
                        opened: [...notes.opened.map(note => openedRow(reworded(pack(id, note.id), note))), ...(made.get(id) ?? [])],
                    };
                })
                .sort((a, b) => Number(b.present) - Number(a.present) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
        },
        /** npc.awayMemory → the memory of the last absences (people/away/away-memory.js), {} when none. Read by NPC State's injection ("While away"). */
        'npc.awayMemory'(state) {
            const memory = sliceOf(state).keyAway;
            return isObject(memory) ? JSON.parse(JSON.stringify(memory)) : {};
        },
        /** npc.castMade → the people Delta made a dossier for from the cast, { [castKey]: { name, rungs? } }, {} when none. */
        'npc.castMade'(state) {
            const cast = sliceOf(state).cast;
            return isObject(cast) ? JSON.parse(JSON.stringify(cast)) : {};
        },
        /** npc.next({ name }) → the NPC's ladder from here ({ rank, step, next, risk, text }), or null. With `id`, as npc.meters: that person's own entry. */
        'npc.next'(state, args = {}) {
            const { npcs } = sliceOf(state);
            const owners = ownersIn(state);
            const key = typeof args?.id === 'string' && args.id ? owners.entryKey(npcs, args) : identify(npcs, args?.name, owners)?.key;
            if (!key || !Object.hasOwn(npcs, key)) return null;
            const settings = storedSettings();
            return ladderView(npcs[key], settings, defsFrom(settings), owners.asking(npcs, key));
        },
        /**
         * npc.secrets.open({ met? }) → each present person's first pack secret not yet told: [{ person, name, note, ready, present, seen }]
         * (npc-meters-secrets-parts/open-list.js): ids and names, never a text. With { met: true }, everyone met who has any (note null: none left). [] with World events off.
         */
        'npc.secrets.open'(state, args = {}, tools = null) {
            if (call(hooks.feature, undefined, WORLD_EVENTS) !== true) return [];
            const ask = (name, fallback) => { try { return tools?.query?.(name, {}) ?? fallback; } catch { return fallback; } };
            const { npcs } = sliceOf(state);
            const defs = defsFrom(storedSettings());
            const records = new Map(castPeople(state, npcs, defs, ownersIn(state)).map(row => [row.id, row.record]));
            const place = ask('scene.place', '');
            const rows = openSecrets(state?.domains?.people, {
                recordOf: id => records.get(id), byId: new Map(defs.map(def => [def.id, def])),
                inputs: { anchors: ask('chronicle.world.anchors', []), place: typeof place === 'string' ? place : place?.name ?? '', scene: ask('scene.present', null) },
            });
            return args?.met === true ? rows : rows.filter(row => row.present && row.note !== null);
        },
        /**
         * npc.socialModifier({ name, skill }) → { mod, name, skill, reasons: [{ text, value }] } | null
         * (src/social-check.js has the rules). Null for a skill that is not social, a name that is
         * neither a dossier (name or alias, any case) nor an entry in `state`, or the feature off.
         * Reads `state` as given (the check's reply) and the stored settings; never writes.
         */
        [SOCIAL_QUERY](state, args = {}) {
            if (!featureOn(FEATURE_SOCIAL)) return null;
            const skill = socialSkill(args?.skill);
            const asked = clean(args?.name, NAME_MAX);
            if (!skill || !asked) return null;
            const { npcs } = sliceOf(state);
            const dossier = resolve(asked);
            const who = identify(npcs, asked, ownersIn(state));
            const entry = who && Object.hasOwn(npcs, who.key) ? npcs[who.key] : null;
            if (!dossier && !entry) return null;
            const settings = storedSettings();
            const defs = defsFrom(settings);
            // Someone with a dossier but no meters yet stands where their entry would start (ensure).
            const seed = isObject(who.seed) ? who.seed : {};
            const record = entry ?? { name: who.name, meters: Object.fromEntries(defs.map(def => {
                const given = intOr(seed[def.id], null);
                return [def.id, given === null ? def.start : clamp(given, def.min, def.max)];
            })) };
            const meters = defs.map(def => {
                const value = meterValue(record, def);
                const stage = entry ? record.stages?.[def.id] : stageAt(settings.stages[def.id], value)?.name;
                return { def, value, stage: typeof stage === 'string' ? stage : '' };
            });
            const asks = who.owners.asking({ ...npcs, [who.key]: record }, who.key, who.labels);
            const rungs = rungsFor(settings, setupFor(asks.name, asks.labels));
            const index = record.rank === undefined ? -1 : rungs.findIndex(step => step.key === record.rank);
            return socialModifier({
                name: record.name, skill, meters,
                rank: index >= 0 ? { name: rungs[index].name, index } : null,
                disposition: typeof record.disposition === 'string' ? record.disposition : '',
                settings: socialSettings(call(hooks.settings, {})),
            });
        },
    };

    return { sliceOf, entryView, ladderView, notesView, bars, presentKeys, queries };
}
