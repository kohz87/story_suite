/* NPC State's dossier editor in the edit window (owner, 3 Dec, mock "Edit Ys, calmer"): which of the editor's controls each section holds, with
   the short label and the one-line hint (shown as the empty field's placeholder). Controls are found by their own ids, so the editor's Save
   reads them as before. `kind`: 'field' (a label with one control; an empty one waits behind a "+ Add" chip), 'toggle' (a tick, always shown),
   'block' (a group kept whole). `all`: every match (custom fields). */

const f = (sel, label, hint = '', extra = {}) => ({ sel, label, hint, kind: 'field', ...extra });
const t = (sel, label, hint = '') => ({ sel, label, hint, kind: 'toggle' });
const b = (sel, extra = {}) => ({ sel, kind: 'block', ...extra });

export const EDITOR_SECTIONS = Object.freeze([
    { key: 'who', title: 'Who', items: [
        f('#people_edit_name', 'Name'), f('#people_edit_species', 'Species', 'human, elf, azure dragon…'), f('#people_edit_gender', 'Gender'),
        f('#people_edit_role', 'Role', 'the harbour clerk'), f('#people_edit_apparent_age', 'Looks about', '~25, young, middle-aged…'),
        f('#people_edit_birthday', 'Birthday', 'MM-DD or a calendar date'), f('#people_edit_age', 'Story age', 'only an age the story states'),
        f('#people_edit_aliases', 'Other names', 'one per line; nicknames call them up', { wide: true }), f('#people_edit_home_base', 'Home', 'where they usually are'),
        f('[data-delta-custom-field]', '', '', { all: true }),
    ] },
    { key: 'looks', title: 'Looks', items: [
        f('[data-delta-overall-appearance]', 'Body', 'hair, eyes, build, height, marks', { wide: true }),
        f('[data-delta-current-appearance]', 'Wearing now', 'clothes, gear, how they look right now', { wide: true }),
        f('[data-delta-unclassified-appearance]', 'Current look', 'how they look in this unnamed form', { wide: true }),
        f('[data-delta-appearance-forms]', 'Forms', 'one per line: Tail (same body) | what it changes', { wide: true }),
        f('[data-delta-current-form]', 'Current form'),
    ] },
    { key: 'personality', title: 'Personality', items: [
        f('#people_edit_personality', 'Personality', 'who they are under the surface', { wide: true }),
        f('#people_edit_behavior_profile', 'How they act', 'up to 6 short rules, one per line', { wide: true }),
        f('#people_edit_speech', 'Speech', 'how they talk', { wide: true }), f('#people_edit_mannerisms', 'Habits', 'one per line', { wide: true }),
        f('#people_edit_background', 'Background', 'where they come from', { wide: true }),
    ] },
    { key: 'now', title: 'Right now', items: [
        f('#people_edit_mood', 'Mood'), f('#people_edit_location', 'Where', 'only when they are away from you'),
        f('#people_edit_goal', 'Goal', '', { wide: true }), f('#people_edit_status', 'Doing', '', { wide: true }),
        f('#people_edit_condition', 'Condition', 'a few words, comma separated', { wide: true }),
        t('#people_edit_with_you', 'Travelling with you', 'they fight on your side'),
    ] },
    { key: 'story', title: 'Your story', items: [
        f('#people_edit_relationship_summary', 'Who you are to them', '', { wide: true }),
        f('#people_edit_memories', 'Memories', 'up to 5, one per line; yours are never pushed out', { wide: true }),
        f('#people_edit_key_relationships', 'Ties', 'Name — who they are to them | how it is', { wide: true }),
        f('#people_edit_abilities', 'Abilities', 'Name — what it does', { wide: true }), f('#people_edit_level', 'Level', '1 to 99'),
        f('#people_edit_keepsakes', 'Keepsakes', 'Name — what it is; shown as their Equipment', { wide: true }),
    ] },
    { key: 'feelings', title: 'Feelings & secrets', items: [
        b('.ppl-editor-stats'), b('.ppl-editor-meters'),
        f('#people_edit_secrets', 'Hidden notes', 'trust 60: [Her past] note, or when … => note', { wide: true }), b('.ppl-editor-notes'),
        f('#people_edit_meter_track', 'Meter preset'), f('#people_edit_meter_limits', 'Meter limits', 'affection: ceiling 40', { wide: true }),
        f('#people_edit_milestones', 'Milestones', 'one per line', { wide: true }),
    ] },
    { key: 'more', title: 'More', items: [
        t('#people_edit_lock_profile', 'Keep my edits', 'a Refresh or scan never rewrites what you typed'),
        t('#people_edit_minor', 'Hide their present card', 'they still update and the story still knows them'),
        t('#people_edit_leave_out', 'Leave out of background life', 'nothing happens to them while you are away'),
        b('.ppl-editor-portrait-overrides', { summary: 'Portrait additions' }),
    ] },
]);

const cut = (text, n = 44) => { const s = String(text ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s; };
const lines = text => String(text ?? '').split('\n').map(line => line.trim()).filter(Boolean).length;
const count = (n, one, many = `${one}s`) => (n ? `${n} ${n === 1 ? one : many}` : '');

/** The one-line summary of a section shut in the list; `v(sel)` reads a control's value ('' when absent), `on(sel)` a tick. */
export function sectionSummary(key, v, on) {
    const join = parts => parts.filter(Boolean).join(' · ');
    if (key === 'who') return join([v('#people_edit_species'), v('#people_edit_gender'), v('#people_edit_apparent_age') && `looks ${v('#people_edit_apparent_age')}`]);
    if (key === 'looks') return join([cut(v('[data-delta-overall-appearance]'), 30), cut(v('[data-delta-current-appearance]') || v('[data-delta-unclassified-appearance]'), 30)]);
    if (key === 'personality') return cut(v('#people_edit_personality'));
    if (key === 'now') return join([v('#people_edit_mood'), cut(v('#people_edit_location'), 28), on('#people_edit_with_you') && 'travelling with you']);
    if (key === 'story') return join([count(lines(v('#people_edit_memories')), 'memory', 'memories'), count(lines(v('#people_edit_key_relationships')), 'tie'), count(lines(v('#people_edit_abilities')), 'ability', 'abilities'), count(lines(v('#people_edit_keepsakes')), 'keepsake')]);
    if (key === 'feelings') return join(['trust', 'affection', 'desire', 'tension'].map(m => (Number(v(`#people_edit_${m}`)) ? `${m} ${v(`#people_edit_${m}`)}` : '')));
    if (key === 'more') return join([on('#people_edit_lock_profile') && 'your edits kept', on('#people_edit_minor') && 'card hidden', on('#people_edit_leave_out') && 'left out of background life']) || 'keep my edits · card · portrait';
    return '';
}
