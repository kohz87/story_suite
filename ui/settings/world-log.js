// Diagnostics › World log: the news the story has brought, newest first, and what the cast planner reported.
import { h } from '../kit/dom.js';

/** `view` = selectWorldLog() output, or null with no chat. Returns the two cards. */
export function renderWorldLog(view) {
  const news = view?.news ?? [];
  const planner = view?.planner ?? { calls: 0, problems: [] };
  return [
    h('div', { class: 'sgrp', dataset: { card: 'world-news' } }, h('div', { class: 'gt' }, 'Events and news'),
      news.length ? news.map(item => h('div', { class: 'srow' }, h('span', { class: 'lb' }, h('b', item.name), item.summary ? h('small', item.summary) : null, item.meta ? h('small', item.meta) : null)))
        : h('p', { class: 'fine' }, 'No news has reached you yet.')),
    h('div', { class: 'sgrp', dataset: { card: 'cast-planner' } }, h('div', { class: 'gt' }, 'Cast planner'),
      h('div', { class: 'srow' }, h('span', { class: 'lb' }, h('b', 'Planner calls in this chat')), h('span', { class: 'ctl' }, h('span', { class: 'sinfo' }, String(planner.calls)))),
      planner.problems.map(item => h('div', { class: 'srow' }, h('span', { class: 'lb' }, h('b', item.text), item.reply !== null ? h('small', `reply ${item.reply + 1}`) : null)))),
  ];
}
