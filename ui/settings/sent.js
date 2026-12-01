// Renders Diagnostics › Show what's sent: the budget bars and the text sent with the next reply.
import { h } from '../kit/dom.js';

const fmt = n => Number(n).toLocaleString('en-US');

function bar(b) {
  const pct = b.cap ? Math.min(100, (b.used / b.cap) * 100) : 60;
  return h('div', { class: 'brow2' }, h('span', b.name), h('i', h('b', { style: { width: `${pct}%`, background: b.color } })),
    h('span', `${fmt(b.used)}${b.cap ? ` / ${fmt(b.cap)}` : ''}`));
}

/** Builds the card from the `sent` view-model: the budget bars and the text sent with the next reply. (The three budget numbers are Settings › Budgets.) */
export function renderSent(sent) {
  return h('div', { class: 'sgrp', dataset: { card: 'sent' } }, h('div', { class: 'gt' }, 'What is sent each reply'),
    h('div', { class: 'budget', style: { padding: '6px 0 10px' } }, sent.budget.map(bar)),
    h('div', { class: 'srow wide' }, h('span', { class: 'lb' }, h('b', 'The text sent with this reply')), h('pre', { class: 'sent' }, sent.text)));
}
