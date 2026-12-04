// The Story page's Trackers section: every tracker of the chat with all its keys (a long map folds its keys at 0), each with its Show in You switch
// and Edit, the groups side by side on a wide screen; "+ Add from a template" as in the Trackers window. Edit and Add open the Trackers window.
import { h } from '../../kit/dom.js';
import { button, toggle } from '../../kit/controls.js';
import { trackerCard, trackerGroup } from '../../tabs/story/tracker-play.js';

const HINT = 'A pack’s trackers are switched on in Packs › Custom data; your own are added here. Each shows the way its pack lays it out (tiles, a signed bar for −100…100, a meter for 0…100).';

/**
 * `model` = the Story cut of the trackers (ui/select/tracker-views.js), `templates` the starter templates; ctx = { command(name, payload), openTrackers(where) }.
 * → the section element.
 */
export function buildTrackersSection(model = {}, templates = [], ctx = {}) {
  const groups = Array.isArray(model.groups) ? model.groups : [];
  const head = t => h('div', { class: 'tk-head' },
    h('span', { class: 'tk-name' }, t.name),
    h('span', { class: 'tk-sw' }, 'Show in You', toggle({ checked: t.showInYou === true, label: `Show ${t.name} in You`, className: 'gsw tk-tg', dataset: { act: 'tracker-you', tracker: t.id }, onChange: on => ctx.command?.('tracker.pin', { id: t.id, on }) })),
    button({ label: 'Edit', className: 'gbtn tk-chip', dataset: { act: 'tracker-edit', tracker: t.id }, onClick: () => ctx.openTrackers?.({ edit: t.id }) }));
  const add = templates.length ? button({ label: '+ Add from a template', className: 'gbtn tk-chip', dataset: { act: 'tracker-add' }, onClick: () => ctx.openTrackers?.({ template: true }) }) : null;
  const columns = groups.map(group => h('div', { class: 'tk-col' }, trackerGroup(group, 'story', t => trackerCard(t, head(t)))));
  return h('section', { class: 'tk-story', dataset: { part: 'trackers' } },
    h('div', { class: 'tk-st' }, h('span', null, 'Trackers', model.count ? h('small', { class: 'tk-cnt' }, model.count) : null), add),
    groups.length
      ? h('div', { class: ['tk-cols', groups.length === 1 ? 'one' : null] }, columns)
      : h('p', { class: 'ghint' }, templates.length ? 'No trackers yet. Add one from a template, or turn on a pack’s in Packs.' : 'No trackers yet. A pack’s trackers are turned on in Packs.'),
    groups.length ? h('p', { class: 'ghint tk-hint' }, HINT) : null);
}
