// Composes one Settings category page: the module card of a plug-in's own page, the special body, the setting boxes and the reset buttons, inside the category frame.
import { h } from '../kit/dom.js';
import { renderGroups } from './fields.js';
import { renderStart, renderModuleCard } from './modules.js';
import { renderConnections } from './connections.js';
import { greyOut } from './off-grey.js';
import { createPromptsCard } from './prompts-category.js';
import { createReportCard } from './report-card.js';
import { renderDeveloper } from './developer.js';
import { createHelpPage } from './help.js';
import { renderCategoryPage } from './category-page.js';
import { placeId } from '../select/settings-nav.js';

/**
 * Creates the page builder over a settings view-model. ctx = { onChange, onAction, go(id), repaint(), back?() }.
 * Keeps the local state the pages need (scope, opened module cards, tested connections, the prompt editor, the developer switch).
 * Returns `{ page(section, custom, category), body(section), reread() }`: `custom` is the host's own body nodes for the section (or null for `body`); `category` = { id, name }
 * names the page when it differs from the section (settings-nav.js); `reread` reads the module switches again after a write made outside the pages (a search hit).
 */
export function createPages(settings, ctx) {
  const chat = /^this chat: (.+?) ·/.exec(settings.subtitle ?? '')?.[1] ?? null;
  const modules = structuredClone(settings.modules ?? { scope: 'chat', chat: {}, newChats: {}, preset: null, presets: [], defs: [] });
  const connections = settings.connections ?? [];
  const openMods = {};
  const tested = new Set();
  const failed = new Map();
  let developer = settings.developer === true;
  const redraw = () => ctx.repaint();
  const helpBody = createHelpPage(ctx);
  const promptsBody = createPromptsCard(ctx);
  const reportCard = createReportCard(ctx);
  const developerCards = () => renderDeveloper({ on: developer }, { onChange: (key, value) => { developer = Boolean(value); ctx.onChange?.(key, value); }, repaint: redraw });

  const cardState = () => ({
    modules, chat, defs: modules.defs, set: modules[modules.scope], scope: modules.scope, openMods, go: ctx.go, has: ctx.has,
    change(id, key, value) {
      const m = modules[modules.scope][id];
      if (key === null) m.on = value; else { m.subs[key] = value; modules.preset = null; }
      const answer = ctx.onChange?.(`modules.${modules.scope}.${id}${key === null ? '' : `.${key}`}`, value);
      if (typeof answer?.then === 'function') redraw();
      reread(answer);
    },
    toggleOpen(id) { openMods[id] = !openMods[id]; redraw(); },
    setScope(scope) { modules.scope = scope; redraw(); },
    setPreset(id) { modules.preset = id; run('modules.preset', id); },
  });

  // One tiny call on the card's connection. The host's answer ({ ok, seconds } or { ok: false, message }) is shown on the card;
  // a host that answers at once (or not at all) counts as answered.
  function testConnection(id) {
    tested.delete(id); failed.delete(id);
    const settle = answer => {
      if (answer?.ok === false) failed.set(id, String(answer.message ?? 'no answer'));
      else {
        tested.add(id);
        const c = connections.find(x => x.id === id);
        if (c && Number.isFinite(answer?.seconds)) c.testSeconds = answer.seconds;
      }
      redraw();
    };
    const answer = ctx.onAction?.('models.test', id);
    if (typeof answer?.then !== 'function') return settle(answer);
    answer.then(settle, error => { failed.set(id, String(error?.message ?? error)); redraw(); });
  }

  function special(section) {
    if (section.special === 'start') return renderStart(cardState());
    if (section.special === 'models') {
      return renderConnections({ connections, tested, failed, test: testConnection, pick: (id, value) => { tested.delete(id); failed.delete(id); const c = connections.find(x => x.id === id); if (c) c.value = value; ctx.onChange?.(`models.${id}`, value); redraw(); } });
    }
    if (section.special === 'prompts') return promptsBody();
    if (section.special === 'help') return [...helpBody(), reportCard()];
    return section.id === 'addons' ? developerCards() : [];
  }

  // "Reset to Standard", a preset and a card switch change the switches in the store, so the open page reads them again (the host's answer: the switches, the preset, the cards' and presets' token figures) and draws at once; with no host answer it only draws.
  // (`costs`: the token figures, slow to count, are read only for a page that shows them; the next prompt is not needed here)
  const readModules = (costs = true) => { const fresh = ctx.view?.('settings', { sent: false, ...(costs ? {} : { costs: false }) })?.modules; if (fresh) { modules.chat = structuredClone(fresh.chat ?? modules.chat); modules.preset = fresh.preset ?? null; modules.defs = structuredClone(fresh.defs ?? modules.defs); modules.presets = structuredClone(fresh.presets ?? modules.presets); } };
  const afterReset = answer => { readModules(); redraw(); return answer; };
  const reread = answer => (typeof answer?.then === 'function' ? answer.then(afterReset, error => afterReset({ ok: false, message: String(error?.message ?? error) })) : afterReset(answer));
  const run = (key, label) => {
    const answer = ctx.onAction?.(key, label);
    return key === 'modules.reset' || key === 'modules.preset' ? reread(answer) : answer;
  };
  const reset = (label, key) => h('button', { type: 'button', class: 'btn2', style: { 'align-self': 'flex-start' }, onClick: () => run(key, label) }, label);

  // A plug-in module's own page keeps its card (its master switch); the built-in modules' switches are all under What the suite tracks.
  const cardOf = section => (String(section.id).startsWith('plugin-') ? modules.defs.find(m => m.section === section.id) : null);

  /** The section's own body: a plug-in page's module card, the special area (the suite's switches, connections, prompts, help) and the setting boxes. */
  function body(section) {
    const def = cardOf(section);
    const own = section.id === 'addons' ? [...renderGroups(section.rows, ctx), ...special(section)] : [...special(section), ...(section.id === 'start' ? [] : renderGroups(section.rows, ctx))];
    return [def && renderModuleCard(def, cardState(), false), ...own].filter(Boolean);
  }

  // How many settings a category holds, for its heading: its rows, with the suite's feature switches and preset, and the three connections.
  function countOf(section) {
    const rows = (section.rows ?? []).length;
    if (section.special === 'start') return rows + modules.defs.reduce((n, d) => n + d.subs.length, 0) + 1;
    if (section.special === 'models') return rows + connections.length;
    return rows;
  }

  // The section drawn last: moving to another page reads the switches again, so a write on another page (the plug-in's "Instead of this
  // plug-in", a cascade by `replaces`) shows here; a redraw of the same page keeps what it holds (Reset reads them itself).
  let lastSection = null;
  function page(section, custom, category = section) {
    const figures = section.id === 'start' || Boolean(cardOf(section));
    if (section.id !== lastSection && (lastSection !== null || (figures && settings.costs === false))) readModules(figures);   // (`costs: false`: the snapshot came without the figures)
    lastSection = section.id;
    // (Story Director's page is `director` in its card and Cast and names here)
    const def = modules.defs.find(m => placeId(m.section) === section.id);
    const isStart = section.id === 'start';
    const own = typeof custom === 'function' ? custom() : custom;   // (drawn now: after the read above)
    const drawn = (own == null ? body(section) : [own].flat()).filter(Boolean);
    const off = def && !isStart && modules[modules.scope]?.[def.id]?.on === false;
    const content = off ? greyOut(drawn, def.name, cardOf(section) ? 'above' : undefined) : drawn;
    const tail = [];
    // A plug-in's page has no reset (nothing stores its defaults).
    if (!isStart && !cardOf(section) && !String(section.id).startsWith('plugin-') && (section.rows ?? []).some(r => r.type !== 'info' && r.type !== 'btn')) tail.push(reset(`Reset ${category.name} to defaults`, 'settings.reset'));
    if (isStart) content.push(...renderGroups(section.rows, ctx), reset('Reset to Standard', 'modules.reset'));
    return [renderCategoryPage({ id: category.id, name: category.name, count: countOf(section) }, ctx, content, tail)];
  }

  return { page, body, reread: () => readModules() };
}
