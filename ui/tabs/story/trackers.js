// Builds the Trackers view: one card per tracker with bars, numbers or text, Show on Now and Edit.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { openEditWindow } from '../../kit/edit-window.js';
import { trackerSheet } from './tracker-edit.js';
import { templatesSheet } from './tracker-templates.js';
import { takeTrackerIntent } from './tracker-intent.js';

function field(f) {
  const bar = f.kind === 'bar' && Number.isFinite(f.pct)
    ? h('i', null, h('b', { class: f.tone ? `tone-${f.tone}` : null, style: { width: `${Math.min(100, Math.max(0, f.pct))}%` } }))
    : h('span', null);
  return h('div', { class: 'fld' }, h('span', null, f.label), bar, h('span', { class: 'v' }, f.value));
}

// Edit opens the form in the edit window; Save sends `tracker.set` (only the changed fields), Remove sends `tracker.remove`; each closes the window and redraws.
function editTracker(t, ctx) {
  let win = null;
  const finish = async (type, payload) => {
    if (type) await ctx.command?.(type, payload);
    win.close();
    ctx.refresh?.();
  };
  const form = trackerSheet(t, { onRemove: () => finish('tracker.remove', { id: t.id }) });
  win = openEditWindow(ctx, {
    id: 'tracker-editor',
    title: `Edit ${t.name}`,
    content: form,
    save: form.editable ? 'Save' : null,
    onCancel: () => ctx.refresh?.(),
    onSave: async ({ setError }) => {
      const { fields, error } = form.collect();
      if (error) { setError(error); return false; }
      if (Object.keys(fields).length) await ctx.command?.('tracker.set', { id: t.id, fields });
      ctx.refresh?.();
      return true;
    },
  });
}

// "Add from a template" opens the list in the edit window; Add sends `tracker.add` with the template id and the window stays open when the engine refuses.
function addTracker(templates, ctx) {
  let win = null;
  win = openEditWindow(ctx, {
    id: 'tracker-templates',
    title: 'Add from a template',
    save: null,
    content: templatesSheet(templates, {
      onAdd: async id => { const answer = await ctx.command?.('tracker.add', { template: id }); if (answer?.ok !== false) ctx.refresh?.(); return answer; },
      onClose: () => win?.close(),
    }),
  });
}

/** Builds the Trackers view; ctx.command('tracker.set' | 'tracker.remove', …) carries the Edit sheet; ctx = { command, doc, backStack, refresh }. */
export function trackersView(story = {}, ctx = {}) {
  const list = Array.isArray(story.trackers) ? story.trackers : [];
  const hidden = Number(story.trackersHidden) || 0;
  const templates = Array.isArray(story.trackerTemplates) ? story.trackerTemplates : [];
  const note = takeTrackerIntent();
  // Settings › Packs and trackers sent the reader to one sheet: it opens once the view is on screen.
  if (note?.template && templates.length) queueMicrotask(() => addTracker(templates, ctx));
  if (note?.edit) { const target = list.find(t => t.id === note.edit); if (target) queueMicrotask(() => editTracker(target, ctx)); }
  const addRow = templates.length ? h('div', { class: 'brow' }, button({ label: 'Add from a template', className: 'add-tracker', dataset: { act: 'add' }, onClick: () => addTracker(templates, ctx) })) : null;
  if (!list.length && !hidden) return h('div', { class: 'story-trackers', dataset: { view: 'trackers' } }, h('p', { class: 'fine' }, templates.length ? 'No trackers yet.' : 'No trackers yet. New trackers are made in Packs.'), addRow);
  return h('div', { class: 'story-trackers', dataset: { view: 'trackers' } },
    list.map(t => h('section', { class: 'card glass trk', dataset: { card: 'tracker', trackerId: t.id } },
      h('div', { class: 'th2' }, h('b', null, t.name),
        button({ label: 'Edit', dataset: { act: 'edit' }, onClick: () => editTracker(t, ctx) })),
      (t.fields ?? []).map(field))),
    hidden ? h('div', { class: 'hiddenrow' }, h('i', null, '🔒'), `${hidden} ${hidden === 1 ? 'tracker is' : 'trackers are'} hidden by the pack`) : null,
    h('p', { class: 'fine' }, `A chat holds up to 28 blocks in all. ${list.length} here, ${hidden} hidden by the pack.${templates.length ? '' : ' New trackers and field changes are in Packs.'}`),
    addRow);
}
