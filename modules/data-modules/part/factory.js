// The Story Block data-module part (extracted from data-modules/part.js): it wires the
// domain, `dm.*` commands, kind, queries, cards, hooks and prompt context from the part files.
import { DM_LIMITS as L } from '../schema.js';
import { validateDataMigration, dataModuleDefaults } from '../check.js';
import { copy } from '../interpreter.js';
import { activeDefinition, actorsOf, inputsOf, publicView } from '../adapters.js';
import { blockText } from '../../../core/prompt-blocks/block-text.js';
import { DATA_MODULES_PROMPT_BLOCKS } from '../prompt-blocks.js';
import { createCore } from './core.js';
import { createAct } from './act.js';
import { holdingOf } from '../holding/read.js';
import { MONTH_CUE_TOKENS, monthCue } from '../holding/tail.js';
import { postLines, postRoom } from '../holding/post-tail.js';
import { createVacate } from '../holding/vacate.js';
import { createBlocks } from './blocks.js';
import { createFields } from './fields.js';
import { validateDomain, resolveModule, moduleView, pinnedPresentation, grammarFor, replayInputs, cardChips } from './views.js';
import { referenceOf } from '../grammar.js';
import { blockCardSlots, tailLines, tailRoom } from './prompt.js';
import { B, initial } from './shared.js';

export function createDataModulesPart(opts = {}) {
    // Build parts in order: act.js and blocks.js read earlier parts when they are created.
    const d = createCore(opts);
    d.resolveModule = resolveModule;
    Object.assign(d, createAct(d));
    Object.assign(d, createBlocks(d));
    Object.assign(d, createFields(d));
    Object.assign(d, createVacate(d));
    const { state, wrap, offers, guard, finish, setField, tick, settle, vacate, afterCapture, act } = d;
    // The `! dm` kind stays enabled while any block is pinned (a Re-read of a kept line must reach act.js); its grammar line is taught while a block is pinned.
    const kind = { get enabled() { return Object.keys(state()?.domains?.dataModules?.active ?? {}).length > 0; },
        grammar: () => Object.keys(state()?.domains?.dataModules?.active ?? {}).length > 0 ? blockText(DATA_MODULES_PROMPT_BLOCKS, 'data-modules.kind.dm') : '', apply: wrap((ctx, line, call) => act(ctx, {}, line, call)) };
    return {
        promptBlocks: DATA_MODULES_PROMPT_BLOCKS,
        domains: { dataModules: { initial, deferred: true, snapshot: 'when-present', scratch: ['perReply', 'boardFlags'], validate: validateDomain } },
        commands: { 'dm.pin': wrap((ctx, payload, call) => d.target(ctx, payload, false, call)), 'dm.migrate': wrap((ctx, payload, call) => d.target(ctx, payload, true, call)),
            'dm.define': wrap((ctx, payload, call) => d.changeBlock(ctx, payload, 'define', call)),
            'dm.redefine': wrap((ctx, payload, call) => d.changeBlock(ctx, payload, 'redefine', call)),
            'dm.remove': wrap((ctx, payload, call) => d.changeBlock(ctx, payload, 'remove', call)),
            'dm.attach': wrap(d.attach), 'dm.set': wrap(setField), 'dm.act': wrap((ctx, payload, call) => act(ctx, payload, null, call)), 'dm.capture': { internal: true, handler: wrap((ctx, line, call) => act(ctx, {}, line, call)) },
            'dm.tick': { internal: true, handler: wrap(tick) }, 'dm.settle': { internal: true, handler: wrap(settle) },
            'dm.vacate': { internal: true, handler: wrap(vacate) } },
        kinds: { dm: kind },
        queries: { 'dataModules.offers': offers, 'dataModules.view': moduleView, 'dataModules.public': publicView,
            'dataModules.replayInputs': replayInputs, 'dataModules.actors': actorsOf, 'dataModules.holding': holdingOf, 'dataModules.chips': cardChips,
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
            static: () => grammarFor(state()),
            tail: view => {
                const lines = tailLines(view.state);
                const cue = monthCue(view);
                if (cue) lines.push(cue);
                const holding = holdingOf(view.state);
                if (holding) lines.push(...postLines(view.state, holding, referenceOf(Object.keys(view.state.domains.dataModules.active), holding.module)));
                return { lines, optional: [] };
            },
            // Tail room for the lines above: 100 tokens for each pinned module, on top of the core's own; none without a pin.
            extra: () => Object.keys(state()?.domains?.dataModules?.active ?? {}).slice(0, L.pins).reduce((sum, id) => sum + tailRoom(activeDefinition(state(), id)), 0)
                // (room for the holding's monthly reminder, kept whether or not this reply has it, and for what is said about its posts)
                + ((now, held) => (held ? MONTH_CUE_TOKENS + postRoom(held) + postRoom(held, now) : 0))(state(), holdingOf(state())),
        },
    };
}
