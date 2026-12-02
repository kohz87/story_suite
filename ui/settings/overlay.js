// Runs the Settings overlay (the game screen's Setup pages): which page is open, the settings search, the redraw after a change, and its back-stack entry.
import { h, clear } from '../kit/dom.js';
import { createGameFrame } from './game-frame.js';
import { createPages } from './page.js';
import { createPacksPage } from './packs-page.js';
import { createDiagnosticsPage } from './diagnostics-tools.js';
import { searchRows, renderSearchResults } from './search.js';
import { tabTrap } from '../kit/trap.js';
import { settingsCategories, featureSections, placeId } from '../select/settings-nav.js';

const EXPLAIN_KEY = 'settings.explain';

/**
 * Creates the Settings overlay over a `settings` view-model.
 * Options: `doc`, `host`, `settings`, `backStack`, `subtitle`,
 * `onPlay(id)` (a Play page picked in the left column: the host shows the game screen on it), `renderSection(section, ctx)` (returns the body nodes, or null for the default rows; `ctx.body(section)` gives the default body, the page adds heading and resets), `onChange(key, value, row)`,
 * `onAction(key, label, row)`, `onView(name, args)`, `onClose`, `prefs` (the Explain switch is kept per device: getFold/setFold). Returns `{ el, open(id?), close(), show(id), setQuery(text), isOpen, destroy }`;
 * an id is a category ('suite', 'people', …), 'diagnostics' or 'packs' (the older 'start', 'director' and 'tools' still open their new places).
 */
export function createSettingsOverlay(options = {}) {
  const { doc = globalThis.document, host = doc.body, settings = {}, backStack = null, prefs = null } = options;
  const subtitle = settings.subtitle ?? options.subtitle ?? '';
  const { renderSection = null, onClose, onView = null } = options;
  let sections = settings.sections ?? [];
  let categories = settingsCategories(sections);
  // A module switch, a preset or Reset to Standard can turn a page's module on or off (the RPG page goes with the RPG): the category list is read again after them.
  // (so does a plug-in page's "Instead of this plug-in" switch: it turns the plug-in off and the RPG page on.)
  const modulesKey = key => /^modules\.|^plugin\.[^.]+\.replaces\./.test(String(key ?? ''));
  // Any other change re-reads the open page, which redraws only when another row moved with it (a Portraits style brings its own text).
  const after = (answer, key) => {
    // (a search hit's switch writes outside the pages, which hold their own copy of the switches)
    const read = () => { if (!modulesKey(key)) return refreshRows(key); pages.reread(); return refreshSections(); };
    if (typeof answer?.then === 'function') answer.then(read, () => {}); else read();
    return answer;
  };
  const onChange = (key, ...rest) => after(options.onChange?.(key, ...rest), key);
  const onAction = (key, ...rest) => after(options.onAction?.(key, ...rest), key);
  const has = id => ['diagnostics', 'packs'].includes(placeId(id)) || categories.some(c => c.id === placeId(id));
  const ctx = { doc, settings, onChange, onAction, view: onView, backStack, go: id => show(id), has };

  const firstCategory = () => (categories.some(c => c.id === 'suite') ? 'suite' : categories[0]?.id ?? null);
  let top = 'settings';
  let current = firstCategory();
  let query = '';
  let page = 'home';
  let explain = prefs?.getFold?.(EXPLAIN_KEY, false) === true;
  let isOpen = false;
  let release = null;
  let destroyed = false;
  let opener = null;   // what had the focus before Settings opened: it gets it back on close
  let stilled = [];    // what Settings made inert behind it (nothing that was inert already)

  const toTop = () => { frame.scroller.scrollTop = 0; };
  const frame = createGameFrame(subtitle, {
    play: id => options.onPlay?.(id),
    top: id => { top = id; query = ''; diagnostics.close(); page = id === 'settings' ? 'list' : 'page'; paint(); toTop(); },
    category: id => { page = 'page'; show(id); },
    query: text => { query = text.trim(); if (query) top = 'settings'; paint(); },
    explain: on => { explain = on; prefs?.setFold?.(EXPLAIN_KEY, on); paint(); },
    back: () => { if (!back()) return; page = 'home'; paint(); },
    close: () => close(),
  });
  const el = h('div', { class: 'sov', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Story Suite settings', hidden: true },
    h('div', { class: 'glass' }, frame.parts));
  host.appendChild(el);
  // Settings is a modal window: Tab stays inside it, the page behind is inert while it is open, and the × takes the focus (the suite's own sheets work the same way).
  el.addEventListener('keydown', tabTrap(el, { doc, isOn: () => isOpen }));
  const stillBehind = () => { stilled = [...(host.children ?? [])].filter(n => n !== el && !n.hasAttribute?.('inert')); for (const n of stilled) n.setAttribute('inert', ''); };
  const wakeBehind = () => { for (const n of stilled) n.removeAttribute('inert'); stilled = []; };

  const repaint = () => paint();   // (a section that draws its own answer, like the People roster's Re-read note, asks for another draw)
  const pages = createPages(settings, { ...ctx, repaint, back: () => { page = 'list'; query = ''; paint(); toTop(); } });
  ctx.body = section => pages.body(section);
  ctx.repaint = repaint;
  const packsPage = createPacksPage(settings, ctx);
  const diagnostics = createDiagnosticsPage(settings, ctx);

  // The words beside each page on the phone's home list.
  function hints() {
    const sent = settings.packs?.rows?.find(row => row.inUse);
    let notes = 0;
    try { notes = onView?.('diagnostics')?.needs?.count ?? 0; } catch { notes = 0; }
    return { settings: 'prompts, card, rules', diagnostics: notes ? `${notes} note${notes === 1 ? '' : 's'}` : '', packs: sent ? `${sent.name} ${sent.version}`.trim() : '' };
  }

  function searchPage() {
    const looked = [...categories.map(c => ({ ...c.section, name: c.name })), ...featureSections(onView?.('settings')?.modules ?? settings.modules, categories.find(c => c.id === 'suite')?.name ?? '')];
    return renderSearchResults(searchRows(looked, query), query, ctx);
  }

  function pageNodes() {
    if (query !== '') return [searchPage()];
    if (top === 'diagnostics') return diagnostics.body();
    if (top === 'packs') return packsPage();
    const category = categories.find(c => c.id === current);
    if (!category) return [];
    return pages.page(category.section, renderSection ? renderSection(category.section, ctx) : null, category);
  }

  function paint() {
    clear(frame.main);
    if (explain) el.setAttribute('data-explain', ''); else el.removeAttribute('data-explain');
    frame.draw({ top, page, current, categories, query, explain, hints: page === 'home' && isOpen ? hints() : {} });
    for (const node of pageNodes()) if (node) frame.main.appendChild(node);
  }

  // The categories the host lists now: one that came back is added, one that went is taken out of the lists and search (the open page moves to the suite's).
  function refreshSections() {
    const fresh = onView?.('settings')?.sections;
    if (!Array.isArray(fresh) || fresh.map(s => s.id).join() === sections.map(s => s.id).join()) return;
    sections = fresh.map(s => sections.find(old => old.id === s.id) ?? s);
    categories = settingsCategories(sections);
    if (!categories.some(c => c.id === current)) current = firstCategory();
    paint();
  }

  function refreshRows(key) {
    if (top !== 'settings') return;
    // A write from a search hit: every page's rows are read again, and drawn when the search is left (no redraw now: the box keeps the focus).
    if (query !== '') {
      const now = settingsCategories(onView?.('settings')?.sections ?? []);
      for (const category of categories) category.section.rows = now.find(c => c.id === category.id)?.section.rows ?? category.section.rows;
      return;
    }
    const category = categories.find(c => c.id === current);
    const read = category && onView?.('settings')?.sections;
    const fresh = read && settingsCategories(read).find(c => c.id === current)?.section;
    const others = rows => JSON.stringify((rows ?? []).filter(r => r.key !== key));
    if (!fresh || others(fresh.rows) === others(category.section.rows)) return;
    // (in place: the Packs page writes a new pick's suite rows into the same section object, so the overlay and the page keep one copy)
    category.section.rows = fresh.rows;
    paint();
  }

  // Another page (a side or list pick, a link on a page) opens at its top: the page scroller kept the last page's place.
  function show(id) {
    const to = placeId(id);
    if (!has(to)) return false;
    if (to === 'diagnostics' || to === 'packs') { top = to; diagnostics.close(); } else { top = 'settings'; current = to; }
    query = '';
    paint();
    toTop();
    return true;
  }

  // One step back: an open editor or tool first, then a category to the list, a page to the home list; true when there is nothing left to step back from.
  function back() {
    // An editor that is open on the page (Prompts and card, a block opened with Edit) closes first: Escape does not take the whole window with it.
    const editor = frame.main.querySelector?.('[data-dismiss]');
    if (editor) { editor.click(); return false; }
    if (page === 'home' && query === '') return true;
    if (query !== '') query = '';
    else page = page === 'page' && top === 'settings' ? 'list' : 'home';
    paint();
    toTop();
    return false;
  }

  function open(id) {
    if (destroyed) return false;
    // ('list' is the phone's Settings categories list: the game screen's Settings row goes straight to it, not to a second home list)
    const picked = id && id !== 'list' ? show(id) : false;
    if (isOpen) return false;
    isOpen = true;
    if (id === 'list') top = 'settings';
    page = picked ? 'page' : id === 'list' ? 'list' : 'home';
    paint();
    opener = doc.activeElement ?? null;
    el.removeAttribute('hidden');
    stillBehind();
    frame.closeBtn.focus?.();
    if (backStack) release = backStack.push({ id: 'settings', layer: 'settings', close: () => (back() ? close(true) : false) });
    return true;
  }

  function close(fromStack = false) {
    if (destroyed || !isOpen) return false;
    isOpen = false;
    el.setAttribute('hidden', '');
    wakeBehind();
    // (onClose first: it shows the game screen again, whose button the focus goes back to)
    if (typeof onClose === 'function') onClose();
    const active = doc.activeElement ?? null;
    // (focus goes back to the opener only when it was in Settings or nowhere: a window opened over it keeps it)
    if (!active || active === doc.body || el.contains?.(active) === true) opener?.focus?.();
    opener = null;
    if (release && !fromStack) release();
    release = null;
    return true;
  }

  paint();
  return {
    el,
    open,
    close: () => close(),
    show,
    setQuery(text) { query = String(text ?? '').trim(); if (query) { top = 'settings'; page = 'page'; } paint(); },
    isOpen: () => isOpen,
    destroy() { if (destroyed) return; if (isOpen) close(); destroyed = true; el.remove(); },
  };
}
