// Draws the Diagnostics page: what needs you, this reply's numbers, and the tools rows (each opens its existing view through `act`).
import { h } from '../kit/dom.js';

const lineRow = (label, hint, value) => h('div', { class: 'srow' },
  h('span', { class: 'lb' }, h('b', label), hint ? h('small', hint) : null),
  h('span', { class: 'ctl' }, h('span', { class: 'num' }, value)));

const needRow = need => h('div', { class: 'srow' },
  h('span', { class: 'lb' }, h('b', need.text), need.reply !== null ? h('small', `reply ${need.reply}`) : null));

const toolRow = (tool, act) => h('div', { class: ['srow', 'swrow'], dataset: { tool: tool.key } },
  h('span', { class: 'lb' }, h('b', tool.label), h('small', tool.hint)),
  h('span', { class: 'ctl' }, h('button', { type: 'button', class: 'btn2', onClick: () => act(tool.key) }, '›')));

const tokens = n => (Number.isFinite(n) ? `${Math.round(n).toLocaleString('en-US')} tokens` : '—');

/**
 * `view` = selectDiagnostics() output (ui/select/diagnostics.js). `ctx.act(toolKey)` opens a tool's view. Returns the page's nodes: the heading and the three cards.
 */
export function renderDiagnosticsPage(view, ctx = {}) {
  const act = key => ctx.act?.(key);
  const { needs, reply, tools } = view;
  const needCard = needs.count === 0
    ? h('p', { class: 'fine' }, 'Nothing needs you right now.')
    : needs.items.map(needRow);
  const changes = reply.changeLines ? `${reply.changeLines.read} of ${reply.changeLines.of}` : '—';
  return [
    h('div', h('h2', 'Diagnostics'), h('p', { class: 'sdesc' }, 'What needs you, in plain words; this reply’s numbers; tools for looking under the hood.')),
    h('div', { class: 'sgrp', dataset: { card: 'needs' } }, h('div', { class: 'gt' }, `Needs you (${needs.count})`), needCard),
    h('div', { class: 'sgrp', dataset: { card: 'reply' } }, h('div', { class: 'gt' }, 'This reply'),
      lineRow('Prompt size', null, tokens(reply.promptTokens)),
      lineRow('Change lines read', null, changes),
      lineRow('Helpers that ran', null, reply.helpers.length ? reply.helpers.join(', ') : 'none')),
    h('div', { class: 'sgrp', dataset: { card: 'tools' } }, h('div', { class: 'gt' }, 'Tools'), tools.map(tool => toolRow(tool, act))),
  ];
}
