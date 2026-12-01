// Builds the Story page: the planner box, Arcs, Threads and Off-screen on the left; Steer the story and Plan arc now on the right (one column on a phone).
// story = { plan: { shown, off, note }, draft (the planner's draft or null), arcs, threads, offscreen, settings (the Director rows) }; ctx = { command, setSpoiler(on), setSetting(key, value), onEdit(arc) }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { pageHead, sectionLabel } from '../page-head.js';
import { buildPlannerBox } from './planner-box.js';
import { buildArcsList } from './arcs-list.js';
import { buildThreads } from './threads-list.js';
import { buildOffscreen } from './offscreen.js';
import { buildSteer } from './steer.js';

/** Builds the Story page. A story with the Story Director off shows one line saying so (nothing plans or rolls). */
export function buildStoryPage(story = {}, ctx = {}) {
  const shown = story.plan?.shown === true;
  if (story.plan?.off === true) {
    return h('section', { class: 'gpage gstory', dataset: { page: 'story' } }, pageHead('Story'),
      h('p', { class: 'fine', role: 'status' }, 'The Story Director is off: nothing plans arcs or rolls the world pulse. Turn it on in Settings.'));
  }
  const planCtx = { shown, command: ctx.command, setSpoiler: ctx.setSpoiler };
  return h('section', { class: 'gpage gstory', dataset: { page: 'story' } },
    pageHead('Story', 'What the story plans next, the arcs it runs, and the settings that steer it.'),
    h('div', { class: 'gcols' },
      h('div', { class: 'gcol' },
        sectionLabel('Planner'), buildPlannerBox(story.draft ?? null, planCtx),
        sectionLabel('Arcs'), buildArcsList(story.arcs ?? [], { shown, command: ctx.command, onEdit: ctx.onEdit }),
        buildThreads(story.threads ?? [], { shown }),
        buildOffscreen(story.offscreen ?? [], { shown })),
      h('div', { class: 'gcol' },
        buildSteer(story.settings ?? [], { setSetting: ctx.setSetting }),
        button({ label: 'Plan arc now', tone: 'primary', dataset: { act: 'plan-now' }, onClick: () => ctx.command?.('arc.plan', { note: '' }) }))));
}
