// Settings › Help's report card: the report to copy into a bug report, and what the last copy answered.
import { h } from '../kit/dom.js';

/** `ctx` = the overlay's { onAction, doc, repaint() }. Returns `() => node`. */
export function createReportCard(ctx) {
  let note = '';
  const redraw = () => ctx.repaint?.();
  function copy() {
    Promise.resolve(ctx.onAction?.('tools.report')).then(async answer => {
      if (answer?.ok === false) { note = String(answer.message ?? 'The report could not be made.'); return; }
      const clip = (ctx.doc?.defaultView ?? globalThis).navigator?.clipboard;
      try { await clip.writeText(answer.text); note = 'Copied. Paste it into your bug report.'; } catch { note = 'Your browser did not allow copying.'; }
    }, error => { note = String(error?.message ?? error); }).finally(redraw);
  }
  return () => h('div', { class: 'sgrp', dataset: { card: 'diagnostics' } }, h('div', { class: 'gt' }, 'Bug report'),
    h('div', { class: 'srow', dataset: { key: 'tools.report' } },
      h('span', { class: 'lb' }, h('b', 'Report'), h('small', note || 'Versions, packs, problems; copy it into a bug report')),
      h('span', { class: 'ctl' }, h('button', { type: 'button', class: 'btn2', onClick: copy }, 'Copy report'))));
}
