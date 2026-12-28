// Builds the assist part: its classifier and extractor wired to the host's hooks, settings and status query, and the default part.

import { DEFAULTS, SCHEMA, SETTING, TIMEOUT_MS, SAFETY_TIMEOUT_MS, createRunLog, normalizeType } from '../common.js';
import { PRECHECK, createClassifier, precheck } from '../classifier.js';
import { createExtractor } from '../extractor.js';
import { createRepairer } from '../repair.js';
import { createTracker } from '../tracker.js';
import { renderAssistSection } from '../section.js';
import { stCallModel, stChat, stChatId } from '../st-adapter.js';
import { STATUS_QUERY, HOST_MODULE_ID, sdkHasKind } from './host.js';
import { sdk } from './shared-sdk.js';

/**
 * The assist part. `deps` (all optional):
 *   callModel(prompt, { maxTokens, profile }) → text   (default: st-adapter's stCallModel)
 *   settings(view?) → this module's settings            (default: view.settings(moduleId), else the sdk's)
 *   chat() → SillyTavern's chat array, chatId() → its id (default: st-adapter)
 *   hasKind(kind) → boolean                             (default: the sdk's module list)
 *   grammar() → the kinds' one-line grammars            (default: none; the host passes the registry's)
 *   capture(text, { index, swipe })                     (default: none; the host passes it per reply)
 *   tracked: { grammar(), meters() } — what the tracking model is taught (its kinds' lines, how feelings are written); none: no tracking
 *   persona() → the player character's name, for {{user}} in the repair's grammar lines (default: none)
 *   state() → the story's state lines before a reply (Place, Present, Wallet, Carried …), for the repair (default: none)
 *   where() → { here, places, time }                    (default: none; the scene's place, the map's places, the story's date and time: where.js)
 *   skip: { peek() } — whether the next reply goes out with no dice (the lean RPG's start notes; default: never)
 *   moduleId = 'story-block', timeoutMs = 20000, safetyTimeoutMs = 45000 (the safety net's, run after the reply), timer, warn(text)
 */
export function createAssistPart({
    callModel = stCallModel,
    settings = null,
    chat = stChat,
    chatId = stChatId,
    hasKind = sdkHasKind,
    grammar = () => [],
    capture = null,
    where = null,
    state = () => [],
    persona = () => '',
    tracked = null,
    skip = undefined,
    moduleId = HOST_MODULE_ID,
    timeoutMs = TIMEOUT_MS,
    safetyTimeoutMs = SAFETY_TIMEOUT_MS,
    timer,
    warn = text => console.warn(`[Story Suite] assist: ${text}`),
} = {}) {
    const read = view => {
        let values = null;
        try {
            if (typeof settings === 'function') values = settings(view);
            else if (typeof view?.settings === 'function') values = view.settings(moduleId);
            else values = sdk()?.settings?.(moduleId);
        } catch {
            values = null;
        }
        return { ...DEFAULTS, ...(values && typeof values === 'object' ? values : {}) };
    };
    const log = createRunLog();
    const shared = { callModel, log, warn, timeoutMs, timer, chatId };
    const classifier = createClassifier({ ...shared, settings: read, chat, hasKind, ...(skip ? { skip } : {}) });
    const extractor = createExtractor({ ...shared, timeoutMs: safetyTimeoutMs, settings: () => read(null), grammar, capture, where });
    const repairer = createRepairer({ ...shared, settings: () => read(null), grammar, capture, where, state, persona });

    const tracker = tracked ? createTracker({ callModel, log, warn, timer, chat, chatId, persona, ...tracked }) : null;

    /** assist.status: { classifier: { on, last }, extractor: { on, last }, repair: { on, last }, runs }. */
    function status() {
        const values = read(null);
        return {
            classifier: { on: values[SETTING.classifier] === true, last: log.last('classifier') },
            extractor: { on: values[SETTING.extractor] === true, last: log.last('extractor') },
            repair: { on: values[SETTING.repair] === true, last: log.last('repair') },
            runs: log.list(),
        };
    }

    return {
        domains: {},
        commands: { [PRECHECK]: precheck },
        queries: { [STATUS_QUERY]: () => status() },
        kinds: {},
        hooks: {
            // (it declares its own limit, the model call's plus a margin: with the core's 2.5 s the pre-roll was cut off before any quick model answered)
            beforeGenerate: Object.assign((view, info) => classifier.beforeGenerate(view, info), { timeoutMs: timeoutMs + 500 }),
            // A reply that came with no block is repaired (when that switch is on); the after-reply extractor reads the others, and a reply the repair ran on.
            afterReply: async reply => {
                const fixed = await repairer.afterReply(reply);
                const read = fixed.attempted || normalizeType(reply?.type) === 'reread' ? fixed : await extractor.afterReply(reply);
                // The separate tracking model last, on the reply as the two others left it.
                await tracker?.afterReply(reply);
                return read;
            },
        },
        settings: {
            section: 'Assist',
            defaults: { ...DEFAULTS },
            schema: { ...SCHEMA },
            render: (el, api) => renderAssistSection(el, () => {
                if (typeof api?.query === 'function') {
                    try { return api.query(STATUS_QUERY); } catch { /* the part's own status below */ }
                }
                return status();
            }),
        },
        tabs: [],
    };
}

export const part = createAssistPart();
