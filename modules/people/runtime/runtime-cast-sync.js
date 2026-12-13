/* NPC State cast sync (role: cast-sync). Makes a dossier at once from a Story Director cast entry (no scan, no model call) and gives a
   cast dossier its pack picture when Story Block answers for it. Built by runtime-entry.js once per module instance, after the dossier editor (the
   sync redraws the dossier view), so each instance keeps its own run flags. Bodies are moved from runtime-entry.js without change. */

import { currentExclusions } from '../transcript/transcript.js';
import { takeSummarySource } from '../core/relationship-summary-source.js';
import { applyNpcStateCommand, normalizeName, normalizeNpcRecord, appearanceFingerprint } from '../core/core.js';
import { savePortraitFile } from '../storage/storage.js';
import { isPortraitFileRecord, portraitHasImage } from '../portrait/portrait-file.js';
import { formPortraitKey } from '../appearance/appearance-portrait.js';
import { applyCastEntry, applyCastFormPortrait, applyCastPortrait, castFormsWanting, castLinkTargets, castPortraitWanted, dossierFor, dossierFormFor, findCastPerson, linkToCast, metWithEntry, normalizeCast } from '../dossier/cast-dossier.js';
import { applyFigurePortrait, figurePortraitTargets } from '../dossier/figure-portrait.js';
import { getSettings } from '../settings/runtime-settings.js';
import { chatLineage, lineageCheckpointKey } from '../lineage/index.js';
import { chatContext, replayScope } from '../calls/runtime-scan-helpers.js';
import { fillPolicy } from '../meters/npc-lines-parts/fill-in.js';
import { applyNpcMemories, firstMeetingCandidates } from '../memory/memory-fact-apply.js';
import { scanMemoryFacts } from '../memory/memory-fact-scan.js';
import { stampMemories } from '../core/core-record-shared.js';
import { storyDateTextAt } from '../calendar/calendar.js';

// (ONEPASSCAPR2-2) Keep the admission values until the host's meeting step can answer. A later manual edit or scan wins over this seed.
const SEED_FIELDS = ['aliases', 'role', 'overallAppearance', 'appearance', 'unclassifiedAppearance', 'appearanceForms', 'currentForm', 'currentFormUnknown', 'speech', 'personality', 'background', 'behaviorProfile', 'mannerisms', 'relationshipSummary', 'homeBase', 'goal', 'location', 'customFields', 'species', 'gender', 'age', 'apparentAge', 'birthDate', 'birthDateSource', 'birthDateReason', 'birthDatePrecision', 'birthDateYearSource', 'relationship', 'meterSetup', 'secrets', 'level', 'abilities', 'keepsakes', 'keyRelationships', 'status'];
const seedValues = npc => Object.fromEntries(SEED_FIELDS.map(field => [field, structuredClone(npc[field] ?? null)]));
const sameSeedValue = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export function rememberCastAdmissions(state, ids, messageId, lineage) {
    if (!ids.length || !Number.isInteger(messageId)) return;
    state.castSeedPending = { ...(state.castSeedPending || {}) };
    for (const npc of state.npcs || []) if (ids.includes(npc.id)) state.castSeedPending[npc.id] = {
        messageId, lineageKey: lineageCheckpointKey(lineage, messageId), values: seedValues(npc),
    };
}
export function seedCastAdmission(state, npc, person, options = {}) {
    const pending = state.castSeedPending?.[npc?.id];
    if (!pending || !person?.entry) return null;
    const seeded = applyCastEntry(npc, person, options);
    if (!seeded) return null;
    const locked = new Set(npc.manualProfileFields || []);
    for (const field of SEED_FIELDS) {
        const group = ['overallAppearance', 'unclassifiedAppearance', 'appearanceForms', 'currentForm', 'currentFormUnknown'].includes(field) ? 'appearance' : field;
        if (locked.has(group) || !sameSeedValue(npc[field], pending.values[field])) {
            if (Object.hasOwn(npc, field)) seeded[field] = npc[field]; else delete seeded[field];
        }
    }
    if (seeded.relationshipSummary === npc.relationshipSummary) takeSummarySource(seeded, npc);   // (a kept summary keeps its `toward:` mark)
    if (!locked.has('secrets') && sameSeedValue(npc.secrets, pending.values.secrets)) seeded.secrets = [...(person.entry.secrets || []), ...(options.gated ? person.entry.gated || [] : [])];
    if (!locked.has('appearance') && person.entry.look && sameSeedValue(npc.overallAppearance, pending.values.overallAppearance)
        && sameSeedValue(npc.appearance, pending.values.appearance)) {
        seeded.appearance = person.entry.wears || '';
        seeded.unclassifiedAppearance = '';
        seeded.appearanceForms = (person.entry.forms ?? []).map(row => ({ ...row }));
        seeded.currentForm = '';
        seeded.currentFormUnknown = false;
    }
    delete state.castSeedPending[npc.id];
    if (!Object.keys(state.castSeedPending).length) delete state.castSeedPending;
    return normalizeNpcRecord(seeded);
}
export function advanceCastAdmission(state, before, after) {
    const pending = state.castSeedPending?.[before?.id];
    if (!pending || !after) return;
    const locked = new Set(before.manualProfileFields || []);
    for (const field of SEED_FIELDS) if (!locked.has(field) && sameSeedValue(before[field], pending.values[field])) {
        pending.values[field] = structuredClone(after[field] ?? null);
    }
}

export function createCastSyncPart(rt, deps) {
    const { castList, chatHeadMark, chatHeadUnchanged, chatHydrationStatus, noteChatLineage, ensureFreshMutationBoundary, getChatKey, getChatState, latestMessageId, persistCritical, renderDossier, requestHeaders, setChatState, adapterMeters, updateInjection } = deps;
    const { castPortraitMisses } = rt;

    // (v2, the living cast) Delta reads Story Director's `director.cast` and Story Block's `packs.portrait` (never writes to them). At
    // the first meeting it makes the person's dossier at once from the pack entry: no scan, no model call. The step (npc.tick,
    // src/npc-meters.js observeCast) records the meeting in the saved slice at that reply; this makes the dossier and commits a
    // branch checkpoint at the reply, so a swipe or a delete takes it back with the reply (as a manual add does). Nothing here
    // without a host or without a Story Director that answers `director.cast`. Rules: src/cast-dossier.js.
    // The same sync gives a cast dossier made while its picture was missing the picture once `packs.portrait` answers for it (see
    // castPortraitTargets): when the step ends, the host's head moves, the host accepts Delta, the Dossiers tab is drawn or a chat opens.
    let castSyncRunning = false;
    // The picture's size in pixels ({ width, height }) when the browser can say, else null.
    function portraitImageSize(dataUrl) {
        return new Promise(resolve => {
            if (typeof Image !== 'function') { resolve(null); return; }
            const image = new Image();
            const timer = setTimeout(() => resolve(null), 3000);
            image.onload = () => { clearTimeout(timer); resolve(image.naturalWidth > 0 && image.naturalHeight > 0 ? { width: image.naturalWidth, height: image.naturalHeight } : null); };
            image.onerror = () => { clearTimeout(timer); resolve(null); };
            image.src = dataUrl;
        });
    }
    // A pack portrait as the dossier's portrait record from its safe image URL, or null. Story Block keeps a cast portrait up to 150 KB and
    // 1200 px, so there is no re-compression: a data: URL is kept as it is, anything else is fetched once. The picture is saved ONCE as its own
    // user file named by its content (storage.js savePortraitFile: written only when absent) and the record is { path, type, hash, width?, height?,
    // sourceName, updatedAt }: the chat's state never holds the picture, and the file outlives the pack. A picture whose file cannot be written is
    // not given: the story's record has no room for the picture itself, so the next reply would read and upload it again.
    // Why the last read gave null (for the miss's Diagnostics line): an http status, the time-out, the type, the size or a file that could not be written.
    let readProblem = '';
    async function castPortraitRecord(url, fileName) {
        readProblem = 'it could not be read';
        try {
            let dataUrl = String(url || '');
            if (!/^data:/i.test(dataUrl)) {
                const controller = typeof AbortController === 'function' ? new AbortController() : null;
                const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;
                try {
                    const response = await fetch(dataUrl, controller ? { signal: controller.signal } : undefined);
                    if (!response?.ok) { readProblem = `the server answered ${response?.status ?? 'nothing'}`; return null; }
                    const blob = await response.blob();
                    if (!/^image\/(?:png|jpeg|webp)$/i.test(String(blob?.type || ''))) { readProblem = `it came as ${String(blob?.type || 'no type').slice(0, 40)}, not a picture`; return null; }
                    if (blob.size > 256 * 1024) { readProblem = 'it is over 256 KB'; return null; }
                    dataUrl = await new Promise(resolve => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(String(reader.result || ''));
                        reader.onerror = () => resolve('');
                        reader.readAsDataURL(blob);
                    });
                } finally {
                    if (timer) clearTimeout(timer);
                }
            }
            if (!/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(dataUrl) || dataUrl.length > 400_000) { readProblem = 'it was not a readable picture'; return null; }
            const own = { sourceName: String(fileName || '').slice(0, 120), updatedAt: Date.now() };
            const filed = await savePortraitFile(dataUrl, { headers: requestHeaders() });
            if (isPortraitFileRecord(filed)) return { ...filed, ...(await portraitImageSize(dataUrl) ?? {}), ...own };
            readProblem = 'its file could not be written';
            return null;
        } catch (error) {
            readProblem = error?.name === 'AbortError' ? 'it took over 8 seconds' : `it could not be read (${String(error?.message || error).slice(0, 60)})`;
            return null;
        }
    }
    // Whether the reader removed this person's dossier before (their name is in the dismissed groups).
    function castPersonDismissed(state, person) {
        const labels = new Set([person.name, person.entry?.name, ...(person.aliases || [])].map(normalizeName).filter(Boolean));
        return (state?.userDismissedGroups || []).some(group => (group?.labels || []).some(label => labels.has(label)));
    }

    // A new person's fill-in is asked about the dossier as it is now and is thrown away (and asked again) when the dossier changes meanwhile: one that
    // is queued for its first try or running holds back the link and the picture, and `castAfterFills` gives them once the fill-ins are through. Held for the
    // latest reply's fill-in only: one that never comes to an end (every call timing out, replies faster than the answer) keeps nobody's picture past the next reply.
    let heldForFill = false;
    function awaitsFill(state, npc, key) {
        const latest = latestMessageId(true);
        const waits = (state?.pendingBackfills || []).some(item => item?.npcId === npc.id && item.requestedMessageId === latest
            && ((fillPolicy(item).ownsCall && !item.attempts) || rt.fillsInFlight.has(`${key}|${npc.id}`)));
        if (waits) heldForFill = true;
        return waits;
    }
    async function castAfterFills() {
        if (!heldForFill || replayScope()) return false;
        heldForFill = false;
        return castPortraitDue() ? castSync() : false;
    }

    function castDue(state, adapter) {
        const people = castList();
        if (!Array.isArray(people) || !people.length) return [];
        const made = adapter.castMade?.() ?? {};
        return metWithEntry(people).filter(person => {
            if (!Object.hasOwn(made, person.key) || castPersonDismissed(state, person)) return false;
            const matches = (state.npcs || []).filter(npc => dossierFor([npc], person));
            if (!matches.length) return true;
            const pending = matches.length === 1 && state.castSeedPending?.[matches[0].id];
            return Boolean(pending && pending.messageId === latestMessageId(true) && metWithEntry(people).filter(other => dossierFor([matches[0]], other)).length === 1
                && pending.lineageKey === lineageCheckpointKey(chatLineage(chatContext().chat || []), pending.messageId));
        });
    }
    // The dossiers made before their cast person was met (a `+ npc` line, a scan) that match exactly one met person: they are linked to the cast
    // (castFrom) so the pack's picture can follow. Worked out from the dossiers and the cast alone, so a swipe, a rewind and a reload agree.
    function castLinksDue(state, adapter) {
        const made = adapter.castMade?.() ?? {};
        const people = metWithEntry(castList()).filter(person => Object.hasOwn(made, person.key));
        if (!people.length) return [];
        // A dossier the seeding below is about to fill (its pending mark still holds) is seeded, not linked.
        const seeding = new Set(castDue(state, adapter).map(person => dossierFor(state.npcs || [], person)?.id).filter(Boolean));
        return castLinkTargets(state?.npcs, people, person => castPersonDismissed(state, person)).filter(({ npc }) => !seeding.has(npc.id) && !awaitsFill(state, npc, getChatKey()));
    }
    // `state` with those dossiers linked (a new object; `state` itself is not changed).
    function withCastLinksMade(state, adapter) {
        const names = adapter.packNames?.() ?? {};
        const links = castLinksDue(state, adapter);
        if (!links.length) return state;
        const linked = new Map(links.map(({ npc, person }) => [npc.id, linkToCast(npc, person, { packName: names[person.pack] ?? '', gated: adapter.worldSecretsOn?.() === true, placeName: adapter.placeName })]));
        return { ...state, npcs: state.npcs.map(npc => linked.get(npc.id) ?? npc) };
    }
    // The cast person of a dossier the story made before Story Director counted the meeting (a `+ npc` line names an unmet person who is in the scene): the
    // met list does not hold them, so their entry (and its picture) is asked by the dossier's own name or alias, exactly as that line did. Null when none fits.
    function unmetCastPerson(adapter, npc) {
        for (const name of [npc.name, ...(Array.isArray(npc.aliases) ? npc.aliases : [])].filter(Boolean).slice(0, 4)) {
            const answer = adapter.castAnswer?.(name);
            if (!Array.isArray(answer)) return null;
            // (the entry is kept for a met person only, so the one asked for is read as met here, as src cast-first.js does for the same line)
            const found = findCastPerson(normalizeCast(answer.map(raw => (raw && typeof raw === 'object' && !raw.met ? { ...raw, met: { on: null, where: '' } } : raw))), npc.castFrom.key);
            if (found?.entry) return found;
        }
        return null;
    }
    // The cast dossiers that may be given the pack's picture now (src/cast-dossier.js castPortraitWanted: made from the cast, no portrait of
    // their own, none removed on purpose) and for whom Story Block's `packs.portrait` now answers for their entry's `portrait`:
    // [{ npc, person, url, file }]. A picture that could not be read is asked for again after a few minutes, at most three times (castPortraitMisses).
    function castPortraitTargets(state, adapter, key = getChatKey()) {
        const wanting = (state?.npcs || []).filter(castPortraitWanted);
        if (!wanting.length) return [];
        const people = metWithEntry(castList());
        const targets = [];
        for (const npc of wanting) {
            const person = findCastPerson(people, npc.castFrom.key) ?? unmetCastPerson(adapter, npc);
            const file = person?.entry?.portrait;
            const url = file ? adapter.packPortraitUrl?.(person.pack, file) : null;
            if (url && !castPortraitMisses.blocks(`${key}|${npc.id}|${url}`)) targets.push({ npc, person, url, file });
        }
        return targets;
    }
    // The forms of cast dossiers that may be given the pack's picture of that form now (cast-dossier-parts/form-portrait.js castFormsWanting), found and asked
    // for as above: [{ npc, person, url, file, form }], `form` by the dossier's own name for it (dossierFormFor). Nothing is asked for a person with no form that lacks a picture.
    function castFormTargets(state, adapter, key = getChatKey()) {
        const wanting = (state?.npcs || []).map(npc => ({ npc, forms: castFormsWanting(npc, state.formPortraitAssets?.[npc?.id]).map(formPortraitKey) })).filter(({ forms }) => forms.length);
        if (!wanting.length) return [];
        const people = metWithEntry(castList());
        return wanting.flatMap(({ npc, forms }) => {
            const person = findCastPerson(people, npc.castFrom.key) ?? unmetCastPerson(adapter, npc);
            const names = (person?.entry?.forms ?? []).map(item => item.name);
            return (person?.entry?.formPictures ?? []).map(({ form, file }) => ({ form: dossierFormFor(npc, names, form), file })).filter(({ form }) => forms.includes(formPortraitKey(form))).map(({ form, file }) => ({ npc, person, url: adapter.packPortraitUrl?.(person.pack, file), file, form }))
                .filter(({ url }) => url && !castPortraitMisses.blocks(`${key}|${npc.id}|${url}`));
        });
    }
    const formPictureKey = (person, file) => `${person.key}|${file}`;
    // The dossiers not from the cast that answer to exactly one named figure of the world's lore (Story Block's `packs.figures`) and have no picture:
    // [{ npc, figure, url, file }] (dossier/figure-portrait.js). Fetched, remembered as missed and filled like a cast dossier's picture.
    function figureTargets(state, adapter, key = getChatKey()) {
        if (!(state?.npcs || []).length || typeof adapter.packFigures !== 'function') return [];
        return figurePortraitTargets(state.npcs, adapter.packFigures()).filter(({ npc, url }) => !castPortraitMisses.blocks(`${key}|${npc.id}|${url}`) && !awaitsFill(state, npc, key));
    }
    // Whether the sync has a picture to give a cast or figure dossier (a cheap look, no wait): the adapter asks before it runs the sync for this alone.
    function castPortraitDue() {
        try {
            const adapter = adapterMeters();
            const key = getChatKey();
            if (!adapter || getSettings().enabled === false || !key || key === 'no-chat' || chatHydrationStatus(key) !== 'ready') return false;
            const state = getChatState(key);
            return castLinksDue(state, adapter).length > 0 || castPortraitTargets(state, adapter, key).length > 0 || castFormTargets(state, adapter, key).length > 0 || figureTargets(state, adapter, key).length > 0;
        } catch {
            return false;
        }
    }
    // One run at a time. A call that comes while one is running (the step ends while a picture is being read) is not lost: the run goes round once more.
    let castSyncAgain = false;
    async function castSync() {
        if (castSyncRunning) { castSyncAgain = true; return false; }
        castSyncRunning = true;
        let any = false;
        try {
            do {
                castSyncAgain = false;
                if (await castSyncOnce()) any = true;
            } while (castSyncAgain);
        } finally {
            castSyncRunning = false;
        }
        return any;
    }
    async function castSyncOnce() {
        const adapter = adapterMeters();
        if (!adapter || getSettings().enabled === false) return false;
        const key = getChatKey();
        if (!key || key === 'no-chat' || chatHydrationStatus(key) !== 'ready') return false;
        if (!castDue(getChatState(key), adapter).length && !castLinksDue(getChatState(key), adapter).length && !castPortraitTargets(getChatState(key), adapter, key).length && !castFormTargets(getChatState(key), adapter, key).length && !figureTargets(getChatState(key), adapter, key).length) return false;
        const mark = chatHeadMark();
        const names = adapter.packNames?.() ?? {};
        const portraits = new Map();
        for (const person of castDue(getChatState(key), adapter)) {
            const url = person.entry.portrait ? adapter.packPortraitUrl?.(person.pack, person.entry.portrait) : null;
            if (!url) continue;
            const record = await castPortraitRecord(url, person.entry.portrait);
            portraits.set(person.key, record);
            // (a miss here leaves the new dossier without a picture: the later fill tries again, and Diagnostics says why)
            if (!record) castPortraitMisses.note(`${key}|new:${person.key}|${url}`, { chatKey: key, name: person.entry.name || person.name, file: person.entry.portrait, reason: readProblem });
        }
        // A cast dossier made while its picture was missing (the pack imported without pictures) gets it once the pack answers for it; a met figure of the
        // world's lore (no castFrom) gets theirs the same way. Both are worked out on the dossiers as linked to the cast, as the write below sees them.
        const pictures = new Map();
        const linkedNow = withCastLinksMade(getChatState(key), adapter);
        for (const target of [...castPortraitTargets(linkedNow, adapter, key), ...figureTargets(linkedNow, adapter, key)]) {
            const record = await castPortraitRecord(target.url, target.file);
            const missKey = `${key}|${target.npc.id}|${target.url}`;
            if (record) { pictures.set(target.npc.id, { url: target.url, record }); castPortraitMisses.given(missKey); if (target.person) castPortraitMisses.given(`${key}|new:${target.person.key}|${target.url}`); }
            else castPortraitMisses.note(missKey, { chatKey: key, name: target.npc.name, file: target.file, reason: readProblem });
        }
        // The pack's pictures of their forms: for the dossiers there are, and for the ones made below. A file reference only (one that could not be filed is a miss).
        const formPictures = new Map();
        const forms = [...castFormTargets(linkedNow, adapter, key), ...castDue(linkedNow, adapter).flatMap(person => (person.entry.formPictures ?? [])
            .map(({ file }) => ({ person, url: adapter.packPortraitUrl?.(person.pack, file), file })).filter(({ url }) => url))];
        for (const { npc, person, url, file } of forms) {
            if (formPictures.has(formPictureKey(person, file))) continue;
            const record = await castPortraitRecord(url, file);
            if (record) formPictures.set(formPictureKey(person, file), { url, record });
            const missKey = npc ? `${key}|${npc.id}|${url}` : `${key}|new:${person.key}|${url}`;
            if (record) castPortraitMisses.given(missKey);
            else castPortraitMisses.note(missKey, { chatKey: key, name: npc?.name || person.entry.name || person.name, file, reason: readProblem });
        }
        // The same checks as any other change to the dossiers, after the waits: the chat and its head are still the ones asked about.
        if (!await ensureFreshMutationBoundary('make dossiers from the cast', key, { notify: false })) return false;
        if (getChatKey() !== key || !chatHeadUnchanged(mark)) return false;
        const settings = getSettings();
        const messageId = latestMessageId(true);
        let working = getChatState(key);
        const made = [];
        // A dossier made before its person was met is linked to the cast first (only castFrom), so the picture step below sees it.
        const linked = castLinksDue(working, adapter);
        if (linked.length) working = withCastLinksMade(working, adapter);
        for (const person of castDue(working, adapter)) {
            const existing = dossierFor(working.npcs, person);
            if (existing && working.castSeedPending?.[existing.id]) {
                const seeded = seedCastAdmission(working, existing, person, { packName: names[person.pack] ?? '', gated: adapter.worldSecretsOn?.() === true, placeName: adapter.placeName, ageDates: adapter.castAgeDates?.() });
                if (seeded) { working.npcs = working.npcs.map(npc => npc.id === seeded.id ? seeded : npc); made.push(seeded); }
                continue;
            }
            const added = applyNpcStateCommand(working, { action: 'add', name: person.entry.name || person.name }, {
                maxNpcs: settings.maxNpcs, archiveAfter: settings.staleArchiveAfter, excludeNames: currentExclusions(), turn: working.turn, relationshipBaseline: settings.relationshipBaseline,
            });
            if (added.report.status !== 'added') continue;
            const base = added.state.npcs.find(npc => npc.id === added.report.npcId);
            const portrait = portraits.get(person.key) ?? null;
            const filled = base ? applyCastEntry(base, person, { packName: names[person.pack] ?? '', portrait, gated: adapter.worldSecretsOn?.() === true, placeName: adapter.placeName, ageDates: adapter.castAgeDates?.() }) : null;
            if (!filled) continue;
            // (first meeting) The person was met at this reply (Story Director's answer): the dossier made here has never been present, so the fact is hers too.
            const facts = scanMemoryFacts(working, settings, chatLineage(chatContext().chat || []), messageId, chatContext().name1, { hosted: true });
            const meeting = firstMeetingCandidates(base, { ...filled, present: true, location: person.met?.where || filled.location }, { facts, R: messageId, player: facts?.player });
            if (meeting.length) {
                // (memory dates) `met.on` is story minutes, never text: the date is the first-meeting reply's own story date, the same words every other
                // automatic memory carries (a string `on` from an older host is kept as given).
                const metOn = typeof person.met?.on === 'string' ? person.met.on.trim().slice(0, 40) : '';
                const metDate = metOn || storyDateTextAt(messageId);
                if (metDate) meeting[0].date = metDate;
                applyNpcMemories(filled, filled, {}, { candidates: meeting });
                filled.memoryStamps = stampMemories(filled, filled, messageId, () => metDate);
            }
            const record = normalizeNpcRecord(filled);
            if (portraitHasImage(record.portrait)) {
                const fingerprint = appearanceFingerprint(record);
                if (fingerprint) record.portrait = { ...record.portrait, appearanceFingerprint: fingerprint };
            }
            added.state.npcs = added.state.npcs.map(npc => (npc.id === record.id ? record : npc));
            working = added.state;
            made.push(record);
        }
        // The pictures: only a dossier that still has none, still of the cast (or still answering to that one figure), whose picture was read for the address the pack gives now.
        const given = [];
        for (const target of [...castPortraitTargets(working, adapter, key), ...figureTargets(working, adapter, key)]) {
            const got = pictures.get(target.npc.id);
            if (!got || got.url !== target.url) continue;
            const fingerprint = appearanceFingerprint(target.npc);
            const portrait = fingerprint ? { ...got.record, appearanceFingerprint: fingerprint } : got.record;
            const next = target.figure ? applyFigurePortrait(target.npc, portrait, target.figure) : applyCastPortrait(target.npc, portrait);
            if (next === target.npc) continue;
            working.npcs = working.npcs.map(npc => (npc.id === next.id ? next : npc));
            given.push(next.id);
        }
        for (const { npc, person, url, file, form } of castFormTargets(working, adapter, key)) {
            const got = formPictures.get(formPictureKey(person, file));
            const held = working.npcs.find(item => item.id === npc.id);   // (a second form of the same person: the record the first one gave)
            if (!got || got.url !== url || !held) continue;
            const fingerprint = appearanceFingerprint(held, { form });
            const next = applyCastFormPortrait(held, form, { ...got.record, ...(fingerprint ? { appearanceFingerprint: fingerprint } : {}) }, working.formPortraitAssets?.[npc.id]);
            if (next === held) continue;
            working.npcs = working.npcs.map(item => (item.id === npc.id ? next : item));
            given.push(npc.id);
        }
        if (!made.length && !given.length && !linked.length) { if (pictures.size || formPictures.size) renderDossier(); return false; } // a same-file repair changes no state, but the blank picture is drawn again
        if (messageId >= 0) noteChatLineage(working);
        setChatState(key, working);
        persistCritical(key);
        renderDossier();
        if (made.length) updateInjection();
        return true;
    }

    return { castPortraitDue, castSync, castAfterFills };
}
