// The data modules' story and reader actions (extracted from data-modules/part.js): guessing
// a missing kind and the guarded `dm.act` evaluation.
import { dmOwn, dmKindWritesHidden } from '../schema.js';
import { copy, refuse, DataModuleError, createEvaluation, parseLabels, orList, atPath } from '../interpreter.js';
import { activeDefinition, inputsOf, resolveActor } from '../adapters.js';
import { hashJson } from '../../../core/replay.js';
import { refusalText } from '../interpreter-parts/refusal-text.js';
import { B, draftOf, stateOf, pairKey, subjectsOf, instancePath, prefixImports } from './shared.js';
import { namedChanges } from './prompt.js';
import { isHolding } from '../holding/read.js';
import { postLabels, postProblem } from '../holding/stays.js';
import { withPeople } from '../holding/person.js';

// Resolve an omitted kind only when exactly one kind with this op accepts the labels;
// capture and record marking share this rule.
export function withKind(definition, line) {
    const labels = line.labels ?? {};
    if (dmOwn(labels, 'kind')) return labels;
    const fits = Object.keys(definition.kinds).filter(name => {
        if (definition.kinds[name].op !== line.op) return false;
        try { parseLabels(definition, definition.kinds[name], { ...labels, kind: name }, { text: true }); return true; } catch (error) {
            if (error instanceof DataModuleError) return false;
            throw error;
        }
    });
    return fits.length === 1 ? { ...labels, kind: fits[0] } : labels;
}

export function createAct(deps) {
    const { dependency, guard, finish } = deps;
    function act(ctx, payload, line = null, call = {}) {
        if (ctx.caller !== null) refuse('REFUSED', '', 'A data action cannot be called by another module.');
        const prefix = stateOf(ctx), module = deps.resolveModule(prefix, line?.name ?? payload.module);
        const definition = activeDefinition(prefix, module);
        call.label = definition?.name ?? module;
        if (!definition) refuse('DM_SCHEMA', '', 'Unsupported or damaged pin.');
        dependency(definition, prefix);
        let given = line ? withKind(definition, line) : { ...payload.labels, kind: payload.kind, ...(payload.who !== undefined ? { who: payload.who } : {}) };
        if (isHolding(definition) && ['post', 'unpost'].includes(given.kind)) given = postLabels(given);
        const labels = given;
        const kind = dmOwn(definition.kinds, labels.kind) && definition.kinds[labels.kind];
        if (!kind) refuse('DM_LABEL', 'kind', `kind must be ${orList(Object.keys(definition.kinds))}`);
        if (line ? line.op !== kind.op : ctx.cause !== 'ui' || !kind.ui) refuse('REFUSED', '', line ? `${labels.kind} is written with ${kind.op}, not ${line.op}` : `${labels.kind} is a story line; a screen may only use kinds that allow it`);
        if (line && dmKindWritesHidden(definition, kind)) refuse('REFUSED', '', B.hiddenLine);
        const args = parseLabels(definition, kind, labels, { text: Boolean(line) });
        const subject = definition.scope === 'chat' ? 'chat' : resolveActor(prefix, labels.who, subjectsOf(prefix, module));
        const active = prefix.domains.dataModules.active[module], draft = draftOf(ctx);
        const instance = atPath(draft, instancePath(module, subject)), inputs = inputsOf(prefix, definition);
        // (a line that works a List of entries is told apart by everything it says: two quests in one reply are two lines, the same line twice is one)
        const entryLine = kind.effects?.some(effect => ['entryAdd', 'entrySet', 'entryDrop'].includes(effect?.op));
        const claim = `dm:${pairKey(ctx.source)}:${module}:${labels.kind}:${subject}:${hashJson(entryLine ? args : kind.oncePerReply.map(key => args[key]))}`;
        if (!ctx.claim(claim)) refuse('CLAIMED', '', `${labels.kind} was already applied for this in this reply`);
        const listKey = `${module}:${subject}`, listsKept = draft.perReply[pairKey(ctx.source)]?.lists ?? {};
        const evaluation = createEvaluation(definition, instance, { inputs, source: ctx.source, cursor: ctx.cursor(), subject, lists: copy(listsKept[listKey] ?? {}) });
        const fieldsBefore = copy(instance.fields);
        evaluation.timers();
        // (whom a post line named: its replay asks again whether they have died and what they hold)
        let posted = null;
        if (!evaluation.condition(['kind', labels.kind], kind.when, { arg: args })) refuse('DM_CONDITION', '', refusalText(kind, evaluation, instance.fields, args));
        // A post of the holding: who may take it is asked of the story here, once, and the line records the name the story keeps them under.
        if (isHolding(definition) && labels.kind === 'post') {
            const answer = postProblem(ctx, withPeople(ctx, prefix), fieldsBefore, args, deps.isReader);
            if (answer.why) refuse('DM_CONDITION', '', answer.why);
            args.person = answer.who;
            posted = [answer.who];
        }
        evaluation.effects(kind.effects, { arg: args });
        evaluation.rules();
        const result = evaluation.finish();
        const changes = namedChanges(definition, fieldsBefore, instance.fields);
        const recorded = guard(ctx, prefix, { kind: 'dm.act', module, hash: active.hash, generation: active.generation, subject,
            reads: [...result.reads.map(read => read.path), ...(posted ? [['fields', 'seat']] : [])], imports: prefixImports(definition),
            actor: subject !== 'chat', posted, decision: { args, inputs, decisions: result.decisions.map(({ source: _source, cursor: _cursor, ...rest }) => rest), conds: result.conds } });
        // The concrete outcome kept beside the inputs (and past the receipts' display data): which line, for whom, what was frozen, what was limited.
        const outcome = { kind: labels.kind, subject, decisions: result.decisions.map(({ source: _source, cursor: _cursor, ...rest }) => rest), notes: [...result.notes], ...(result.fired.length ? { rules: result.fired } : {}) };
        const answer = finish(ctx, prefix, draft, recorded, { visits: result.visits, notes: result.notes, result: outcome, listsFrom: Object.keys(result.lists).length ? { ...listsKept, [listKey]: result.lists } : null, summary: `${definition.name}: ${kind.title ?? labels.kind}${changes.length ? ` (${changes.join(', ')})` : ''}.` });
        if (ctx.cause === 'ui') answer.data.edit = true;
        return answer;
    }
    return { withKind, act };
}
