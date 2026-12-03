// The Diagnostics page's state: the page itself, or the tool it opened (what's sent, the world log, the chat's state), and a blocked part's rebuild entry.
import { h } from '../kit/dom.js';
import { renderDiagnosticsPage } from './diagnostics-page.js';
import { renderProblems } from './problems.js';
import { renderSent } from './sent.js';
import { renderWorldLog } from './world-log.js';
import { createChatState } from './chat-state.js';
import { openInspector } from './inspector.js';
import { selectDiagnostics } from '../select/diagnostics.js';
import { openTimes } from '../runtime/open-timing.js';
import { renderModelCalls } from './model-calls.js';

/**
 * `settings` = the view-model, `ctx` = the overlay's { onAction, view(name), doc, backStack, repaint() }.
 * Returns `{ body() → nodes, close() → true when a tool was open }`. Every part is read from the live engine when it draws (`ctx.view`), else from the snapshot.
 */
export function createDiagnosticsPage(settings, ctx) {
  let open = null;
  const rebuild = { confirming: false, rebuilding: null, error: '' };
  const redraw = () => ctx.repaint?.();
  const chatState = createChatState(ctx);
  const calls = { problemsOnly: false };

  function start(module, read) {
    Object.assign(rebuild, { confirming: false, rebuilding: { module, read }, error: '' });
    redraw();
    Promise.resolve(ctx.onAction?.('tools.rebuild', { module, read }))
      .then(answer => { rebuild.error = answer?.ok === false ? String(answer.message ?? 'It did not start.') : ''; }, error => { rebuild.error = String(error?.message ?? error); })
      .finally(() => { rebuild.rebuilding = null; redraw(); });
  }

  function toolBody(key) {
    if (key === 'sent') {
      const sent = ctx.view?.('sent') ?? settings.sent;
      return sent?.budget ? [renderSent(sent)] : [h('p', { class: 'fine' }, 'There is no chat open, so nothing is sent yet.')];
    }
    if (key === 'worldlog') return renderWorldLog(ctx.view?.('worldlog') ?? null);
    if (key === 'calls') return renderModelCalls(ctx, calls);
    return chatState();
  }

  function act(key) {
    // Receipts by reply is the Inspector's sheet: one reply at a time.
    if (key === 'receipts') return openInspector(ctx);
    open = key;
    redraw();
    return null;
  }
  const close = () => { if (!open) return false; open = null; redraw(); return true; };

  function body() {
    const problems = ctx.view?.('problems') ?? { items: [], rebuild: null };
    const view = ctx.view?.('diagnostics') ?? selectDiagnostics({ problems, sent: ctx.view?.('sent') ?? settings.sent ?? null });
    if (open) {
      const item = view.tools.find(tool => tool.key === open);
      // (data-dismiss: Escape and the back button close the tool before the page)
      return [h('button', { type: 'button', class: 'back', dataset: { dismiss: 'tool' }, onClick: close }, '‹ Diagnostics'), h('h2', item?.label ?? 'Diagnostics'), ...toolBody(open)];
    }
    const block = problems.rebuild
      ? renderProblems({ items: [], rebuild: problems.rebuild }, { ...rebuild, setConfirm: on => { rebuild.confirming = on; redraw(); }, start: read => start(problems.rebuild.module, read) })
      : null;
    const times = openTimes();
    const line = times.length
      ? h('div', { class: 'fine', dataset: { openTimes: '' } }, [h('b', 'Last opens from the card: '), ...times.slice(0, 5).map(t => h('div', `${t.when} · ${t.kind} ${t.total} ms (${[t.before ? `click ${t.before}` : '', ...t.steps.map(([s, ms]) => `${s} ${ms}`)].filter(Boolean).join(' · ')})`))])
      : h('p', { class: 'fine', dataset: { openTimes: '' } }, 'Last opens from the card: none yet. Tap a person in the card\'s Here tab, close it, then come back here.');
    return [line, ...[].concat(renderDiagnosticsPage(view, { act, rebuild: block }))];
  }

  return { body, close };
}
