// The data modules' Setup actions (extracted from data-modules/part.js): pinning,
// migrating and attaching a module, and creating, editing or removing a chat block.
import { DM_LIMITS as L } from '../schema.js';
import { validateDataModules, validateDataMigration, dataModuleDefaults, dataModuleHash } from '../check.js';
import { copy, refuse, atPath, scalarHolds, carryEntries } from '../interpreter.js';
import { activeDefinition, inputsOf, instanceOf, resolveActor } from '../adapters.js';
import { hashJson } from '../../../core/replay.js';
import { fill } from '../../../core/strings.js';
import { E, B, stateOf, draftOf, activeCount, blockCount, instancePath, checkedTarget, newInstance } from './shared.js';

export function createBlocks(deps) {
    const { reader, offers, dependency, guard, finish, restore } = deps;
    function target(ctx, payload, migrate = false, call = {}) {
        reader(ctx);
        const offer = offers().find(entry => entry.module === payload.module);
        if (!offer || offer.hash !== payload.hash || offer.packHash !== payload.packHash) refuse('STALE', '', 'The installed module offer changed; inspect it again.');
        call.label = offer.definition.name;
        const prefix = stateOf(ctx);
        dependency(offer.definition, prefix);
        const definition = checkedTarget(offer.definition, prefix);
        const draft = draftOf(ctx);
        const old = draft.active[definition.id];
        if (migrate ? !old : Boolean(old)) refuse('DM_SCHEMA', '', migrate ? 'No pin to migrate.' : 'This module is already pinned.');
        if (!migrate && activeCount(prefix.domains.dataModules) >= L.pins) refuse('DM_BUDGET', '', B.limit);
        const generation = (old?.generation ?? 0) + 1;
        const inputs = inputsOf(prefix, definition);
        if (payload.subjects !== undefined && !Array.isArray(payload.subjects)) refuse('DM_SCHEMA', 'subjects', 'Subjects must be a list of SD actor IDs.');
        const subjects = migrate ? old.subjects : definition.scope === 'chat' ? ['chat'] : (payload.subjects ?? []).map(who => resolveActor(prefix, who));
        if (!Array.isArray(subjects) || new Set(subjects).size !== subjects.length || subjects.length > L.subjects) refuse('DM_BUDGET', 'subjects', 'Subjects must be distinct and fit the subject budget.');
        let addition = null, drop = [];
        if (migrate) {
            const result = validateDataMigration(activeDefinition(prefix, definition.id), definition);
            if (!result.ok) refuse('DM_SCHEMA', result.errors[0].path, result.errors[0].message);
            addition = dataModuleDefaults(result.add);
            drop = result.drop ?? [];
        }
        const pin = { definition, packId: offer.packId, packVersion: offer.packVersion, packHash: offer.packHash, interpreter: 1 };
        draft.pins[offer.hash] = copy(pin);
        draft.active[definition.id] = { hash: offer.hash, generation, subjects };
        if (!migrate) draft.instances[definition.id] = definition.scope === 'chat' ? { chat: newInstance(definition, inputs) }
            : { characters: Object.fromEntries(subjects.map(id => [id, newInstance(definition, inputs)])) };
        else for (const subject of subjects) {
            const fields = atPath(draft, instancePath(definition.id, subject)).fields;
            for (const field of drop) delete fields[field];
            Object.assign(fields, addition);
        }
        const decision = { subjects, inputs, addition, ...(drop.length ? { drop } : {}), previous: old?.hash ?? null };
        const recorded = guard(ctx, prefix, { kind: migrate ? 'dm.migrate' : 'dm.pin', module: definition.id, hash: offer.hash, generation,
            imports: Object.keys(definition.imports), decision, pin, bound: true });
        return finish(ctx, prefix, draft, recorded, { pin: true, result: { subjects, generation }, summary: `${definition.name}: ${migrate ? 'migrated' : 'pinned'} for this chat.` });
    }
    function changeBlock(ctx, payload, action, call = {}) {
        if (ctx.cause !== 'ui' || ctx.caller !== null) refuse('REFUSED', '', B.reader);
        if (restore()?.state === 'pending') refuse('RESTORE_PENDING', '', E.restorePending);
        const prefix = stateOf(ctx), domain = prefix.domains.dataModules;
        const module = action === 'define' ? `pack.chat/${payload.definition?.slug ?? ''}` : deps.resolveModule(prefix, payload.module);
        const old = domain?.active?.[module], previous = activeDefinition(prefix, module);
        if (action === 'define') {
            if (old) refuse('DM_SCHEMA', 'slug', B.exists);
            if (blockCount(domain) >= L.definitions) refuse('DM_BUDGET', '', fill(B.blockLimit, { max: L.definitions }));
            if (activeCount(domain) >= L.pins) refuse('DM_BUDGET', '', B.limit);
        } else if (!previous || previous.pack !== 'chat' || domain.pins[old.hash]?.packId !== 'chat') refuse('REFUSED', 'module', B.chatOnly);
        call.label = previous?.name ?? payload.definition?.name ?? module;
        if (action === 'remove') {
            const draft = draftOf(ctx);
            const recorded = guard(ctx, prefix, { kind: 'dm.remove', module, hash: old.hash, generation: old.generation,
                reads: [['fields'], ['timers'], ['offers'], ['settled']], decision: { previous: old.hash }, bound: true });
            delete draft.active[module];
            delete draft.instances[module];
            // The removed block's pin goes with it unless another active block still uses that definition (the redefine path below does the same): a pin left behind
            // would fill the retained pins until blocks were refused. Only a removal made now saves this op; a removal saved earlier replays as it was (its ops are kept).
            if (!Object.values(draft.active).some(entry => entry.hash === old.hash)) delete draft.pins[old.hash];
            const answer = finish(ctx, prefix, draft, recorded, { pin: true, result: { module }, summary: fill(B.removed, { name: previous.name }) });
            answer.data.edit = true;
            return answer;
        }
        const catalog = Object.keys(domain?.active ?? {}).map(id => activeDefinition(prefix, id)).filter(Boolean);
        const checked = validateDataModules([payload.definition], { packId: 'chat', capabilities: ['data-modules-v1', 'story-director'], definitions: catalog });
        if (!checked.ok) refuse(checked.errors[0].code, checked.errors[0].path, checked.errors[0].message);
        const definition = checked.definitions[0];
        if (definition.scope !== 'chat') refuse('DM_SCHEMA', 'scope', B.chatScope);
        if (action === 'redefine' && definition.id !== module) refuse('DM_SCHEMA', 'slug', B.sameSlug);
        // Each field and each button is a slot the form uses.
        const slots = Object.keys(definition.state).length + Object.values(definition.kinds).filter(kind => kind.ui).length;
        if (slots > L.kinds) refuse('DM_BUDGET', 'fields', B.kindLimit);
        dependency(definition, prefix);
        const inputs = inputsOf(prefix, definition), hash = dataModuleHash(definition);
        const generation = Math.max(ctx.rev, (old?.generation ?? 0) + 1);
        const pin = { definition, packId: 'chat', packVersion: '0', packHash: null, interpreter: 1 };
        const instance = newInstance(definition, inputs);
        if (previous) {
            const oldInstance = instanceOf(prefix, module), fields = oldInstance?.fields ?? {};
            for (const [field, schema] of Object.entries(definition.state)) {
                // A List of entries is carried part by part, so that adding, removing or renaming a part never empties it; a Most entries below the count is refused.
                if (schema.type === 'entries' && previous.state[field]?.type === 'entries') {
                    const carried = carryEntries(schema, fields[field]);
                    if (!carried) refuse('DM_BOUNDS', 'fields', fill(B.listShrinks, { name: schema.label ?? field, n: fields[field].length }));
                    instance.fields[field] = carried;
                } else if (previous.state[field]?.type === schema.type && scalarHolds(schema, fields[field])) instance.fields[field] = copy(fields[field]);
            }
            instance.offers = copy(oldInstance?.offers ?? {});
            instance.settled = copy(oldInstance?.settled ?? {});
            for (const timer of definition.timers) {
                const before = previous.timers.find(item => item.id === timer.id);
                if (before && hashJson(before) === hashJson(timer) && hashJson(previous.imports[before.clock]) === hashJson(definition.imports[timer.clock])
                    && oldInstance?.timers?.[timer.id]) instance.timers[timer.id] = copy(oldInstance.timers[timer.id]);
            }
        }
        const draft = draftOf(ctx);
        draft.pins[hash] = copy(pin);
        draft.active[module] = { hash, generation, subjects: ['chat'] };
        draft.instances[module] = { chat: instance };
        // The definition this one replaces is not kept (every block that used it carries its own recorded pin, and a swipe or delete of this
        // reply brings the old pin back with the state before it): the pins would otherwise fill up, one for each edit, until 16 refused all blocks.
        if (old && old.hash !== hash && !Object.values(draft.active).some(entry => entry.hash === old.hash)) delete draft.pins[old.hash];
        const recorded = guard(ctx, prefix, { kind: `dm.${action}`, module, hash, generation,
            reads: previous ? [['fields'], ['timers'], ['offers'], ['settled']] : [], imports: Object.keys(definition.imports),
            decision: { subjects: ['chat'], inputs, previous: old?.hash ?? null }, pin, bound: true });
        const answer = finish(ctx, prefix, draft, recorded, { pin: true, result: { module, generation },
            summary: fill(action === 'define' ? B.defined : B.redefined, { name: definition.name }) });
        answer.data.edit = true;
        return answer;
    }
    function attach(ctx, payload, call = {}) {
        reader(ctx);
        const prefix = stateOf(ctx), module = deps.resolveModule(prefix, payload.module), definition = activeDefinition(prefix, module);
        call.label = definition?.name ?? call.label;
        if (!definition || definition.scope !== 'character') refuse('DM_SCHEMA', '', 'Attach needs a supported character module.');
        dependency(definition, prefix);
        const subject = resolveActor(prefix, payload.who), draft = draftOf(ctx), active = draft.active[module];
        if (active.subjects.includes(subject)) refuse('CLAIMED', 'who', 'Actor is already attached.');
        if (active.subjects.length >= L.subjects) refuse('DM_BUDGET', 'who', 'Subject budget exhausted.');
        active.subjects.push(subject);
        const inputs = inputsOf(prefix, definition);
        draft.instances[module].characters[subject] = newInstance(definition, inputs);
        const recorded = guard(ctx, prefix, { kind: 'dm.attach', module, hash: active.hash, generation: active.generation, subject,
            actor: true, imports: Object.keys(definition.imports), decision: { inputs }, bound: true });
        return finish(ctx, prefix, draft, recorded, { pin: true, result: { subject }, summary: `${definition.name}: attached ${subject}.` });
    }
    return { target, changeBlock, attach };
}
