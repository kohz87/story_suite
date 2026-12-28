// Assembles the `npc` part: commands (on the people domain's bonds), queries, change-line kinds, prompt context and settings.
import { NPC_KIND, MILESTONE_KIND, CONTEXT_BUDGET, FEATURE_STAGES, FEATURE_DRIFT, FEATURE_MOOD_PULL, FEATURE_NOTES, FEATURES, isObject } from '../npc-meters-config.js';
import { SETTINGS_DEFAULTS, SETTINGS_SCHEMA } from '../npc-meters-schema.js';
import { createNpcCommands } from '../npc-meters-commands.js';
import { createNpcQueries } from '../npc-meters-queries.js';
import { createNpcPrompt } from '../npc-meters-prompt.js';
import { noteKinds } from '../../notes/npc-notes-kinds.js';
import { blockText } from '../../../../core/prompt-blocks/block-text.js';
import { NPC_GRAMMAR_PROMPT_BLOCKS } from '../../grammar-prompt-blocks.js';
import { createNpcReaders } from './readers.js';
import { createNpcRecords } from './records.js';
import { createNpcRun } from './run.js';
import { folded, foldedCommands } from './fold.js';
import { withStubs } from '../npc-lines-parts/stub.js';
import { createCastFirst } from '../npc-lines-parts/cast-first.js';
import { ARRIVE_COMMAND, createArrivals } from '../npc-lines-parts/present.js';
import { TWINS_COMMAND, withTwinSteps } from '../npc-lines-parts/twins.js';
import { seedCastBond } from './cast-bond.js';
import { REFILL_COMMAND, createCastRefill } from '../npc-lines-parts/cast-refill.js';
import { withMemories, memoryLine } from '../npc-lines-parts/memory.js';
import { pastMounts } from '../npc-lines-parts/mount-name.js';
import { secretLine } from '../npc-lines-parts/secret.js';
import { isDiedLine, diedLine } from '../npc-lines-parts/death.js';
import { toNamesake } from '../npc-lines-parts/which.js';
import { NPC_FIRST } from '../../notes/npc-notes-kinds-parts/grammar.js';


/**
 * The `npc` part (MODULES §A part shape): commands, queries (the meters are the people domain's `bonds`, see ./fold.js), the `npc` and `milestone`
 * change-line kinds and the prompt context. Hooks (each optional, each may throw — a throw reads as
 * "nothing known"):
 *   resolve(name)     → Delta's dossier for that name or alias: { id?, name, aliases, relationship } | null (id: its npc_ id, the key of its meters)
 *   baseline()        → Delta's base relationship values (new NPCs start there)
 *   caps()            → Delta's impact-tier caps { ordinary, meaningful, major, extreme } (a story line's step is held to its tier's)
 *   allowance()       → the reader's events per story day { ordinary, meaningful, major, extreme } (null: no limit; relationship-pacing.js)
 *   startTime(index)  → story-clock minutes before that reply (null when unavailable)
 *   startDate(index)  → that story day as the dossier writes it ("Goldwane 13"; '' when unavailable)
 *   secretRules(name) → that dossier's notes as [{ id, meter?, at?, when?, gate?, packId?, title? }] (never their text)
 *   secretTexts(name, ids) → [{ id, text }] for those notes (the tail and screens only)
 *                       (`name` here, in secretRules, setup and gateInputs: the id of the entry's owner when a stored dossier owns it; owners.asking)
 *   setup(name, labels) → that dossier's meter setup { track, limits } (the editor's)
 *   presets()         → the preset catalog (presetCatalog: built-ins and packs')
 *   feature(id)       → true / false for a feature the host knows; anything else: its default
 *   present()         → names of the NPCs present now
 *   settings()        → the module's stored settings (queries and the prompt; commands use ctx.settings)
 *   ownCommand(type, payload) → true while Delta's own adapter is sending exactly this command (its
 *                       scanner's npc.adjust, its tick); a button, screen or pack cannot make it true
 *   linesMode()       → true while the one-pass lines switch is on (N7 turns it on): `+ npc` stubs and the unknown-person rule (npc-lines-parts/stub.js); off by default
 *   levelOn()         → true while Story Block's RPG feature is on: a `~ npc` line may then state `level: N` (lines mode only; npc-lines-parts/level.js)
 *   playerNames()     → the player's and the played character's names (a stub is never made for them)
 *   headReply()       → the index of the latest reply (the reader's own values start its window)
 */
export function createNpcPart(hooks = {}) {
    const readers = createNpcReaders(hooks);
    const {
        call, resolve, baseline, tierCaps, rulesFor, presentNames, featureOn, catalog, normalized,
        storedSettings, tierAllowance, clockDay, clockMinutes, timeMinutes, defsFrom, readerAction, ownOrModule, headReply, commandReply, setupFor,
        ownRungs, rungsFor, limitsFor,
    } = readers;
    const records = createNpcRecords(readers);
    const { identify, identifyIn, ensure, note, changesFrom, settleRecord, openCloseNotes, tiered } = records;
    const { run } = createNpcRun({ ...readers, ...records });

    const shared = {
        call, resolve, baseline, tierCaps, rulesFor, presentNames, featureOn, catalog, normalized,
        storedSettings, tierAllowance, clockDay, clockMinutes, timeMinutes, defsFrom, readerAction, ownOrModule, headReply, commandReply, setupFor,
        ownRungs, rungsFor, limitsFor, identify, identifyIn, ensure, note, changesFrom, settleRecord,
        openCloseNotes, tiered, run, hooks,
    };
    const built = createNpcCommands(shared);
    // The meters live in the people domain's `bonds` (./fold.js): every command and change line runs on them as its `npc` slice.
    const commands = foldedCommands(built.commands);
    // `+ npc` stubs and the unknown-person rule: only while lines mode is on (hooks.linesMode; off, nothing differs).
    const linesMode = () => call(hooks.linesMode, false) === true;
    const date = at => (clockDay(at) === null ? '' : call(hooks.startDate, '', at));
    // A line about a pack person met or present here, before their dossier was made: made from the pack in the reply's step (SFF4 #1).
    const bond = (ctx, slice, who, person, npcRoom) => {
        if (!isObject(slice.npcs)) slice.npcs = {};
        const moodPull = featureOn(FEATURE_MOOD_PULL, ctx);
        let minutes = null;
        if (moodPull && typeof ctx.time === 'function') { try { minutes = ctx.time(); } catch { minutes = null; } }
        return seedCastBond(ctx, slice, who, person, { defs: defsFrom(normalized(ctx.settings(), ctx)), ensure, note, moodPull, minutes, notesOn: featureOn(FEATURE_NOTES, ctx), npcRoom });
    };
    const castFirst = createCastFirst({ baseline, bond });
    // NPCPRESENT: a person this reply's `+ present` (or a hook's giver:) brings in with no record yet gets one in the reply's step, after its lines.
    const arrive = createArrivals({ hooks, linesMode, baseline, castFirst });
    const twins = withTwinSteps(arrive, linesMode);   // (named twins share one birthday after the reply's lines)
    // A pack person remade without a profile (their first reply was deleted) gets it back first, so the twins step sees it.
    const refill = createCastRefill({ baseline, bond, defs: ctx => defsFrom(normalized(ctx.settings(), ctx)) });
    const afterCapture = (view, info) => {
        const fills = refill.afterCapture(view, info);
        const out = twins.afterCapture(view, info);
        return fills.length ? { ...out, commands: [...fills, ...(out?.commands ?? [])] } : out;
    };
    const captureLine = folded(pastMounts(withMemories(withStubs(built.captureLine, { hooks, linesMode, baseline, note, castFirst }), { linesMode, date, note }), linesMode));
    // `~ memory` and `~ reveal` (NSD8, NSD12): only in lines mode; untaught until N7 (grammar '', heads only). Off, a line of either is refused and changes nothing.
    const onlyLines = (name, apply) => folded((ctx, line = {}) => (linesMode(ctx) ? apply(ctx, line) : ctx.fail('REFUSED', `${name} lines are not on.`)));
    const memoryApply = onlyLines('~ memory', pastMounts((ctx, line) => memoryLine(ctx, line, { date, castFirst }), linesMode));
    const secretApply = onlyLines('~ reveal', (ctx, line) => secretLine(ctx, line, { identifyIn, rulesFor, run, call, hooks, defs: () => defsFrom(storedSettings()), castFirst }));
    // The host sends every line of the module to the one apply of the `npc` kind: `~ memory` and `~ reveal` go to their own, the rest to the change line.
    // A death line (NSD13, `~ npc Name | died | how: …`) is its own op, in lines mode only; off, it is an ordinary `~ npc` line, byte for byte.
    const diedApply = folded((ctx, line = {}) => diedLine(ctx, line));
    const dispatch = (ctx, line = {}) => (line.kind === 'memory' ? memoryApply(ctx, line) : line.kind === 'reveal' ? secretApply(ctx, line) : isDiedLine(line) && linesMode(ctx) ? diedApply(ctx, line) : captureLine(ctx, line));
    const { queries, ladderView, notesView, sliceOf, presentKeys } = createNpcQueries(shared);
    const { staticText, tail, redact } = createNpcPrompt(shared, { sliceOf, presentKeys });

    return {
        commands: { ...commands, [ARRIVE_COMMAND]: folded(twins.arrive), [TWINS_COMMAND]: twins.command, [REFILL_COMMAND]: folded(refill.command) },
        afterCapture,
        queries,
        kinds: {
            [NPC_KIND]: { grammar: '', heads: ['~ npc', '+ npc'], apply: toNamesake(dispatch), after: ['time', 'present', 'place'] },
            [MILESTONE_KIND]: { grammar: () => blockText(NPC_GRAMMAR_PROMPT_BLOCKS, 'npc-state.line.milestone'), apply: toNamesake(captureLine), feature: FEATURE_STAGES, after: ['time'], afterMarked: NPC_FIRST },
            ...noteKinds(toNamesake(captureLine)),
            memory: { grammar: '', heads: ['~ memory'], apply: toNamesake(memoryApply), after: ['time', 'present', 'place', 'npc', 'milestone', 'lie', 'know', 'taste', 'tie'] },
            reveal: { grammar: '', heads: ['~ reveal'], apply: toNamesake(secretApply), after: ['time', 'present', 'place', 'npc'] },
        },
        context: { static: staticText, tail, budget: CONTEXT_BUDGET },
        redact,
        settings: { defaults: { ...SETTINGS_DEFAULTS }, schema: SETTINGS_SCHEMA },
        features: FEATURES,
        featureOn: id => featureOn(id),
        identify: (npcs, label, owners) => identify(npcs ?? {}, label, owners),
        defs: () => defsFrom(storedSettings()),
        meterSettings: () => storedSettings(),
        /** True when Delta's per-reply tick has something to look at (a ladder, or a drifting meter). */
        tickWanted: () => {
            const settings = storedSettings();
            return (featureOn(FEATURE_STAGES) && Object.keys(settings.ladder).length > 0)
                || (featureOn(FEATURE_DRIFT) && settings.custom.some(def => def.drift))
                || featureOn(FEATURE_MOOD_PULL);
        },
        ladder: (record, asked) => (isObject(record) ? ladderView(record, storedSettings(), defsFrom(storedSettings()), asked) : null),
        notes: (record, asked) => (isObject(record) ? notesView(record, defsFrom(storedSettings()), asked) : { locked: [], opened: [] }),
    };
}
