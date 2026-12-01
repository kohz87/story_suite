// Builds the Story page: + New arc, the spoiler switch and the plan waiting for the reader; then Arcs and Threads beside Steer the story and Off-screen (one column on a phone).
// story = the view-model of ui/select/game-story.js; ctx = { command(name, payload), setSpoiler(on), setSetting(key, value), memo (the open editor, kept between redraws) }.
import { h } from '../../kit/dom.js';
import { button, toggle } from '../../kit/controls.js';
import { pageHead, sectionLabel } from '../page-head.js';
import { buildPlannerBox } from './planner-box.js';
import { buildArcsList } from './arcs-list.js';
import { buildThreads } from './threads-list.js';
import { buildOffscreen } from './offscreen.js';
import { buildSteer } from './steer.js';
import { planEditor } from './plan-editor.js';

const NEW_ARC = 'ARC: name — what it is about\nBEAT: name — what happens';

// What each editor says and sends: the waiting plan's text, a new arc of the reader's own, or one more plan line for the running arc.
const EDITORS = {
  draft: { title: 'Edit the planned arc', hint: 'One line each: ARC, BEAT, AGENDA, HOOK, CLOCK, SECRET.', saveWords: 'Accept this edit', send: (command, text) => command('arc.accept', { text }) },
  new: { title: 'New arc', hint: 'One line each: ARC first, then BEAT, AGENDA, HOOK, CLOCK, SECRET.', saveWords: 'Start this arc', send: (command, text) => command('arc.accept', { text, fresh: true }) },
  arc: { title: 'Edit this arc', hint: 'One plan line for a thread the arc already tracks, e.g. BEAT: name — what happens now.', saveWords: 'Save', send: (command, text, id) => command('director.arc.update', { arc: id, line: text }) },
};

/** Builds the Story page. A story with the Story Director off shows one line saying so (nothing plans or rolls). */
export function buildStoryPage(story = {}, ctx = {}) {
  if (story.plan?.off === true) {
    return h('section', { class: 'gpage gstory', dataset: { page: 'story' } }, pageHead('Story'),
      h('p', { class: 'ghint', role: 'status' }, 'The Story Director is off: nothing plans arcs or rolls the world pulse. Turn it on in Settings.'));
  }
  const memo = ctx.memo ?? {};
  const shown = story.plan?.shown === true;
  const command = async (name, payload) => ctx.command?.(name, payload);
  const slot = h('div', { class: 'geditor-slot' });
  const open = (kind, text, arcId = null) => { memo.editor = { kind, text, arcId }; drawEditor(); };

  function drawEditor() {
    const state = memo.editor;
    if (!state) { slot.replaceChildren(); return; }
    const spec = EDITORS[state.kind];
    const close = () => { memo.editor = null; drawEditor(); };
    const end = state.kind === 'arc' ? button({ label: 'End this arc', className: 'gbtn gdanger', dataset: { act: 'arc-end' }, onClick: async () => { const answer = await command('arc.end', {}); if (answer?.ok !== false) close(); } }) : null;
    slot.replaceChildren(planEditor({ ...spec, text: state.text, extra: end }, {
      onSave: text => spec.send(command, text, state.arcId), onText: text => { state.text = text; }, onClose: close,
    }));
  }
  drawEditor();

  const spoiler = h('div', { class: 'gswitch-row' },
    h('span', null, 'Show the director’s plan ', h('small', null, '(spoilers)')),
    toggle({ checked: shown, label: 'Show the director’s plan (spoilers)', className: 'gsw', dataset: { act: 'plan-spoiler' }, onChange: on => ctx.setSpoiler?.(on) }));
  const waiting = story.draft ? [sectionLabel('Planned arc, waiting for you'), buildPlannerBox(story.draft, { shown, command: ctx.command, onEdit: draft => open('draft', draft.text ?? '') })] : [];

  return h('section', { class: 'gpage gstory', dataset: { page: 'story' } },
    pageHead('Story', button({ label: '+ New arc', className: 'gbtn gp', dataset: { act: 'arc-new' }, onClick: () => open('new', NEW_ARC) })),
    spoiler,
    story.busy ? h('p', { class: 'ghint', role: 'status' }, 'Planning the next arc…') : null,
    story.error ? h('p', { class: 'ghint gerr', role: 'status' }, story.error) : null,
    slot, waiting,
    h('div', { class: 'gcols' },
      h('div', { class: 'gcol' },
        sectionLabel('Arcs'), buildArcsList(story.arcs ?? [], { shown, onEdit: arc => open('arc', '', arc.id) }),
        sectionLabel('Threads'), buildThreads(story.threads ?? {}, { shown })),
      h('div', { class: 'gcol' },
        sectionLabel('Steer the story'), buildSteer(story.settings ?? [], { setSetting: ctx.setSetting, command: ctx.command, busy: story.busy }),
        sectionLabel('Off-screen, nearest first'), buildOffscreen(story.offscreen ?? {}, { shown }))));
}
