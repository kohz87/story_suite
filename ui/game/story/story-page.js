// Builds the Story page: + New arc, the spoiler switch and the plan waiting for the reader; then Arcs and Threads beside Steer the story and Off-screen (one column on a phone);
// then every tracker of the chat. story = the view-model of ui/select/game-story.js; ctx = { command(name, payload), setSpoiler(on), setSetting(key, value),
// window ({ doc, backStack } for the edit window), openTrackers(where) (the Trackers window: { edit: id } or { template: true }) }.
import { h } from '../../kit/dom.js';
import { button, toggle } from '../../kit/controls.js';
import { pageHead, sectionLabel } from '../page-head.js';
import { buildPlannerBox } from './planner-box.js';
import { buildArcsList } from './arcs-list.js';
import { buildThreads } from './threads-list.js';
import { buildSecrets } from './secrets-section.js';
import { buildOffscreen } from './offscreen.js';
import { buildSteer } from './steer.js';
import { planEditor } from './plan-editor.js';
import { openEditWindow } from '../../kit/edit-window.js';
import { buildTrackersSection } from './trackers-section.js';

const NEW_ARC = 'ARC: name — what it is about\nBEAT: name — what happens';

// What each editor says and sends: the waiting plan's text, a new arc of the reader's own, or the running arc's plan (hidden: only End this arc).
const EDITORS = {
  draft: { title: 'Edit the planned arc', hint: 'One line each: ARC, BEAT, AGENDA, HOOK, CLOCK, SECRET.', saveWords: 'Accept this edit', send: (command, text) => command('arc.accept', { text }) },
  new: { title: 'New arc', hint: 'One line each: ARC first, then BEAT, AGENDA, HOOK, CLOCK, SECRET.', saveWords: 'Start this arc', send: (command, text) => command('arc.accept', { text, fresh: true }) },
  arc: { title: 'Edit this arc', hint: 'What is still to come, one line each. Change, add or delete lines; a line you delete leaves the plan. What has already happened is not listed. Keep each line under 240 characters.', saveWords: 'Save', send: (command, text, arc) => command('director.arc.edit', { arc: arc.id, from: arc.text, plan: text }) },
  hidden: { title: 'Edit this arc', hint: 'The plan is hidden. Switch on “Show the director’s plan” to see and change it; you can end the arc here without reading it.', saveWords: 'Close', box: false, send: () => ({ ok: true }) },
};

/** Builds the Story page. A story with the Story Director off shows one line saying so (nothing plans or rolls), then the trackers. */
export function buildStoryPage(story = {}, ctx = {}) {
  const trackers = buildTrackersSection(story.trackers ?? {}, story.trackerTemplates ?? [], { command: ctx.command, openTrackers: ctx.openTrackers });
  if (story.plan?.off === true) {
    return h('section', { class: 'gpage gstory', dataset: { page: 'story' } }, pageHead('Story'),
      h('p', { class: 'ghint', role: 'status' }, 'The Story Director is off: nothing plans arcs or rolls the world pulse. Turn it on in Settings.'), trackers);
  }
  const shown = story.plan?.shown === true;
  const command = async (name, payload) => ctx.command?.(name, payload);
  // Each editor opens in the edit window; Save sends the plan, and a refusal stays in the window with its reason.
  function open(kind, text, arc = null) {
    const spec = EDITORS[kind];
    let win = null;
    const end = arc ? button({ label: 'End this arc', className: 'gbtn gdanger', dataset: { act: 'arc-end' }, onClick: async () => { const answer = await command('arc.end', {}); if (answer?.ok !== false) win.close(); } }) : null;
    const editor = planEditor({ ...spec, text, extra: end });
    win = openEditWindow(ctx.window ?? {}, {
      id: 'plan-editor', title: spec.title, save: spec.saveWords, content: editor,
      onSave: async ({ setError }) => {
        const answer = await spec.send(command, editor.text(), arc);
        if (answer?.ok === false) { setError(answer.message || 'That was not saved.'); return false; }
        return true;
      },
    });
  }

  const spoiler = h('div', { class: 'gswitch-row' },
    h('span', null, 'Show the director’s plan ', h('small', null, '(spoilers)')),
    toggle({ checked: shown, label: 'Show the director’s plan (spoilers)', className: 'gsw', dataset: { act: 'plan-spoiler' }, onChange: on => ctx.setSpoiler?.(on) }));
  const waiting = story.draft ? [sectionLabel('Planned arc, waiting for you'), buildPlannerBox(story.draft, { shown, command: ctx.command, onEdit: draft => open('draft', draft.text ?? '') })] : [];

  return h('section', { class: 'gpage gstory', dataset: { page: 'story' } },
    pageHead('Story', button({ label: '+ New arc', className: 'gbtn gp', dataset: { act: 'arc-new' }, onClick: () => open('new', NEW_ARC) })),
    spoiler,
    story.busy ? h('p', { class: 'ghint', role: 'status' }, 'Planning the next arc…') : null,
    story.error ? h('p', { class: 'ghint gerr', role: 'status' }, story.error) : null,
    waiting,
    h('div', { class: 'gcols' },
      h('div', { class: 'gcol' },
        sectionLabel('Arcs'), buildArcsList(story.arcs ?? [], { shown, onEdit: arc => open(shown ? 'arc' : 'hidden', arc.text ?? '', arc) }),
        sectionLabel('Threads'), buildThreads(story.threads ?? {}, { shown }),
        story.secrets ? [sectionLabel('Secrets'), buildSecrets(story.secrets, { shown, command: ctx.command, window: ctx.window })] : null),
      h('div', { class: 'gcol' },
        sectionLabel('Steer the story'), buildSteer(story.settings ?? [], { setSetting: ctx.setSetting, command: ctx.command, busy: story.busy }),
        sectionLabel('Off-screen, nearest first'), buildOffscreen(story.offscreen ?? {}, { shown }))),
    trackers);
}
