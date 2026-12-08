// The scan merge: continuity merge plus per-NPC birthday, profile-development and field-change finalization.
import * as continuity from '../continuity-core.js';
import * as mechanics from '../core-mechanics.js';
import { isTerminalNpcDeath } from '../terminal-lifecycle.js';
import { holdAwayDossiers } from '../../away/away-hold.js';
import { reasonLooksFromWindow } from '../../appearance/appearance-window-reason.js';
import { getActiveCalendarConfig, normalizeCalendarDate, withStoryDateMemo } from '../../calendar/calendar.js';
import { anchorRecordedAge, applyNpcBirthdayUpdate, mergeNpcBirthdayKnowledge, normalizeNpcBirthday, reanchorDerivedBirthYearFromAge } from '../../birthday/birthday.js';
import { birthdayUpdateGrounded, withAppearanceDerivedApparentAge, birthdayUpdateRow, stampFieldChanges, calendarReference, applyDeterministicBirthdayRollover } from '../core-birthday.js';
import { prepareProfileDevelopmentState, appearanceUpdateForNpc, durableUpdateForNpc, recordAppearanceDiagnostic, recordSecondaryProfileDiagnostics, recordBirthdayDiagnostic } from '../core-profile-development.js';
import { finalizeProfileDevelopment } from '../core-profile-finalize.js';
import { storyDayFromText } from './calendar-days.js';
import { normalizeNpcRecord } from './npc-records.js';
import { followFoldedTies, settleScanRows } from '../core-merge-namesakes.js';

// A scan's merge. `heldAwayIds` (the dossiers of people away, Story Director's director.away): their stable
// profile fields and custom fields are held as if locked for this merge only (people/away/away-hold.js); nothing of
// the hold is stored, and without it the merge is exactly as before.
// `storyClock` (present, null for none): the clock at the reply being read, which every date in this merge then comes from. `pastRead`: that reply
// is older than the head, so reading it does not turn a later age back (calls/reply-date.js).
// `reasonFromWindow` (the reader's own Refresh only: nothing that replays may set it): a look change without a reason (appearance-window-reason.js).
export function mergeScanResult(state, scanResult, rawOptions = {}) {
    return withStoryDateMemo(() => mergeScanResultInPass(state, scanResult, rawOptions), ...('storyClock' in rawOptions ? [rawOptions.storyClock] : []));
}

function mergeScanResultInPass(state, scanResult, rawOptions = {}) {
    const hold = holdAwayDossiers(state, rawOptions.heldAwayIds);
    if (!hold) return mergeScanResultHeld(state, scanResult, rawOptions);
    const result = mergeScanResultHeld(hold.state, scanResult, rawOptions);
    result.state.npcs = hold.restore(result.state.npcs);
    return result;
}

function mergeScanResultHeld(state, givenScanResult, rawOptions = {}) {
    const rawScanResult = rawOptions.reasonFromWindow === true ? reasonLooksFromWindow(givenScanResult, rawOptions.developmentContext, state?.npcs) : givenScanResult;
    // Rows about namesakes are tied to one person (or dropped) before anything here matches them by name.
    const settled = settleScanRows(state?.npcs, rawScanResult, rawOptions.scenePresent?.present, Boolean(rawOptions.historicalRead || rawOptions.keepNamesakeRows));
    const scanResult = settled.scanResult;
    // Story day of the scanned message (its dated World State), unless the caller already resolved
    // it (carrying the last dated message forward). Undated chats leave it null and use turns.
    const supplied = rawOptions.storyDay;
    const suppliedDay = supplied === null || supplied === undefined || supplied === '' ? NaN : Number(supplied);
    const options = { ...rawOptions, storyDay: Number.isInteger(suppliedDay) ? suppliedDay : storyDayFromText(rawOptions.calendarSource) };
    const profilePrepared = prepareProfileDevelopmentState(state, scanResult, options);
    const sourceState = profilePrepared.state;
    const calendar = getActiveCalendarConfig();
    const reference = calendarReference(options, calendar);
    const referenceDate = reference.date;
    const previousRaw = Array.isArray(sourceState?.npcs) ? sourceState.npcs : [];
    const previous = previousRaw.map(raw => normalizeNpcBirthday(continuity.normalizeNpcRecord(raw), calendar, referenceDate));
    const profileUpdates = Array.isArray(scanResult?.profileUpdates) ? scanResult.profileUpdates
        : (Array.isArray(scanResult?.profile_updates) ? scanResult.profile_updates : []);
    const continuityOptions = { ...options, developmentSingleTarget: profileUpdates.length === 1 };
    const result = continuity.mergeScanResult(sourceState, scanResult, continuityOptions);
    if (settled.skipped.length) result.report.skipped.push(...settled.skipped);
    // From here a row tied to a record the merge folded away is read as the kept record's.
    const rows = followFoldedTies(scanResult, result.report.deduplicated);
    // The kept record's Personality/Speech plan and ledger are worked out again from its own record before the scan, now that a folded
    // record's tied rows can reach it: only those whose name that record already answered to.
    const plans = new Map(profilePrepared.plans);
    if (rows !== scanResult) {
        const answers = (row, keptId) => Boolean(row.name) && (state?.npcs || []).some(npc => String(npc?.id) === keptId && mechanics.npcMatchesLabel(npc, row.name));
        const again = prepareProfileDevelopmentState(state, followFoldedTies(scanResult, result.report.deduplicated, answers), options).plans;
        for (const { keptId } of result.report.deduplicated) if (again.has(String(keptId))) plans.set(String(keptId), again.get(String(keptId)));
    }
    const ordinary = Array.isArray(rows?.npcs) ? rows.npcs : [];
    const keptUpdates = Array.isArray(rows?.profileUpdates) ? rows.profileUpdates
        : (Array.isArray(rows?.profile_updates) ? rows.profile_updates : []);
    const diagnosticNpcRegistry = (result.state.npcs || []).map(npc => structuredClone(npc));

    result.state.npcs = (result.state.npcs || []).map(rawNpc => {
        const sources = mechanics.ownNpcRecords(rawNpc, previous, result.report.deduplicated);
        const rawSources = mechanics.ownNpcRecords(rawNpc, previousRaw, result.report.deduplicated);
        const ordinaryUpdate = birthdayUpdateRow(
            ordinary.find(raw => mechanics.scanRowMatchesNpc(raw, rawNpc)),
            keptUpdates.find(raw => mechanics.scanRowMatchesNpc(raw, rawNpc)),
        );
        let npc = normalizeNpcBirthday(rawNpc, calendar, referenceDate);
        if (ordinaryUpdate && birthdayUpdateGrounded(npc, ordinaryUpdate, options.developmentContext, calendar, referenceDate)) {
            npc = applyNpcBirthdayUpdate(npc, ordinaryUpdate, { ...options, calendarConfig: calendar, referenceDate });
        }
        const ageState = String(ordinaryUpdate?.ageState ?? ordinaryUpdate?.age_state ?? '').trim().toLowerCase();
        // A new exact age the merge took (told as an advance or correction, or simply unlike every record it came from) moves a derived year.
        if (npc.birthDateYearSource === 'derived' && sources.length
            && ((ageState === 'advance' || ageState === 'correct') ? sources.some(source => String(source.age) !== String(npc.age))
                : sources.every(source => String(source.age) !== String(npc.age)))) {
            npc = reanchorDerivedBirthYearFromAge(npc, calendar, referenceDate);
        }
        if (sources.length) npc = mergeNpcBirthdayKnowledge(sources, npc, calendar, referenceDate);

        const turnedBack = options.pastRead === true && rawSources.length > 0 && Number.isInteger(npc.calendarAge) && npc.calendarAge < Number(rawSources[0].age);
        // A grounded full current date turns a full birth date into deterministic chronology.
        // Chronological age is local arithmetic; the birthday rollover below may carry an already-numeric
        // apparent-age estimate by the same proven delta without using it to derive chronology.
        if (!turnedBack && !(npc.manualProfileFields || []).includes('age') && !isTerminalNpcDeath(npc)
            && referenceDate && Number.isInteger(npc.calendarAge) && normalizeCalendarDate(npc.birthDate, calendar)?.year !== null && npc.birthDateYearSource !== 'apparent'
            && !(reference.fallback && /^\d+$/.test(String(npc.age)) && npc.calendarAge < Number(npc.age))) {
            npc.age = String(npc.calendarAge);
        }
        const beforeDiagnosticNpc = rawSources[0] ? normalizeNpcBirthday(continuity.normalizeNpcRecord(rawSources[0]), calendar, referenceDate) : null;
        npc = turnedBack ? npc : applyDeterministicBirthdayRollover(
            npc,
            rawSources[0] || null,
            ordinaryUpdate,
            options,
            calendar,
            referenceDate,
        );
        const appearanceUpdate = appearanceUpdateForNpc(rows, npc);
        if (beforeDiagnosticNpc) {
            // Appearance is resolved by continuity before Personality/Speech finalization. Record
            // it first so adding observability does not change legacy development-row ordering.
            recordAppearanceDiagnostic(result.report, beforeDiagnosticNpc, npc, appearanceUpdate, continuityOptions, diagnosticNpcRegistry);
        }
        npc = finalizeProfileDevelopment(npc, plans.get(String(npc.id || '')), continuityOptions, result.report);
        const durableUpdate = durableUpdateForNpc(rows, npc);
        if (beforeDiagnosticNpc) {
            recordSecondaryProfileDiagnostics(result.report, beforeDiagnosticNpc, npc, durableUpdate, continuityOptions, diagnosticNpcRegistry);
            recordBirthdayDiagnostic(result.report, beforeDiagnosticNpc, npc, ordinaryUpdate, options, calendar, referenceDate);
        }
        const looked = withAppearanceDerivedApparentAge(npc, ordinaryUpdate?.appearance || rawNpc.appearance);
        // Only a person this scan read, counted from this reply's date: a first exact age (a year the reads above put on a made-up birthday is
        // counted again from today), or a rough year from their looks.
        const first = rawSources.every(source => !/^\d{1,3}$/.test(String(source.age ?? '').trim())
            && (source.birthDateYearSource === 'apparent' || !normalizeCalendarDate(source.birthDate, calendar)?.year));
        const uncounted = first && looked.birthDateSource === 'generated' && looked.birthDateYearSource === 'derived'
            ? { ...looked, birthDate: { ...looked.birthDate, year: null }, birthDateYearSource: '' } : looked;
        const finalNpc = ordinaryUpdate && !isTerminalNpcDeath(looked) ? anchorRecordedAge(uncounted, calendar, referenceDate) : looked;
        const changeBase = rawSources[0] ? normalizeNpcRecord(rawSources[0]) : null;
        return stampFieldChanges(changeBase, finalNpc, Math.trunc(Number(result.state?.turn ?? sourceState?.turn)), options.storyDay,
            Number.isInteger(options.sourceMessageId) ? options.sourceMessageId : null);
    });
    if (reference.extracted) {
        result.report = {
            ...(result.report || {}),
            calendarReference: {
                source: 'world-state',
                raw: reference.extracted.raw,
                date: structuredClone(reference.extracted.date),
            },
        };
    }
    return result;
}
