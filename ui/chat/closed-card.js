// The closed card on the newest reply: a frosted panel with the date and time, the place, the faces of the people here, the reader's portrait,
// name and rank tag, the purse, the weather and the condition tags. The ⧉ button top right opens the game screen; a tap on the rest opens the tabs.
import { h } from '../kit/dom.js';
import { isSafePortraitUrl } from '../kit/safe-url.js';

const FACES_MAX = 5;

// A round portrait: the picture when the address is safe, else the name's first letter.
function portrait(name, url, cls) {
  const safe = isSafePortraitUrl(url) ? url : null;
  const el = h('span', { class: cls, 'aria-hidden': 'true' }, safe ? null : String(name || '?').slice(0, 1));
  if (safe) el.style.setProperty('background-image', `url("${safe}")`);
  return el;
}

function faceRow(faces) {
  const shown = faces.slice(0, FACES_MAX);
  const more = faces.length - shown.length;
  return h(
    'div',
    { class: 'cc-faces', 'aria-label': faces.length ? `Here: ${faces.map(face => face.name).join(', ')}` : 'Nobody here' },
    shown.map(face => portrait(face.name, face.portrait, 'ph')),
    more > 0 ? h('span', { class: 'cc-more' }, `+${more}`) : null,
  );
}

/**
 * `top` is newestTopOf's view-model; `{ onOpenSuite(), onTap() }` the game-screen button and a tap on the card. → the card element.
 */
export function closedCard(top = {}, { onOpenSuite = () => {}, onTap = () => {} } = {}) {
  const when = [top.date, top.time].filter(Boolean).join(' · ');
  const you = top.you ?? {};
  const tags = Array.isArray(top.tags) ? top.tags : [];
  return h(
    'section',
    { class: 'ccard', dataset: { closed: '1' }, onClick: () => onTap() },
    h('button', {
      type: 'button',
      class: 'cnr',
      title: 'Open the game screen',
      'aria-label': 'Open the game screen',
      onClick: event => { event.stopPropagation?.(); onOpenSuite(); },
    }, '⧉'),
    h('div', { class: 'cc-when' }, when || null),
    h('div', { class: 'cc-place' }, top.place || null, top.weather ? h('span', { class: 'cc-wx' }, top.weather) : null),
    faceRow(Array.isArray(top.faces) ? top.faces : []),
    h(
      'div',
      { class: 'cc-you' },
      portrait(you.name, you.portrait, 'cc-pic'),
      h('b', { class: 'cc-name' }, you.name || ''),
      you.rank ? h('span', { class: 'cc-rank' }, you.rank) : null,
    ),
    h('div', { class: 'cc-foot' }, top.purse ? h('span', { class: 'cc-purse' }, top.purse) : null),
    tags.length ? h('div', { class: 'cc-tags' }, tags.map(tag => h('span', { class: ['cc-tag', tag.tone], dataset: { tone: tag.tone } }, tag.text))) : null,
  );
}
