// The Story Block data-module part (extracted from data-modules/part.js): it wires the
// domain, `dm.*` commands, party kind, queries, cards, hooks and prompt context from the part files.
import { DM_LIMITS as L } from '../schema.js';
import { validateDataMigration, dataModuleDefaults } from '../check.js';
import { copy } from '../interpreter.js';
import { activeDefinition, actorsOf, inputsOf, instanceOf, publicView } from '../adapters.js';
import { rpgLib } from '../../rpg/rpg-lazy.js';
import { CHECK_GRAMMAR, LEAN_RPG_FEATURE, checksOn } from '../../rpg/names.js';
import { readSheet } from '../../rpg/read.js';
import { blockText } from '../../../core/prompt-blocks/block-text.js';
import { DATA_MODULES_PROMPT_BLOCKS } from '../prompt-blocks.js';
import { createCore } from './core.js';
import { createSkills } from './skills.js';
import { createParty } from './party.js';
import { createAct } from './act.js';
import { holdingOf } from '../holding/read.js';
import { MONTH_CUE_TOKENS, monthCue } from '../holding/tail.js';
import { postLines, postRoom } from '../holding/post-tail.js';
import { createVacate } from '../holding/vacate.js';
import { createBlocks } from './blocks.js';
import { createFields } from './fields.js';
import { validateDomain, resolveModule, moduleView, pinnedPresentation, grammarFor, replayInputs } from './views.js';
import { referenceOf } from '../grammar.js';
import { blockCardSlots, tailLines, tailRoom } from './prompt.js';
import { B, initial } from './shared.js';
import { quietRole } from './replaced.js';

export function createDataModulesPart(opts = {}) {
    // Build parts in order: act.js and blocks.js read earlier parts when they are created.
    const d = createCore(opts);
    d.resolveModule = resolveModule;
    Object.assign(d, createSkills(d));
    Object.assign(d, createParty(d));
    Object.assign(d, createAct(d));
    Object.assign(d, createBlocks(d));
    Object.assign(d, createFields(d));
    Object.assign(d, createVacate(d));
    const { state, settings, boardOn, rpgReplaced, wrap, offers, guard, finish, setField, tick, settle, vacate, afterCapture, act } = d;
    const replaced = () => { try { return rpgReplaced() === true; } catch { return false; } };
    // The `! dm` kind stays enabled while any block is pinned (a Re-read of a kept line must reach act.js); its grammar line is taught while some pinned block is not quiet.
    const loud = () => Object.keys(state()?.domains?.dataModules?.active ?? {}).some(id => !quietRole(activeDefinition(state(), id), replaced()));
    const kind = { get enabled() { return Object.keys(state()?.domains?.dataModules?.active ?? {}).length > 0; },
        grammar: () => loud() ? blockText(DATA_MODULES_PROMPT_BLOCKS, 'data-modules.kind.dm') : '', apply: wrap((ctx, line, call) => act(ctx, {}, line, call)) };
    return {
        promptBlocks: DATA_MODULES_PROMPT_BLOCKS,
        domains: { dataModules: { initial, deferred: true, snapshot: 'when-present', scratch: ['perReply', 'boardFlags'], validate: validateDomain } },
        commands: { 'dm.pin': wrap((ctx, payload, call) => d.target(ctx, payload, false, call)), 'dm.migrate': wrap((ctx, payload, call) => d.target(ctx, payload, true, call)),
            'dm.define': wrap((ctx, payload, call) => d.changeBlock(ctx, payload, 'define', call)),
            'dm.redefine': wrap((ctx, payload, call) => d.changeBlock(ctx, payload, 'redefine', call)),
            'dm.remove': wrap((ctx, payload, call) => d.changeBlock(ctx, payload, 'remove', call)),
            'dm.attach': wrap(d.attach), 'dm.set': wrap(setField), 'dm.act': wrap((ctx, payload, call) => act(ctx, payload, null, call)), 'dm.capture': { internal: true, handler: wrap((ctx, line, call) => act(ctx, {}, line, call)) },
            'dm.tick': { internal: true, handler: wrap(tick) }, 'dm.settle': { internal: true, handler: wrap(settle) },
            'dm.vacate': { internal: true, handler: wrap(vacate) },
            // The Ask card's "Add to party" (rpg only: the feature gate leaves it out while the RPG is off).
            'dm.join': Object.assign(wrap(d.addParty), { feature: LEAN_RPG_FEATURE }),
            // A full party's card: the member the reader picked steps out and the newcomer joins (one reader action).
            'dm.bench': Object.assign(wrap(d.benchParty), { feature: LEAN_RPG_FEATURE }) },
        // `+ party Name | about: … | class: I | best: int` and `- party Name`: under the RPG feature, out of the grammar while Companions who join is Off, and
        // until the story has a Character block (a party line means something only once there is a party).
        // `? roll Name | skill or stat | difficulty` (an older reply also wrote the die; the `diceInOrder` mark gives code the die): story checks (lean-rpg/checks; Story Director owns `check`). Here the line is only read and kept; the reply's step after its
        // lines (practice.js checkStep) works it against the dice recorded with the reply and the sheet. Which replies use it is the reply's own rule mark (`checks`, rule-marks.js),
        // not today's switch: Story checks Off takes the grammar line and the dice away from new replies only (Rolls does not matter: it is for fights), and an earlier reply's lines keep their results on a Re-read.
        // The grammar line is constant text: it does not depend on the party.
        kinds: { roll: { grammar: () => (checksOn(settings()) ? CHECK_GRAMMAR : ''), feature: LEAN_RPG_FEATURE,
            apply(ctx, line) {
                if (!ctx.carrier?.rules?.includes('checks')) return ctx.fail('INVALID', `This reply was written before story checks, so "${line?.raw}" was not used.`);
                const inOrder = ctx.carrier.rules.includes('diceInOrder');
                const parsed = rpgLib()?.parseCheckLine(line?.raw, { dieOptional: inOrder }) ?? { ok: false, reason: 'the RPG is still loading' };
                if (!parsed.ok) return ctx.fail('INVALID', `"${line?.raw}" was not used: ${parsed.reason}.`);
                return { summary: '', narrate: false, data: { check: { raw: String(line.raw).slice(0, 200), ...(inOrder ? { inOrder: true } : {}) } } };
            } },
            dm: kind, party: { grammar: hint => { const lib = rpgLib(); return lib === null ? '' : hint?.view?.rule?.('partyFields') ?? true ? lib.joinGrammarOwn(lib.soulNaming(hint?.view?.state ?? state())) : lib.joinGrammar(); }, feature: LEAN_RPG_FEATURE, get enabled() { const lib = rpgLib(); return lib !== null && lib.joinMode(settings()) !== 'off' && lib.partyOf(state()).length > 0; }, apply: wrap(d.party) } },
        queries: { 'dataModules.offers': offers, 'dataModules.view': moduleView, 'dataModules.public': publicView,
            'dataModules.replayInputs': replayInputs, 'dataModules.actors': actorsOf, 'dataModules.holding': holdingOf,
            'dataModules.setup': prefix => {
                const installed = offers(), rows = [...installed];
                for (const [module, active] of Object.entries(prefix.domains?.dataModules?.active ?? {})) if (!rows.some(row => row.module === module)) {
                    const pin = prefix.domains.dataModules.pins[active.hash];
                    if (pin) rows.push({ ...copy(pin), hash: active.hash, module, ...(pin.packId === 'chat' ? { origin: B.origin } : {}) });
                }
                return rows.map(row => {
                    const active = prefix.domains?.dataModules?.active?.[row.module], pinned = activeDefinition(prefix, row.module);
                    let status = active ? 'Pinned' : 'Available', reason = '', additions = null, available = true;
                    if (active && !pinned) { status = 'Unsupported'; reason = 'Damaged or unknown interpreter pin; inspection only.'; }
                    else if (active && active.hash !== row.hash) {
                        const migration = validateDataMigration(pinned, row.definition);
                        status = migration.ok ? 'Migration available' : 'Unsupported';
                        reason = migration.ok ? '' : migration.errors[0].message;
                        additions = migration.ok ? dataModuleDefaults(migration.add) : null;
                    }
                    try { d.dependency(row.definition, prefix); } catch (error) { status = 'Waiting'; reason = error.message; available = false; }
                    const inputs = inputsOf(prefix, row.definition);
                    if (row.definition.timers.some(timer => inputs[timer.clock]?.minutes == null)) { status = 'Waiting'; reason ||= 'Story time has not been set.'; }
                    return { ...row, status, reason, additions, available, pinned: Boolean(active), pinnedDefinition: pinned ? copy(pinned) : null, subjects: active?.subjects ?? [],
                        actors: Object.values(actorsOf(prefix)), baseline: inputs, budgets: L };
                });
            },
            'dataModules.presentation': (prefix, { kind: name = 'screens', noTab = [] } = {}) => pinnedPresentation(prefix, name, Array.isArray(noTab) ? noTab : []) },
        hooks: { afterCapture, beforeGenerate: (view, info) => info?.commit === false ? undefined : d.due(view) },
        cards: blockCardSlots,
        context: {
            static: () => {
                const board = boardOn() === true;
                return grammarFor(state(), null, { rolled: board, board, replaced: replaced() });
            },
            tail: view => {
                const rpgOn = typeof view.feature === 'function' ? view.feature(LEAN_RPG_FEATURE) === true : true;
                const lines = tailLines(view.state, rpgOn, !rpgOn && view.featureOrReplacement?.(LEAN_RPG_FEATURE) === true);
                if (boardOn()) {
                    const lib = rpgLib();
                    // (an ended board fight is still a fight for this reply: the clear emptied the Foes block, but the reply that tells its end keeps the fight tail)
                    const ended = ['won', 'fled', 'lost'].includes(view.interactionStop);
                    const fight = ended || readSheet(view.state).foes.some(foe => foe.filled);
                    // (played: the board settled a segment in this reply, so the narrator tells its note; foes that stand unplayed get the "story goes on" line instead)
                    const played = ended || typeof view.interactionStop === 'string';
                    lines.push(...(lib?.boardReplyGrammar?.(view.state, { fight, ended, played }) ?? []));
                }
                const cue = monthCue(view);
                if (cue) lines.push(cue);
                const holding = holdingOf(view.state);
                if (holding) lines.push(...postLines(view.state, holding, referenceOf(Object.keys(view.state.domains.dataModules.active), holding.module)));
                return { lines, optional: [] };
            },
            // Tail room for the lines above: 100 tokens for each pinned module (300 for one with a role), on top of the core's own; none without a pin.
            extra: () => Object.keys(state()?.domains?.dataModules?.active ?? {}).slice(0, L.pins).reduce((sum, id) => quietRole(activeDefinition(state(), id), replaced()) ? sum : sum + tailRoom(activeDefinition(state(), id), true, instanceOf(state(), id)?.fields), 0)
                // (room for the holding's monthly reminder, kept whether or not this reply has it, and for what is said about its posts)
                + ((now, held) => (held ? MONTH_CUE_TOKENS + postRoom(held) + postRoom(held, now) : 0))(state(), holdingOf(state())),
        },
    };
}
