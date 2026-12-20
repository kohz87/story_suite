// Draws the Diagnostics page: what needs you, this reply's numbers, and the tools rows (each opens its view through `act`).
import { h } from '../kit/dom.js';

const line = (words, value) => h('div', { class: 'evr' }, h('span', words), value !== null ? h('span', { class: 'evv' }, value) : null);

const tool = (item, act) => h('button', { type: 'button', class: 'tool', dataset: { tool: item.key }, onClick: () => act(item.key) },
  h('span', { class: 'tt' }, h('b', item.label), h('small', item.hint)), h('span', { class: 'tgo', 'aria-hidden': 'true' }, '›'));

const tokens = n => (Number.isFinite(n) ? `${Math.round(n).toLocaleString('en-US')} tokens` : '—');

/**
 * `view` = selectDiagnostics() output (ui/select/diagnostics.js). `ctx.act(toolKey)` opens a tool's view; `ctx.rebuild` = nodes for a blocked part's rebuild
 * entry, drawn under Needs you in place of its plain line. Returns the page's nodes: the heading and the two columns.
 */
export function renderDiagnosticsPage(view, ctx = {}) {
  const act = key => ctx.act?.(key);
  const { needs, reply, tools } = view;
  const rebuild = [ctx.rebuild ?? []].flat().filter(Boolean);
  const items = rebuild.length ? needs.items.filter(item => !item.rebuild) : needs.items;
  const lines = items.map(item => line(item.text, item.reply !== null ? `reply ${item.reply + 1}` : null));
  const changes = reply.changeLines ? `${reply.changeLines.read} of ${reply.changeLines.of}` : '—';
  return [
    h('h2', 'Diagnostics'),
    h('div', { class: 'dgrid' },
      h('div', { class: 'dcol' },
        h('div', { class: 'gsh' }, `Needs you (${needs.count})`),
        h('div', { dataset: { card: 'needs' } },
          lines.length ? h('div', { class: 'evl' }, lines) : null,
          rebuild,
          needs.count === 0 ? h('div', { class: 'evl' }, line('Nothing needs you right now.', null)) : null),
        h('div', { class: 'gsh' }, 'This reply'),
        h('div', { class: 'evl', dataset: { card: 'reply' } },
          line('Prompt size', tokens(reply.promptTokens)),
          line('Change lines read', changes),
          line('Helpers that ran', reply.helpers.length ? reply.helpers.join(', ') : 'none')),
        view.director?.length ? h('div', { class: 'evl', dataset: { card: 'director' } }, view.director.map(text => line(text, null))) : null),
      h('div', { class: 'dcol', dataset: { card: 'tools' } }, h('div', { class: 'gsh' }, 'Tools'), tools.map(item => tool(item, act)))),
  ];
}
