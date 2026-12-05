// The closed card on the newest reply: a frosted panel over the reader's own portrait. Top row: the date and time, the place, the faces of the
// people here and the game-screen button; then the portrait, name and rank tag beside the purse and weather; then the condition tags. A tap on the
// card opens the tabs. Before the first reply the greeting's card also has Set start. (In a narrow column the faces move down beside the weather: ui/css/reply-card.css.)
import { h, svgEl } from '../kit/dom.js';
import { isSafePortraitUrl } from '../kit/safe-url.js';

const FACES_MAX = 5;

// A round portrait: the picture when the address is safe, else the name's first letter.
function portrait(name, url, cls) {
  const safe = isSafePortraitUrl(url) ? url : null;
  const el = h('span', { class: cls, 'aria-hidden': 'true' }, safe ? null : String(name || '?').slice(0, 1));
  if (safe) el.style.setProperty('background-image', `url("${safe}")`);
  return el;
}

// The faces of the people here; a tap on one opens Here on that person (it does not also count as a tap on the card).
function faceRow(faces, where, onFace) {
  if (!faces.length) return null;
  const shown = faces.slice(0, FACES_MAX);
  const more = faces.length - shown.length;
  return h(
    'span',
    { class: ['cc-faces', where], role: 'group', 'aria-label': `Here: ${faces.map(face => face.name).join(', ')}` },
    shown.map(face => h(
      'button',
      {
        type: 'button', class: 'cc-face', title: face.name, 'aria-label': `Show ${face.name} in Here`, dataset: { face: face.personId },
        onClick: event => { event.stopPropagation?.(); onFace(face.personId); },
      },
      portrait(face.name, face.portrait, 'ph'),
    )),
    more > 0 ? h('span', { class: 'cc-more' }, `+${more}`) : null,
  );
}

// The four squares of the game-screen button.
function gridIcon() {
  const squares = [[3, 3], [14, 3], [3, 14], [14, 14]].map(([x, y]) => svgEl('rect', { x, y, width: 7, height: 7, rx: 1.5 }));
  return svgEl('svg', { viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'aria-hidden': 'true' }, squares);
}

const kv = (label, value, cls) => (value ? h('span', { class: 'cc-kv' }, h('small', label), h('b', { class: cls, title: value }, value)) : null);

/**
 * `top` is newestTopOf's view-model (`setStart` true on the greeting's card before the first reply); `open` whether the tab row is open;
 * `{ onOpenSuite(), onTap(), onFace(personId), onSetStart() }` the game-screen button, a tap on the card, a tap on a face and Set start.
 * → the card element.
 */
export function closedCard(top = {}, { open = false, onOpenSuite = () => {}, onTap = () => {}, onFace = () => {}, onSetStart = () => {} } = {}) {
  const when = [top.date, top.time].filter(Boolean).join(' · ');
  const you = top.you ?? {};
  const faces = Array.isArray(top.faces) ? top.faces : [];
  const tags = Array.isArray(top.tags) ? top.tags : [];
  const art = h('div', { class: 'cc-art', 'aria-hidden': 'true' });
  if (isSafePortraitUrl(you.portrait)) art.style.setProperty('background-image', `url("${you.portrait}")`);
  const launch = h('button', {
    type: 'button',
    class: 'cnr',
    title: 'Open the game screen',
    'aria-label': 'Open the game screen',
    onClick: event => { event.stopPropagation?.(); onOpenSuite(); },
  }, gridIcon());
  const setStart = top.setStart === true ? h('button', { type: 'button', class: 'cc-set', dataset: { setStart: '1' }, onClick: event => { event.stopPropagation?.(); onSetStart(); } }, 'Set start ›') : null;
  return h(
    'section',
    {
      class: 'ccard', dataset: { closed: '1' }, tabindex: '0', 'aria-label': 'Your status. Enter opens your tabs', 'aria-expanded': String(open === true),
      onClick: () => onTap(),
      // (only the card's own key: Enter on a button inside it is that button's)
      onKeydown: event => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault?.(); onTap(); } },
    },
    art,
    h(
      'div',
      { class: 'cc-glass' },
      h(
        'div',
        { class: 'cc-meta' },
        when ? h('span', { class: 'cc-when' }, when) : null,
        top.place ? h('span', { class: 'cc-place', title: top.place }, top.place) : null,
        faceRow(faces, 'top', onFace),
        launch,
      ),
      h(
        'div',
        { class: 'cc-mid' },
        portrait(you.name, you.portrait, 'cc-pic'),
        h('div', { class: 'cc-you' }, h('b', { class: 'cc-name' }, you.name || ''), you.rank ? h('span', { class: 'cc-rank' }, you.rank) : null),
        h('div', { class: 'cc-side' }, kv('Purse', top.purse, 'cc-purse'), kv('Weather', top.weather, 'cc-wx'), faceRow(faces, 'low', onFace), setStart),
      ),
      tags.length ? h('div', { class: 'cc-tags' }, h('span', { class: 'cc-lbl' }, 'Condition'), tags.map(tag => h('span', { class: ['cc-tag', tag.tone], dataset: { tone: tag.tone } }, tag.text))) : null,
    ),
  );
}
