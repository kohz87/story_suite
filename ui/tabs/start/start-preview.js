// The Set start window's preview: the top of the greeting's card as it will show (date · time, place and region), and the start line Save writes.

import { h } from '../../kit/dom.js';
import { startWhen } from '../../select/start-card.js';

const group = (tag, title, extra, body, tone = 'bt-gc') => h('section', { class: 'bt-grp' },
  h('div', { class: `bt-gh ss-gh ${tone}` }, h('b', null, tag), h('span', null, title), extra ? h('em', null, extra) : null), body);

/** → `{ el, draw(read) }` with `read` readStartForm's answer; `model` the window's (selectStartSetup). */
export function startPreview(model) {
  const el = h('div', { class: 'bt-pv', dataset: { pane: 'preview' } });

  function draw(read) {
    const when = startWhen(model.inputs.calendar, read.start.minutes);
    const place = read.start.place ?? model.home;
    const card = h('div', { class: 'ss-card' },
      h('div', { class: 'ss-meta' },
        h('span', { class: 'ss-when' }, [when.date, when.time].filter(Boolean).join(' · ')),
        h('span', { class: 'ss-place' }, [place?.name, place?.region].filter(Boolean).join(', '))),
      h('div', { class: 'ss-body' },
        h('span', { class: 'ss-av', 'aria-hidden': 'true' }, (model.you || '?').slice(0, 1)),
        h('b', null, model.you)));
    const line = h('div', { class: 'ss-line' }, read.errors.length ? 'Nothing until every line reads.' : read.comment ? h('code', null, read.comment.replace(/^<!--\s*|\s*-->$/g, '')) : 'No start line: the story starts where the pack starts it.');
    el.replaceChildren(
      group('CARD', 'How the greeting\'s card will show', 'before the first reply', card),
      group('LINE', 'What Save writes', '', line, 'bt-gl'));
  }

  return { el, draw };
}
