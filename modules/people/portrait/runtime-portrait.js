/* NPC State portrait generator (role: portrait-generator-and-settings). The generator dialog and the native image request behind it, the
   generated picture's file, and the description the quick model writes for the Dark Fantasy Mix style; the settings draft is
   runtime-portrait-draft.js, handed on from here. Built by runtime-entry.js once per module instance with the shared runtime state and the controller
   functions it calls, so each instance keeps its own generated-picture memory. Bodies are moved from runtime-entry.js without change. */

import { getContext } from '../../../../../../extensions.js';
import { normalizePortraitSeed, buildNpcPortraitPrompts } from '../core/core.js';
import { escapeHtml } from '../util/html.js';
import { PORTRAIT_THEME_PRESETS, getSettings } from '../settings/runtime-settings.js';
import { createPortraitDraftPart } from './runtime-portrait-draft.js';
import { createDescriber } from './mix/describe-job.js';
import { createWrittenBox } from './mix/written-box.js';

export function createPortraitPart(rt, deps) {
    const { currentNpcById, eventTargetClosest, flushStateFile, getChatKey, requireReadyChatMutation, setNpcPortrait } = deps;
    const { stateVersions } = rt;

    const draftPart = createPortraitDraftPart(rt);
    const { portraitSettingsSnapshot } = draftPart;

    let activePortraitGenerationUrl = '';
    let writtenBox = null;

    function handlePortraitGeneratorEscape(event) {
        if (event?.key !== 'Escape' || event.defaultPrevented
            || document.getElementById?.('people_tools_overlay')) return false;
        if (!rt.activePortraitGeneratorOverlay) return false;
        event.preventDefault?.();
        event.stopPropagation?.();
        closePortraitGenerator();
        return true;
    }

    function portraitPromptOptions() {
        const settings = portraitSettingsSnapshot(getSettings());
        return {
            theme: settings.portraitThemePreset,
            stylePositive: settings.portraitStylePositive,
            styleNegative: settings.portraitStyleNegative,
            composition: settings.portraitComposition,
            format: settings.portraitPromptFormat,
            useMood: settings.portraitUseMood,
            useLocation: settings.portraitUseLocation,
        };
    }

    function npcImagePromptPair(npc) {
        return buildNpcPortraitPrompts(npc || {}, portraitPromptOptions());
    }

    // The quick model's description of a person for a style that has one (null for every other style, and when their own prompt replaces the automatic one).
    const describeJob = createDescriber(request => rt.peopleAdapter?.askQuick?.(request) ?? null);
    const portraitDescription = npc => (npc ? describeJob(npcImagePromptPair(npc).description) : null);

    function slashQuoted(value) {
        const text = String(value || '').replace(/\s+/g, ' ').trim();
        return `"${text.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
    }

    async function executeNativePortraitGeneration(positive, negative, seed = null) {
        const prompt = String(positive || '').trim();
        if (!prompt) throw new Error('Positive portrait prompt is empty.');
        const ctx = getContext();
        const execute = ctx.executeSlashCommandsWithOptions;
        if (typeof execute !== 'function') {
            throw new Error('This SillyTavern build does not expose executeSlashCommandsWithOptions().');
        }
        const settings = getSettings();
        const command = [
            '/imagine',
            'quiet=true',
            // Delta already supplies the complete portrait prompt. Prevent SillyTavern's
            // optional free-mode LLM extension/refine layers from rewriting grounded traits
            // (for example hair color) before the configured image backend receives them.
            'extend=false',
            'edit=false',
            `gallery=${settings.portraitSaveToGallery ? 'true' : 'false'}`,
            normalizePortraitSeed(seed) !== null ? `seed=${normalizePortraitSeed(seed)}` : '',
            negative ? `negative=${slashQuoted(negative)}` : '',
            slashQuoted(prompt),
        ].filter(Boolean).join(' ');
        let result;
        try {
            result = await execute(command, {
                handleParserErrors: false,
                handleExecutionErrors: false,
                source: 'people_portrait',
            });
        } catch (error) {
            const message = String(error?.message || error || 'Unknown image generation error');
            if (/unknown command|imagine|image generation|not configured|not available/i.test(message)) {
                throw new Error(`SillyTavern Image Generation is unavailable or not configured. ${message}`);
            }
            throw error;
        }
        const url = String(result?.pipe ?? '').trim();
        if (!url) throw new Error('SillyTavern Image Generation returned no image URL. Check Image Generation settings and try /imagine manually once.');
        return url;
    }

    function portraitGeneratorHtml(npc, prompts) {
        const theme = portraitThemeLabel(getSettings());
        return `
      <div class="ppl-portrait-generator-dialog" role="dialog" aria-modal="true" aria-labelledby="people_portrait_generator_title">
        <header class="ppl-portrait-generator-header">
          <div><span class="ppl-kicker">PORTRAIT GENERATOR</span><h2 id="people_portrait_generator_title">${escapeHtml(npc.name)}</h2><small>${escapeHtml(theme)} · SillyTavern Image Generation</small></div>
          <button type="button" class="ppl-portrait-generator-close" aria-label="Close portrait generator"><i class="fa-solid fa-xmark"></i></button>
        </header>
        <div class="ppl-portrait-generator-body">
          <section class="ppl-portrait-generator-preview" aria-live="polite">
            <div class="ppl-portrait-generator-placeholder"><i class="fa-solid fa-image"></i><b>Generated portrait preview</b><small>The result stays out of chat. Nothing replaces the current portrait until you choose Use as Portrait.</small></div>
            <img class="ppl-portrait-generator-image" alt="Generated portrait preview" hidden>
            <div class="ppl-portrait-generator-status" hidden></div>
          </section>
          <section class="ppl-portrait-generator-prompts">
            <label><b>Positive prompt</b><small>Built from the current dossier + selected portrait theme/preset. Edit freely for this generation.</small><textarea id="people_portrait_positive" class="text_pole" rows="9">${escapeHtml(prompts.positive)}</textarea></label>
            <small class="ppl-portrait-written" role="status" hidden></small>
            <label><b>Negative prompt</b><small>Optional: only some image models use it. Selected preset exclusions + this NPC's optional negative override.</small><textarea id="people_portrait_negative" class="text_pole" rows="7">${escapeHtml(prompts.negative)}</textarea></label>
          </section>
        </div>
        <footer class="ppl-portrait-generator-actions">
          <button type="button" class="menu_button ppl-portrait-reset"><i class="fa-solid fa-rotate-left"></i> Reset from dossier</button>
          <button type="button" class="menu_button ppl-portrait-run"><i class="fa-solid fa-wand-magic-sparkles"></i> Generate</button>
          <button type="button" class="menu_button ppl-portrait-use" disabled><i class="fa-solid fa-check"></i> Use as Portrait</button>
        </footer>
      </div>`;
    }

    function closePortraitGenerator() {
        const overlay = rt.activePortraitGeneratorOverlay;
        writtenBox?.stop();
        writtenBox = null;
        rt.activePortraitGeneratorOverlay = null;
        rt.activePortraitGeneratorChatKey = '';
        rt.activePortraitGeneratorNpcId = '';
        activePortraitGenerationUrl = '';
        rt.portraitGenerationBusy = false;
        overlay?.remove?.();
        document.body?.classList?.remove?.('ppl-portrait-generator-open');
        document.documentElement?.classList?.remove?.('ppl-portrait-generator-open');
    }

    function openPortraitGenerator(npcId) {
        const originChatKey = getChatKey();
        if (!requireReadyChatMutation('generate a portrait', originChatKey)) return false;
        const id = String(npcId || '').trim();
        const npc = currentNpcById(id);
        if (!npc) return false;
        if (getSettings().portraitGenerationEnabled === false) {
            globalThis.toastr?.info?.('NPC State: Generate Portrait is disabled in settings.');
            return false;
        }
        const prompts = npcImagePromptPair(npc);
        if (!prompts.positive) {
            globalThis.toastr?.warning?.(`NPC State: ${npc.name} needs an Appearance description or a per-NPC positive prompt before image generation.`);
            return false;
        }
        closePortraitGenerator();
        const overlay = document.createElement('div');
        overlay.id = 'people_portrait_generator_overlay';
        overlay.className = 'ppl-portrait-generator-overlay';
        // Keep the generator above the already-open full-screen dossier on tablet/mobile.
        overlay.style.zIndex = '2147483600';
        overlay.dataset.npcId = id;
        overlay.innerHTML = portraitGeneratorHtml(npc, prompts);
        overlay.addEventListener?.('click', event => {
            const closeButton = eventTargetClosest(event, '.ppl-portrait-generator-close');
            if (event.target === overlay || closeButton) {
                event.preventDefault?.();
                event.stopPropagation?.();
                closePortraitGenerator();
            }
        });
        document.body?.appendChild?.(overlay);
        document.body?.classList?.add?.('ppl-portrait-generator-open');
        document.documentElement?.classList?.add?.('ppl-portrait-generator-open');
        rt.activePortraitGeneratorOverlay = overlay;
        rt.activePortraitGeneratorChatKey = originChatKey;
        rt.activePortraitGeneratorNpcId = id;
        activePortraitGenerationUrl = '';
        writtenBox = createWrittenBox({
            box: overlay.querySelector?.('#people_portrait_positive'),
            line: overlay.querySelector?.('.ppl-portrait-written'),
            job: () => portraitDescription(currentNpcById(id)),
            current: () => rt.activePortraitGeneratorOverlay === overlay && getChatKey() === originChatKey,
        });
        void writtenBox.start();
        globalThis.requestAnimationFrame?.(() => overlay.querySelector?.('#people_portrait_positive')?.focus?.());
        return true;
    }

    function setPortraitGeneratorBusy(busy, text = '') {
        rt.portraitGenerationBusy = Boolean(busy);
        const overlay = rt.activePortraitGeneratorOverlay;
        if (!overlay) return;
        const run = overlay.querySelector?.('.ppl-portrait-run');
        const reset = overlay.querySelector?.('.ppl-portrait-reset');
        const use = overlay.querySelector?.('.ppl-portrait-use');
        const close = overlay.querySelector?.('.ppl-portrait-generator-close');
        const status = overlay.querySelector?.('.ppl-portrait-generator-status');
        if (run) { run.disabled = rt.portraitGenerationBusy; run.innerHTML = rt.portraitGenerationBusy ? '<i class="fa-solid fa-spinner fa-spin"></i> Generating...' : '<i class="fa-solid fa-wand-magic-sparkles"></i> Generate again'; }
        if (reset) reset.disabled = rt.portraitGenerationBusy;
        // Closing invalidates this dialog; late generation/decoding cannot apply a result.
        if (close) close.disabled = false;
        if (use) use.disabled = rt.portraitGenerationBusy || !activePortraitGenerationUrl;
        if (status) {
            status.hidden = !text;
            status.textContent = text;
        }
    }

    function resetPortraitGeneratorFromDossier() {
        if (!rt.activePortraitGeneratorOverlay || !rt.activePortraitGeneratorNpcId || rt.portraitGenerationBusy) return false;
        if (getChatKey() !== rt.activePortraitGeneratorChatKey || !requireReadyChatMutation('reset portrait prompts', rt.activePortraitGeneratorChatKey)) return false;
        const npc = currentNpcById(rt.activePortraitGeneratorNpcId);
        if (!npc) return false;
        const prompts = npcImagePromptPair(npc);
        const positive = rt.activePortraitGeneratorOverlay.querySelector?.('#people_portrait_positive');
        const negative = rt.activePortraitGeneratorOverlay.querySelector?.('#people_portrait_negative');
        if (positive) positive.value = prompts.positive;
        if (negative) negative.value = prompts.negative;
        void writtenBox?.start();
        return true;
    }

    async function generatePortraitFromDialog() {
        const overlay = rt.activePortraitGeneratorOverlay;
        const originChatKey = rt.activePortraitGeneratorChatKey;
        if (!originChatKey || getChatKey() !== originChatKey || !requireReadyChatMutation('generate a portrait', originChatKey)) return false;
        const npc = currentNpcById(rt.activePortraitGeneratorNpcId);
        if (!overlay || !npc || rt.portraitGenerationBusy) return false;
        const positive = String(overlay.querySelector?.('#people_portrait_positive')?.value || '').trim();
        const negative = String(overlay.querySelector?.('#people_portrait_negative')?.value || '').trim();
        if (!positive) {
            globalThis.toastr?.warning?.('NPC State: positive portrait prompt is empty.');
            return false;
        }
        const revision = Number(stateVersions.get(originChatKey) || 0);
        activePortraitGenerationUrl = '';
        setPortraitGeneratorBusy(true, 'Generating through SillyTavern Image Generation…');
        try {
            const url = await executeNativePortraitGeneration(positive, negative, npc.portraitSeed);
            if (rt.activePortraitGeneratorOverlay !== overlay || rt.activePortraitGeneratorNpcId !== npc.id || rt.activePortraitGeneratorChatKey !== originChatKey || getChatKey() !== originChatKey || !currentNpcById(npc.id)) return false;
            if (Number(stateVersions.get(originChatKey) || 0) !== revision) {
                setPortraitGeneratorBusy(false, 'The dossier changed during generation; the stale preview was discarded.');
                return false;
            }
            activePortraitGenerationUrl = url;
            const image = rt.activePortraitGeneratorOverlay.querySelector?.('.ppl-portrait-generator-image');
            const placeholder = rt.activePortraitGeneratorOverlay.querySelector?.('.ppl-portrait-generator-placeholder');
            if (image) {
                image.src = url;
                image.hidden = false;
            }
            if (placeholder) placeholder.hidden = true;
            setPortraitGeneratorBusy(false, 'Generation complete. Review the result before applying it.');
            return true;
        } catch (error) {
            if (rt.activePortraitGeneratorOverlay !== overlay || getChatKey() !== originChatKey) return false;
            console.error('[NPC State] portrait generation failed', error);
            setPortraitGeneratorBusy(false, 'Generation failed.');
            globalThis.toastr?.error?.(`NPC State portrait generation: ${error?.message || error}`);
            return false;
        }
    }

    async function portraitFileFromGeneratedUrl(url, npcName = 'npc') {
        const raw = String(url || '').trim();
        if (!raw) throw new Error('Generated image URL is empty.');
        const absolute = new URL(raw, globalThis.location?.href || 'http://localhost/').href;
        const response = await fetch(absolute, { credentials: 'same-origin' });
        if (!response.ok) throw new Error(`Could not load generated image (${response.status}).`);
        const blob = await response.blob();
        if (!blob.type?.startsWith('image/') || blob.size > 16 * 1024 * 1024) throw new Error('Generated URL must return an image no larger than 16 MB.');
        const extension = (blob.type.split('/')[1] || 'png').replace(/[^a-z0-9]/gi, '') || 'png';
        const filename = `${safeFilenamePart(npcName)}-generated.${extension}`;
        return new File([blob], filename, { type: blob.type });
    }

    async function useGeneratedPortrait() {
        const overlay = rt.activePortraitGeneratorOverlay;
        const npcId = rt.activePortraitGeneratorNpcId;
        const url = activePortraitGenerationUrl;
        const originChatKey = rt.activePortraitGeneratorChatKey;
        if (!overlay || !npcId || !url || rt.portraitGenerationBusy || getChatKey() !== originChatKey) return false;
        if (!requireReadyChatMutation('apply a generated portrait', originChatKey)) return false;
        const npc = currentNpcById(npcId);
        if (!npc) return false;
        const revision = Number(stateVersions.get(originChatKey) || 0);
        const current = () => rt.activePortraitGeneratorOverlay === overlay && getChatKey() === originChatKey
            && rt.activePortraitGeneratorNpcId === npcId && activePortraitGenerationUrl === url;
        setPortraitGeneratorBusy(true, 'Importing generated image into the NPC dossier...');
        let applied = false;
        try {
            const file = await portraitFileFromGeneratedUrl(url, npc.name);
            if (!current() || Number(stateVersions.get(originChatKey) || 0) !== revision) return false;
            applied = await setNpcPortrait(npcId, file, { chatKey: originChatKey, isCurrent: current, generatedFrom: url });
            if (!applied) return false;
            await flushStateFile(originChatKey);
            if (!current()) return false;
            closePortraitGenerator();
            globalThis.toastr?.success?.(`NPC State: generated portrait applied to ${npc.name} and saved.`);
            return true;
        } catch (error) {
            if (!current()) return false;
            setPortraitGeneratorBusy(false, applied ? 'Applied locally; durable save failed.' : 'Could not import the generated result.');
            globalThis.toastr?.[applied ? 'warning' : 'error']?.(`NPC State portrait import: ${error?.message || error}`);
            return false;
        } finally {
            if (current()) setPortraitGeneratorBusy(false);
        }
    }

    function safeFilenamePart(value) {
        return String(value || 'chat')
            .normalize('NFKC')
            .replace(/[^\p{L}\p{N}._-]+/gu, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 80) || 'chat';
    }

    function portraitThemeLabel(source = getSettings()) {
        const snapshot = portraitSettingsSnapshot(source);
        if (snapshot.portraitThemePreset === 'custom') {
            const preset = snapshot.portraitCustomPresets.find(item => item.id === snapshot.portraitCustomPresetId);
            return preset?.name ? `Custom · ${preset.name}` : 'Custom Library';
        }
        return PORTRAIT_THEME_PRESETS[snapshot.portraitThemePreset]?.label || 'Custom Library';
    }

    return { ...draftPart, handlePortraitGeneratorEscape, npcImagePromptPair, portraitDescription, executeNativePortraitGeneration, closePortraitGenerator, openPortraitGenerator, resetPortraitGeneratorFromDossier, generatePortraitFromDialog, useGeneratedPortrait };
}
