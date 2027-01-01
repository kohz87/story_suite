// Story Block's core part: the scene and inventory domains, capture handlers, prompt tail, settings and
// code tabs in the MODULES.md A part shape. Pure apart from the tab renderers.

import {
    FEATURE, createInventoryCommands, createInventoryQueries, captureCoin, captureItem, encumbranceTail,
    featureOn, initialInventory, inventoryTail, storyDaysPassed, validateInventory,
} from '../../../inventory/index.js';
import { capturePlace, capturePresent, captureWeather, captureYou, initialScene, sceneCommands, sceneQueries, sceneTail, validateScene } from '../../index.js';
import { MOUNTS_FEATURE, captureMount, createMountsQueries, mountsCommands, mountsTail } from '../../mounts.js';
import { captureExpecting, expectingTail } from '../../expecting.js';
import { trackerOn } from '../../../../core/tracker/switch.js';
import { partyNames } from '../../../inventory/gear/carry-parts/party-names.js';
import { moneyLine, resolveCurrency } from '../../../inventory/money.js';
import { renderInventoryTab } from './inventory-tab.js';
import { renderSceneTab } from './scene-tab.js';
import { CORE_FEATURE } from '../../../../core/features.js';
import { INVENTORY_PROMPT_BLOCKS } from '../../../inventory/prompt-blocks.js';
import { CORE_BUDGET, CORE_SETTINGS } from './constants.js';
import { blockText } from '../../../../core/prompt-blocks/block-text.js';
import { CORE_PROMPT_BLOCKS } from './prompt-blocks.js';
import { CORE_KINDS, youGrammar } from './kinds.js';
import { unbornAmong } from '../../unborn.js';
import { startPlaceCommands, startPlaceHook } from '../../start-place.js';
import { startYouCommands } from '../../start-you.js';
import { startPurseCommands } from '../../../inventory/start-purse.js';
import { createStartItems } from '../../../inventory/start-items.js';
import { leadOf } from '../../you-parts/lead.js';
import { wornWords } from '../../worn-words.js';

// The Rank's label for the tail: asked through the view's query (null while no pack gives one).
function youRankLabel(view) {
    try { return view.query('packs.youRank')?.label ?? ''; } catch { return ''; }
}

// {{user}}'s age on the story clock, or null (no stated age, no date, or the feature off).
function youAge(view) {
    try { return view.query('scene.age')?.age ?? null; } catch { return null; }
}

// Whether this reply answers the reader's first message of the chat (the greeting is the narrator's): the one reply that asks for the look.
// Read from the chat itself, so a swipe, a regenerate or a rebuilt state gives the same answer.
const firstReader = view => (Number.isInteger(view?.chat?.readers) ? view.chat.readers <= 1 : true);

/**
 * The core part in MODULES.md A's shape ({ domains, commands, queries, kinds, context, settings,
 * tabs }), for a host that merges parts. `hooks(name) → fn[]` in module-id order (the registry's
 * `hooks`); `settings()` → this module's settings. Without them no hooks run and the currency is gold.
 */
export function createCorePart({ hooks = () => [], settings = () => ({}), hookEntries = null, problem = null, economy = () => null, youRank = () => null, query = null, persona = () => '', readers = () => null, greetingOnly = () => null, chatEmpty = () => false } = {}) {
    const hookList = name => {
        const fns = hooks(name);
        return Array.isArray(fns) ? fns.filter(fn => typeof fn === 'function') : [];
    };
    // `hookEntries(name)` → [{ moduleId, fn }] (the registry's) names the module a failing hook comes
    // from; `problem(entry)` adds to the Problems list (turn.js report).
    const entries = name => {
        const list = typeof hookEntries === 'function' ? hookEntries(name) : null;
        return Array.isArray(list) ? list.filter(entry => typeof entry?.fn === 'function') : hookList(name).map(fn => ({ moduleId: null, fn }));
    };
    const env = {
        hooks: hookList,
        hookEntries: entries,
        settings: () => settings() ?? {},
        // How many messages the reader has sent on the line of history (null: not known): the starting kit is open while it is 0.
        readers: () => { try { const n = readers(); return Number.isInteger(n) ? n : null; } catch { return null; } },
        // Whether the line of history is still only the opening greeting (null: not known): with `readers` 0, the starting kit is open only then.
        greetingOnly: () => { try { const v = greetingOnly(); return typeof v === 'boolean' ? v : null; } catch { return null; } },
        // Whether the chat has no message at all (no greeting): the kit reads closed and "+ Add item" says why.
        chatEmpty: () => { try { return chatEmpty() === true; } catch { return false; } },
        // The reader's persona name: what the gear screens call the party's own wearer when no party module names one.
        persona: () => { try { return String(persona() ?? ''); } catch { return ''; } },
        // The enabled pack's money scale ({ scale } or null) for inventory.economy.
        economy,
        // The Rank an enabled pack gives {{user}}'s look, `{ label }`, or null (no Rank in this story).
        youRank: () => { try { return youRank() ?? null; } catch { return null; } },
        problem: entry => { try { problem?.(entry); } catch { /* the Problems list is not essential */ } },
    };
    // The chat's currency comes from the reader's settings or the pack.
    const currency = () => resolveCurrency(env.settings());
    const text = id => blockText(CORE_PROMPT_BLOCKS, id);
    const kind = (grammar, apply) => ({ grammar, apply });
    // A reader's edit may hold line breaks; a grammar with one is dropped from the prompt (grammarOf), so the item teaching is joined on one line.
    const oneLine = wording => wording.trim().replace(/\s*\n\s*/g, ' ');
    return {
        domains: {
            // `weather`, `you` and `mounts` are scratch: a later reply's `~ weather` (or the part of `~ you` it writes) replays after the first one's reply is deleted;
            // a mount row added after the reply that first wrote the field was deleted still finds its place (mounts.js).
            scene: { initial: initialScene, validate: slice => validateScene(slice), scratch: ['weather', 'you', 'mounts', 'expecting'] },
            // Coin and stack sizes are counts: a replay after a deleted reply adds each change to them.
            inventory: { initial: initialInventory, validate: slice => validateInventory(slice), counters: ['wallets/*/coin', 'stacks/*/qty'], scratch: ['perReply', 'storyClicks', 'condLog'] },
        },
        commands: { ...createInventoryCommands(env), ...sceneCommands, ...startPlaceCommands, ...startYouCommands, ...startPurseCommands, ...createStartItems(env), ...mountsCommands },
        // The greeting's start line names the place the story starts at, how the reader's character starts, their purse and what they carry (start-place.js).
        hooks: { chatStart: startPlaceHook },
        // `mounts.pace` counts the one reader as the rider.
        queries: { ...createInventoryQueries(env), ...sceneQueries, ...createMountsQueries({ riders: () => 1 }) },
        kinds: {
            item: kind(hint => text('scene.item.line') + text('scene.item.gear') + text('scene.item.supply') + ` ${oneLine(blockText(INVENTORY_PROMPT_BLOCKS, 'inventory.teach.desc'))} ${oneLine(blockText(INVENTORY_PROMPT_BLOCKS, 'inventory.teach.weight'))} ${oneLine(blockText(INVENTORY_PROMPT_BLOCKS, 'inventory.teach.containers'))} ${oneLine(blockText(INVENTORY_PROMPT_BLOCKS, featureOn(hint?.view, MOUNTS_FEATURE) ? 'inventory.teach.mounts' : 'inventory.teach.mount-items'))} ${oneLine(blockText(INVENTORY_PROMPT_BLOCKS, 'inventory.teach.received'))} ${oneLine(blockText(INVENTORY_PROMPT_BLOCKS, 'inventory.teach.camp'))} ${oneLine(blockText(INVENTORY_PROMPT_BLOCKS, 'inventory.teach.tidy'))}`, (ctx, line) => captureItem(ctx, line, env)),
            coin: kind(CORE_KINDS.coin.grammar, (ctx, line) => captureCoin(ctx, line, env)),
            place: kind(CORE_KINDS.place.grammar, (ctx, line) => capturePlace(ctx, line)),
            present: kind(CORE_KINDS.present.grammar, (ctx, line) => capturePresent(ctx, line)),
            weather: { ...kind(CORE_KINDS.weather.grammar, (ctx, line) => captureWeather(ctx, line)), feature: CORE_FEATURE.weather },
            you: { ...kind(hint => youGrammar(env.youRank()?.label ?? '', hint?.view?.rule?.('youBody') ?? true), (ctx, line) => captureYou(ctx, line)), feature: CORE_FEATURE.you },
            mount: { ...kind(CORE_KINDS.mount.grammar, (ctx, line) => captureMount(ctx, line)), feature: MOUNTS_FEATURE },
            pregnancy: kind(CORE_KINDS.pregnancy.grammar, (ctx, line) => captureExpecting(ctx, line)),
        },
        context: {
            // The money line (money.js moneyLine) always names the chat's currency (and its coins): it changes with the currency setting only.
            static: hint => [text('scene.core.statics'), moneyLine(currency(), hint?.view?.rule?.('oneCoin') ?? true)].join('\n'),
            // Half the budget for the lines that always go, half for the optional overflow.
            tail(view, room) {
                // (the extra tokens the note size allows, which the section asks for in full: the bag may use them for what it tells)
                const more = Number.isInteger(room?.extra) ? Math.max(0, room.extra) : 0;
                const chars = (CORE_BUDGET + more) * 4;
                const mounts = featureOn(view, MOUNTS_FEATURE) ? mountsTail(view?.state, partyNames((name, args) => view.query(name, args)), (name, args) => view.query(name, args)) : null;
                const hidden = unbornAmong((name, args) => view.query(name, args), view?.state?.domains?.scene?.present ?? []);
                const scene = [...sceneTail(view?.state, { hidden, weather: featureOn(view, CORE_FEATURE.weather), you: featureOn(view, CORE_FEATURE.you), rankLabel: featureOn(view, CORE_FEATURE.you) ? youRankLabel(view) : '', askLook: firstReader(view), age: featureOn(view, CORE_FEATURE.you) ? youAge(view) : null, lead: leadOf(view) }), ...(mounts ? [mounts] : []), ...[expectingTail(view?.state, (name, args) => view.query(name, args), { ends: !trackerOn() })].filter(Boolean)];
                // The encumbered condition, when the carry module reports it (one short line).
                // Asked through the query, which a host with Features answers with null while it is off.
                let found = null;
                try { found = featureOn(view, FEATURE.encumbrance) ? view.query('inventory.encumbrance') : null; } catch { found = null; }
                const heavy = encumbranceTail(found);
                // The lasting body and note are not taken from the items' guaranteed share: they stay for the whole chat (the optional lines give way to them first).
                const you = featureOn(view, CORE_FEATURE.you) ? view?.state?.domains?.scene?.you : null;
                const lasting = ['body', 'always'].reduce((sum, part) => sum + (you?.[part] ? `${part} ${you[part]}; `.length : 0), 0);
                const used = [...scene, ...heavy].reduce((sum, line) => sum + line.length + 1, 0) - lasting;
                // (H22: each person's load and limit, for the Carried and companion lines and who is overloaded)
                let loads = null;
                try { loads = view.query('inventory.loads'); } catch { loads = null; }
                const days = storyDaysPassed(view);
                const inventory = inventoryTail(view?.state, { currency: currency(), chars: chars / 2 - used, optionalChars: chars / 2, first: firstReader(view), lookTellsWorn: featureOn(view, CORE_FEATURE.you) && Boolean(wornWords(view?.state)), days, before: days > 0 ? view.beforeLatestReply?.() ?? null : null, loads: Array.isArray(loads) ? loads : null, query: (name, args) => view.query(name, args) });
                return { lines: [...scene, ...inventory.lines, ...heavy], optional: inventory.optional, optionalBefore: inventory.optionalBefore, ...(more > 0 ? { extra: more } : {}) };
            },
            budget: CORE_BUDGET,
        },
        settings: CORE_SETTINGS,
        tabs: [
            { id: 'inventory', title: 'Inventory', icon: 'fa-box-open', render: (el, view, api) => renderInventoryTab(el, view, api, { currency: currency() }) },
            { id: 'scene', title: 'Scene', icon: 'fa-map-location-dot', render: (el, view, api) => renderSceneTab(el, view, api) },
        ],
    };
}
