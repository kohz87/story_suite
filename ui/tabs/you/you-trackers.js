// The You tab's Trackers section, under Skills in the same section style: the trackers whose Show in You is on, grouped the way their pack groups
// them, each drawn from its pack screen; a map lists only the keys away from 0 with the pack's words for them. Edit opens the Trackers window.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { trackerCard, trackerGroup } from '../story/tracker-play.js';

const youCard = t => trackerCard(t, h('div', { class: 'tk-name' }, t.name, t.note ? h('small', null, ` · ${t.note}`) : null));

/** `model` = the You cut of the trackers (ui/select/tracker-views.js); `onEdit()` opens the Trackers window (none: no Edit). → the section, or null with no tracker shown. */
export function youTrackers(model, onEdit = null) {
  const groups = Array.isArray(model?.groups) ? model.groups : [];
  if (!groups.length) return null;
  return h('div', { class: 'you-trk', dataset: { part: 'trackers' } },
    h('div', { class: 'you-sh' },
      h('h3', { class: 'you-sct' }, 'Trackers', model.packs ? h('small', { class: 'you-cnt' }, model.packs) : null),
      onEdit ? button({ label: 'Edit', className: 'you-edit', dataset: { act: 'trackers-edit' }, onClick: () => onEdit() }) : null),
    groups.map(group => trackerGroup(group, 'you', youCard)),
    model.hint ? h('p', { class: 'tk-hint' }, model.hint) : null);
}
