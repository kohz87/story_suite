// The budget bar: one slim button pinned under the game screen's page, showing the last reply's budget use (ui/select/budget-bar.js). A tap opens Diagnostics › This reply.
import { h } from '../kit/dom.js';

/**
 * Creates the bar. `onOpen()` runs on a tap or click. Returns { el, set(model), show(on) }: `set` draws a budgetBar() model (its empty line or
 * its items), `show` shows or hides the bar (it starts hidden). The bar is one button of at least 44 px; each item has its level in its aria label,
 * so colour is not the only signal.
 */
export function createBudgetBar({ onOpen = null } = {}) {
  const el = h('button', { type: 'button', class: 'budgetbar', hidden: true, dataset: { card: 'budget-bar' }, onClick: () => onOpen?.() });

  function set(model) {
    const items = Array.isArray(model?.items) ? model.items : [];
    if (model?.empty || !items.length) {
      el.replaceChildren(h('span', { class: 'bb-empty' }, model?.empty ?? 'No reply yet'));
      el.setAttribute('aria-label', `${model?.empty ?? 'No reply yet'}. Open Diagnostics, This reply`);
      return;
    }
    el.replaceChildren(...items.map(item => h('span', { class: 'bb-item', dataset: { key: item.key, level: item.level }, title: item.title },
      h('span', { class: 'bb-name' }, item.label),
      h('span', { class: 'bb-val' }, item.text),
      h('i', { class: 'bb-track', 'aria-hidden': 'true' }, h('b', { style: { width: `${Math.min(100, Math.max(0, Number(item.pct) || 0))}%` } })))));
    el.setAttribute('aria-label', `Budget use of the last reply, open Diagnostics, This reply. ${items.map(item => `${item.label} ${item.text}, ${item.words}`).join('; ')}`);
  }

  function show(on) {
    if (on) el.removeAttribute('hidden');
    else el.setAttribute('hidden', '');
  }

  return { el, set, show };
}
