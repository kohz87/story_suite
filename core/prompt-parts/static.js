// Story Suite v2: the static text (header, kind grammar, module statics) built from the registry alone.

import { CORE_PROMPT_BLOCKS } from '../prompt-blocks/core-blocks.js';
import { blockText } from '../prompt-blocks/block-text.js';
import { attempt } from './shared-helpers.js';
import { TRACKED_MODULE, isTrackedLine } from '../tracker/kinds.js';
import { mapTold, shorter } from './map-kept.js';
import { itemsTracked, trackerOn } from '../tracker/switch.js';

const coreText = id => blockText(CORE_PROMPT_BLOCKS, id);
const header = () => [coreText('core.header.marker'), coreText('core.header.facts')].join('\n');
const changesHeader = () => ['intro', 'envelope', 'ops', 'only-block', 'kinds-head'].map(name => coreText(`core.changes.${name}`)).join('\n');

// What the narrator is told in place of the item and mount lines while the tracking model writes them (owner, 30 Dec; core/tracker/).
export const ITEMS_KEPT = 'Items and mounts are recorded for you after each reply: write no item or mount lines. In the story say plainly what is gained, used up or moved, how many, and where it is put. Coin lines are still yours.';

/**
 * The static text alone (header + kind grammar + module statics), built from the registry only.
 * `problems` collects what failed (a throwing static() is left out, logged there). `hint` (optional): { view, rolled, preview }, what the reply being
 * prepared tells the parts that write less on a quiet reply (the RPG's combat text, data-modules/part.js); without it every part is in full.
 */
export function staticParts(registry, problems = [], hint = undefined) {
    const contexts = registry.contexts(hint);
    // (a separate model keeps the people notes, thoughts and choices: the narrator is not taught them)
    const tracked = trackerOn();
    const all = contexts.flatMap(context => context.kinds.map(kind => kind.grammar)).filter(line => line && !(tracked && isTrackedLine(line)));
    const kinds = mapTold(registry) ? all.map(shorter) : all;
    if (kinds.length && itemsTracked()) kinds.push(ITEMS_KEPT);
    const head = kinds.length ? `${header()}\n${changesHeader()}\n${kinds.join('\n')}` : header();
    const parts = [{ module: 'story-suite', label: 'Story Suite: instructions', place: 'static', text: head }];
    for (const context of contexts) {
        if (typeof context.static !== 'function' || (tracked && context.moduleId === TRACKED_MODULE)) continue;
        const text = attempt(() => context.static(hint), '', problems, `${context.name}: instructions`);
        const clean = typeof text === 'string' ? text.trim() : '';
        if (clean) parts.push({ module: context.moduleId, label: `${context.name}: instructions`, place: 'static', text: clean });
    }
    return parts;
}

/**
 * The static text as it would be with other feature switches (`switches`: a Map or object, feature id → true | false; the
 * rest as they are), built by the registry's own `withFeatures` so nothing is switched, stored or told: what the Features
 * page counts for each preset. The same text `assemble` sends (names not filled in). null when the registry cannot say
 * (no `withFeatures`) or a part fails: the caller leaves the number out.
 */
export function staticTextWith(registry, switches) {
    if (typeof registry?.withFeatures !== 'function') return null;
    try {
        return registry.withFeatures(switches, () => staticParts(registry).map(part => part.text).join('\n\n'));
    } catch {
        return null;
    }
}
