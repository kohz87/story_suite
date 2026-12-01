// Builds one person's condition tags on the Here portrait: at most two, then "+N" (a tap shows them all without opening the dossier).
import { h } from '../../kit/dom.js';

/** Tag badges for a card: the first `shown` tags, then a "+N" button that expands to every tag in place. Null with no tags. */
export function tagBadges(tags = [], { shown = 2 } = {}) {
  if (!tags.length) return null;
  const wrap = h('span', { class: 'here-tags', dataset: { expanded: 'false' } });
  const draw = expanded => {
    const list = expanded ? tags : tags.slice(0, shown);
    const more = tags.length <= shown ? null : h('button', {
      type: 'button',
      class: 'here-tag here-more',
      dataset: { more: String(tags.length - shown) },
      'aria-label': expanded ? 'Show fewer conditions' : `Show all ${tags.length} conditions`,
      onClick: e => { e?.stopPropagation?.(); draw(!expanded); },
    }, expanded ? 'less' : `+${tags.length - shown}`);
    wrap.dataset.expanded = String(expanded);
    wrap.replaceChildren(...[...list.map(tag => h('span', { class: `here-tag tone-${tag.tone ?? 'none'}`, dataset: { tag: tag.id } }, tag.label)), more].filter(Boolean));
  };
  draw(false);
  return wrap;
}
