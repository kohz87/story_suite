/* NPC State portrait settings draft (role: portrait-settings-draft). What portraits use now, and the draft the settings panel shows: read, validated, written to
   the panel and marked dirty. Built by runtime-portrait.js once per module instance with the shared runtime state. Bodies are moved from it without change. */

import { DEFAULT_PORTRAIT_STYLE_POSITIVE, DEFAULT_PORTRAIT_STYLE_NEGATIVE, DEFAULT_PORTRAIT_COMPOSITION, PORTRAIT_STYLE_PROMPT_LIMIT, PORTRAIT_COMPOSITION_PROMPT_LIMIT, normalizePortraitPromptFormat } from '../core/core.js';
import { escapeHtml } from '../util/html.js';
import { PORTRAIT_THEME_PRESETS, PORTRAIT_CUSTOM_PRESET_LIMIT, portraitCustomPreset, portraitCustomPresetLibrary, getSettings } from '../settings/runtime-settings.js';

export function createPortraitDraftPart(rt) {
    function portraitSettingsSnapshot(source = getSettings()) {
        const customPresets = portraitCustomPresetLibrary(source.portraitCustomPresets);
        const customPresetId = customPresets.some(item => item.id === source.portraitCustomPresetId)
            ? source.portraitCustomPresetId
            : customPresets[0].id;
        const customPreset = customPresets.find(item => item.id === customPresetId) || customPresets[0];
        const theme = PORTRAIT_THEME_PRESETS[source.portraitThemePreset] ? source.portraitThemePreset : 'custom';
        const builtIn = theme !== 'custom' ? PORTRAIT_THEME_PRESETS[theme] : null;
        return {
            portraitGenerationEnabled: source.portraitGenerationEnabled !== false,
            portraitThemePreset: theme,
            portraitCustomPresetId: customPresetId,
            portraitCustomPresets: structuredClone(customPresets),
            portraitStylePositive: theme === 'custom'
                ? customPreset.positive
                : String(builtIn?.positive ?? source.portraitStylePositive ?? DEFAULT_PORTRAIT_STYLE_POSITIVE).slice(0, PORTRAIT_STYLE_PROMPT_LIMIT),
            portraitStyleNegative: theme === 'custom'
                ? customPreset.negative
                : String(builtIn?.negative ?? source.portraitStyleNegative ?? DEFAULT_PORTRAIT_STYLE_NEGATIVE).slice(0, PORTRAIT_STYLE_PROMPT_LIMIT),
            portraitComposition: theme === 'custom'
                ? customPreset.composition
                : String(source.portraitComposition ?? DEFAULT_PORTRAIT_COMPOSITION).slice(0, PORTRAIT_COMPOSITION_PROMPT_LIMIT),
            portraitPromptFormat: theme === 'custom'
                ? customPreset.promptFormat
                : normalizePortraitPromptFormat(source.portraitPromptFormat),
            portraitUseMood: theme === 'custom' ? customPreset.useMood : source.portraitUseMood !== false,
            portraitUseLocation: theme === 'custom' ? customPreset.useLocation : source.portraitUseLocation === true,
            portraitSaveToGallery: source.portraitSaveToGallery === true,
        };
    }

    function normalizePortraitSettingsDraft(raw = {}) {
        const settings = getSettings();
        const current = portraitSettingsSnapshot(settings);
        const key = PORTRAIT_THEME_PRESETS[raw.portraitThemePreset]
            ? raw.portraitThemePreset
            : (raw.portraitThemePreset === 'custom' ? 'custom' : current.portraitThemePreset);
        const presets = portraitCustomPresetLibrary(raw.portraitCustomPresets ?? current.portraitCustomPresets);
        const requestedId = String((raw.portraitCustomPresetId ?? current.portraitCustomPresetId) || '').trim();
        const customPresetId = presets.some(item => item.id === requestedId) ? requestedId : presets[0].id;
        const preset = PORTRAIT_THEME_PRESETS[key];
        const next = {
            portraitGenerationEnabled: raw.portraitGenerationEnabled !== undefined ? Boolean(raw.portraitGenerationEnabled) : current.portraitGenerationEnabled,
            portraitThemePreset: key,
            portraitCustomPresetId: customPresetId,
            portraitCustomPresets: structuredClone(presets),
            portraitStylePositive: String(raw.portraitStylePositive ?? current.portraitStylePositive).slice(0, PORTRAIT_STYLE_PROMPT_LIMIT),
            portraitStyleNegative: String(raw.portraitStyleNegative ?? current.portraitStyleNegative).slice(0, PORTRAIT_STYLE_PROMPT_LIMIT),
            portraitComposition: String(raw.portraitComposition ?? current.portraitComposition).slice(0, PORTRAIT_COMPOSITION_PROMPT_LIMIT),
            portraitPromptFormat: normalizePortraitPromptFormat(raw.portraitPromptFormat ?? current.portraitPromptFormat),
            portraitUseMood: raw.portraitUseMood !== undefined ? Boolean(raw.portraitUseMood) : current.portraitUseMood,
            portraitUseLocation: raw.portraitUseLocation !== undefined ? Boolean(raw.portraitUseLocation) : current.portraitUseLocation,
            portraitSaveToGallery: raw.portraitSaveToGallery !== undefined ? Boolean(raw.portraitSaveToGallery) : current.portraitSaveToGallery,
        };
        if (key !== 'custom' && preset) {
            next.portraitStylePositive = preset.positive;
            next.portraitStyleNegative = preset.negative;
        } else {
            const index = next.portraitCustomPresets.findIndex(item => item.id === customPresetId);
            if (index >= 0) {
                next.portraitCustomPresets[index] = portraitCustomPreset({
                    ...next.portraitCustomPresets[index],
                    positive: next.portraitStylePositive,
                    negative: next.portraitStyleNegative,
                    composition: next.portraitComposition,
                    promptFormat: next.portraitPromptFormat,
                    useMood: next.portraitUseMood,
                    useLocation: next.portraitUseLocation,
                }, index);
            }
        }
        return next;
    }

    function portraitSettingsDraftFromUi() {
        const settings = getSettings();
        return normalizePortraitSettingsDraft({
            portraitGenerationEnabled: $('#people_portrait_generation_enabled').prop('checked'),
            portraitThemePreset: String($('#people_portrait_theme_preset').val() || 'custom'),
            portraitCustomPresetId: String($('#people_portrait_custom_preset').val() || settings.portraitCustomPresetId || ''),
            portraitCustomPresets: settings.portraitCustomPresets,
            portraitStylePositive: String($('#people_portrait_style_positive').val() || ''),
            portraitStyleNegative: String($('#people_portrait_style_negative').val() || ''),
            portraitComposition: String($('#people_portrait_composition').val() || ''),
            portraitPromptFormat: String($('#people_portrait_prompt_format').val() || 'hybrid'),
            portraitUseMood: $('#people_portrait_use_mood').prop('checked'),
            portraitUseLocation: $('#people_portrait_use_location').prop('checked'),
            portraitSaveToGallery: $('#people_portrait_save_gallery').prop('checked'),
        });
    }

    function writePortraitCustomPresetOptions(snapshot) {
        const control = $('#people_portrait_custom_preset');
        if (!control.length) return;
        const html = snapshot.portraitCustomPresets
            .map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join('');
        if (control.html() !== html) control.html(html);
        control.val(snapshot.portraitCustomPresetId);
        $('#people_portrait_custom_preset_count').text(`${snapshot.portraitCustomPresets.length}/${PORTRAIT_CUSTOM_PRESET_LIMIT} saved`);
    }

    function writePortraitSettingsDraftToUi(draft) {
        const next = normalizePortraitSettingsDraft(draft);
        $('#people_portrait_generation_enabled').prop('checked', next.portraitGenerationEnabled);
        $('#people_portrait_theme_preset').val(next.portraitThemePreset);
        writePortraitCustomPresetOptions(next);
        $('#people_portrait_style_positive').val(next.portraitStylePositive);
        $('#people_portrait_style_negative').val(next.portraitStyleNegative);
        $('#people_portrait_composition').val(next.portraitComposition);
        $('#people_portrait_prompt_format').val(next.portraitPromptFormat);
        $('#people_portrait_use_mood').prop('checked', next.portraitUseMood);
        $('#people_portrait_use_location').prop('checked', next.portraitUseLocation);
        $('#people_portrait_save_gallery').prop('checked', next.portraitSaveToGallery);
        $('.ppl-custom-preset-library').toggleClass('delta-custom-active', next.portraitThemePreset === 'custom');
        return next;
    }

    function confirmDiscardPortraitDraft() {
        if (!rt.portraitSettingsDirty) return true;
        return globalThis.window?.confirm?.('Discard unsaved portrait preset edits and switch?') !== false;
    }

    function updatePortraitSettingsSaveUi() {
        const button = $('#people_save_portrait_settings');
        const status = $('#people_portrait_settings_status');
        button.toggleClass?.('ppl-busy', rt.portraitSettingsSaveBusy);
        button.prop?.('disabled', rt.portraitSettingsSaveBusy);
        if (rt.portraitSettingsSaveBusy) status.text?.('Saving…');
        else if (rt.portraitSettingsDirty) status.text?.('Unsaved changes');
        else status.text?.('Saved');
    }

    function markPortraitSettingsDirty() {
        rt.portraitSettingsDirty = true;
        updatePortraitSettingsSaveUi();
    }

    return { portraitSettingsSnapshot, normalizePortraitSettingsDraft, portraitSettingsDraftFromUi, writePortraitCustomPresetOptions, writePortraitSettingsDraftToUi, confirmDiscardPortraitDraft, updatePortraitSettingsSaveUi, markPortraitSettingsDirty };
}
