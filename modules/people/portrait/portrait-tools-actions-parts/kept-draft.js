/* The prompts in the portrait manager's two boxes: what they open with, the draft kept of them for this chat session, and the description the quick model
   writes for a style that has one. */
import { activeChatKey, api, currentSessionIs, draftKey, keepPromptDraft, promptDrafts } from '../../tools/tools-core.js';
import { createWrittenBox } from '../mix/written-box.js';
import { portraitGenerationAvailable } from '../portrait-tools-targets-parts/target-ui.js';

// A portrait target is the main portrait ('') or one named appearance form. Each target keeps its
// own prompt draft so a form starts from that form's accepted appearance.
function targetDraftKey(chatKey, npcId, form = '') {
    return draftKey(chatKey, form ? `${npcId}::form::${String(form).toLocaleLowerCase()}` : npcId);
}
const describeJob = (npcId, form) => api()?.portraitDescription?.(npcId, { form: form || '' }) ?? null;

/** → { positive, negative, written, kept }: the kept draft, else the prompts built from the dossier now (`kept` false). */
export function currentDraft(npc, form = '') {
    const saved = promptDrafts.get(targetDraftKey(activeChatKey(), npc.id, form));
    // (a description the model wrote is used again only while all it was made from is the same)
    if (saved && (!saved.written || saved.written === describeJob(npc.id, form)?.key)) return { positive: saved.positive || '', negative: saved.negative || '', written: saved.written || '', kept: true };
    const prompts = api()?.portraitPrompts?.(npc.id, { form }) || { positive: '', negative: '' };
    return { positive: String(prompts.positive || ''), negative: String(prompts.negative || ''), written: '', kept: false };
}

/** The boxes as they are now; kept as this session's draft, except a rule-built prompt nobody touched while the description is still to come. */
export function saveDraftFromOverlay(session, overlay) {
    const positive = String(overlay?.querySelector('#people_tools_positive')?.value || '');
    const negative = String(overlay?.querySelector('#people_tools_negative')?.value || '');
    const own = session.automatic;
    const untouched = Boolean(own) && own.positive === positive && own.negative === negative;
    if (!untouched) keepPromptDraft(targetDraftKey(session.chatKey, session.npcId, session.form), { positive, negative });
    else if (own.written) keepPromptDraft(targetDraftKey(session.chatKey, session.npcId, session.form), { positive, negative, written: own.written });
    return { positive: positive.trim(), negative: negative.trim() };
}

/** Puts `prompts` (built by rule) in the boxes' place: kept as the draft, or, for a style with a written description, shown until the model's text comes. → whether a text is being written. */
export function takeBuiltPrompts(session, prompts) {
    const key = targetDraftKey(session.chatKey, session.npcId, session.form);
    const positive = prompts.positive || '';
    const negative = prompts.negative || '';
    session.automatic = session.writtenBox && describeJob(session.npcId, session.form) ? { positive, negative, written: '' } : null;
    if (!session.automatic) {
        session.writtenBox?.stop();
        keepPromptDraft(key, { positive, negative });
        return false;
    }
    promptDrafts.delete(key);
    void session.writtenBox.start();
    return true;
}

/** Joins an opened portrait manager to the written description: asks for one unless the boxes opened with a kept draft (`draft`: currentDraft's answer) or Generate portraits is off. */
export function wireWrittenPrompt(session, overlay, draft) {
    session.writtenBox = createWrittenBox({
        box: overlay?.querySelector('#people_tools_positive'),
        line: overlay?.querySelector('[data-written-status]'),
        job: () => describeJob(session.npcId, session.form),
        current: () => currentSessionIs(session),
        onWritten: (positive, written) => {
            session.automatic = { positive, negative: session.automatic?.negative ?? '', written };
            saveDraftFromOverlay(session, overlay);
        },
    });
    session.onEnd = () => session.writtenBox.stop();
    if (draft.written) session.automatic = { positive: draft.positive, negative: draft.negative, written: draft.written };
    else if (!draft.kept && describeJob(session.npcId, session.form)) {
        if (portraitGenerationAvailable()) takeBuiltPrompts(session, draft);
        else session.automatic = { positive: draft.positive, negative: draft.negative, written: '' };
    }
}
