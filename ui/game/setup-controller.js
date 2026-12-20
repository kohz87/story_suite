// Holds the Setup pages' state for the game screen (Settings, Diagnostics, Packs): which page is open, the chosen category, the search, Explain,
// and the redraw after a write. It draws only the page bodies; the game screen's frame draws the sidebar and the phone's lists.
import { createPages } from '../settings/page.js';
import { createPacksPage } from '../settings/packs-page.js';
import { createDiagnosticsPage } from '../settings/diagnostics-tools.js';
import { searchRows, renderSearchResults } from '../settings/search.js';
import { renderCategoryNav } from '../settings/category-nav.js';
import { settingsCategories, featureSections, storyPageSections, placeId } from '../select/settings-nav.js';

const EXPLAIN_KEY = 'settings.explain';
// A setting whose key matches this turns a module (and its page) on or off: the category list is read again after it.
const modulesKey = key => /^modules\.|^plugin\.[^.]+\.replaces\./.test(String(key ?? ''));

// The settings view without its slow parts: the rows and switches alone (ui/select/build.js).
const ROWS = Object.freeze({ sent: false, costs: false });
const hasUse = rows => (rows ?? []).some(row => row.use);
const unread = row => Boolean(row.use) && String(row.use.text).startsWith('—');   // (not read yet, or a read that failed: a dash)

/**
 * Options: `snapshot()` (the settings view-model with the device switches, read when the controller is made), `view(name, args)` (reads a fresh view-model),
 * `actions` ({ onChange(key, value, row), onAction(key, value, row) }: the writes, from settings/setup-actions.js), `prefs` (getFold/setFold for Explain),
 * `narrow()` (the phone layout is on: Settings is a list of categories first), `repaint()` (the open page must be drawn again),
 * `renderSection(section, ctx)` (the host's own body for a section, or null), `doc`, `backStack`.
 *
 * Returns { state(), open(id) → bool, pick(categoryId), setQuery(text), setExplain(on), back(editor?) → bool, sync(key), nodes() → node[] }:
 * - `open(id)` picks a Setup page ('settings', 'diagnostics', 'packs', or an older id such as 'tools'); on the phone Settings opens its category list.
 * - `back(editor)` takes one step: an open editor (`editor` = the element with data-dismiss, clicked first) is closed, then the search, then a category
 *   page to its list. It returns true when nothing is left to step back from (the caller then leaves Setup).
 * - `sync(key)` is called after a write: it reads the pages again and calls `repaint()` only when a row or a category really moved, so a field
 *   being typed in is not rebuilt for an unrelated write.
 */
export function createSetupController(options = {}) {
  const { snapshot = () => ({}), view = () => null, actions = {}, prefs = null, narrow = () => false, repaint = () => {}, wrote = () => {}, renderSection = null, doc = null, backStack = null } = options;
  const settings = snapshot() ?? {};
  let sections = settings.sections ?? [];
  let categories = settingsCategories(sections);
  let top = 'settings';                      // 'settings' | 'diagnostics' | 'packs'
  let current = categories.some(c => c.id === 'suite') ? 'suite' : categories[0]?.id ?? null;
  let query = '';
  let mode = 'page';                         // 'list' (phone: the category list) | 'page'
  let explain = prefs?.getFold?.(EXPLAIN_KEY, false) === true;

  // Writes from the pages: the write, then the rows it may have moved.
  const after = (answer, key) => {
    wrote();
    const read = () => { wrote(); if (!modulesKey(key)) refreshRows(key); else { pages.reread(); refreshSections(); } };
    if (typeof answer?.then === 'function') answer.then(read, () => {}); else read();
    return answer;
  };
  const ctx = {
    doc, settings, backStack, view,
    onChange: (key, ...rest) => after(actions.onChange?.(key, ...rest), key),
    onAction: (key, ...rest) => after(actions.onAction?.(key, ...rest), key),
    go: id => { if (show(id)) repaint(); },
    has: id => ['settings', 'diagnostics', 'packs'].includes(placeId(id)) || categories.some(c => c.id === placeId(id)),
    repaint: () => repaint(),
  };
  const pages = createPages(settings, { ...ctx, repaint: () => repaint(), back: () => { mode = 'list'; query = ''; repaint(); } });
  ctx.body = section => pages.body(section);
  const packsPage = createPacksPage(settings, ctx);
  const diagnostics = createDiagnosticsPage(settings, ctx);

  const pick = id => { current = id; mode = 'page'; query = ''; if (top !== 'settings') { top = 'settings'; diagnostics.close(); } };
  // The one place a Setup page or category is named: the frame's picks, the links on the pages and the Help answers all come here.
  function show(id) {
    const to = placeId(id);
    if (!ctx.has(to)) return false;
    query = '';
    if (to === 'diagnostics' || to === 'packs') { top = to; diagnostics.close(); mode = 'page'; return true; }
    top = 'settings';
    if (to === 'settings') mode = narrow() ? 'list' : 'page';
    else { current = to; mode = 'page'; }
    return true;
  }

  function refreshSections() {
    const fresh = view('settings', ROWS)?.sections;
    if (!Array.isArray(fresh) || fresh.map(s => s.id).join() === sections.map(s => s.id).join()) return;
    sections = fresh.map(s => sections.find(old => old.id === s.id) ?? s);
    categories = settingsCategories(sections);
    if (!categories.some(c => c.id === current)) current = categories[0]?.id ?? null;
    repaint();
  }

  // (a search hit's write: the pages' rows are read again, and drawn when the search is left)
  function refreshRows(key) {
    if (top !== 'settings') return;
    if (query !== '') {
      const now = settingsCategories(view('settings', usesKnown() ? { costs: false } : ROWS)?.sections ?? []);
      for (const category of categories) category.section.rows = now.find(c => c.id === category.id)?.section.rows ?? category.section.rows;
      return;
    }
    const category = categories.find(c => c.id === current);
    const read = category && view('settings', hasUse(category.section.rows) ? { costs: false } : ROWS)?.sections;
    const fresh = read && settingsCategories(read).find(c => c.id === current)?.section;
    const others = rows => JSON.stringify((rows ?? []).filter(r => r.key !== key));
    if (!fresh) return;
    if (others(fresh.rows) === others(category.section.rows)) {
      // (only the written row changed: it draws itself, but the held row takes its new value, so the page drawn again later, say after People and back, shows what was stored)
      const written = fresh.rows.find(r => r.key === key);
      if (written) category.section.rows = category.section.rows.map(r => (r.key === key ? written : r));
      return;
    }
    // (in place: the Packs page writes a new pick's suite rows into the same section object, so the pages and this controller keep one copy)
    category.section.rows = fresh.rows;
    repaint();
  }

  // The Budgets rows tell how much of each limit the last reply used; the rows were read without it (it builds the whole next prompt), so it is read when such a row shows, and again at the next draw while a figure is missing.
  const usesKnown = () => !categories.some(c => c.section.rows?.some(unread));
  function readUses() {
    const now = settingsCategories(view('settings', { costs: false })?.sections ?? []);
    for (const category of categories.filter(c => hasUse(c.section.rows))) {
      const fresh = now.find(c => c.id === category.id)?.section.rows ?? [];
      category.section.rows = category.section.rows.map(row => { const read = fresh.find(r => r.key === row.key); return row.use && read?.use ? { ...row, use: read.use } : row; });
    }
  }

  function searchPage() {
    const now = view('settings', ROWS);
    const features = featureSections(now?.modules ?? settings.modules, categories.find(c => c.id === 'suite')?.name ?? '');
    const looked = () => [...categories.map(c => ({ ...c.section, name: c.name })), ...storyPageSections(now?.sections ?? sections), ...features];
    const found = () => searchRows(looked(), query);
    let hits = found();
    if (hits.some(hit => unread(hit.row))) { readUses(); hits = found(); }
    return renderSearchResults(hits, query, ctx);
  }

  return {
    state: () => ({ top, current, query, explain, mode, categories }),
    open: id => show(id),
    pick,
    setQuery(text) {
      query = String(text ?? '').trim();
      if (query) top = 'settings';
    },
    setExplain(on) {
      explain = on === true;
      prefs?.setFold?.(EXPLAIN_KEY, explain);
    },
    back(editor = null) {
      if (editor) { editor.click?.(); return false; }
      if (query !== '') { query = ''; return false; }
      if (top === 'settings' && mode === 'page' && narrow()) { mode = 'list'; return false; }
      return true;
    },
    sync: key => after(undefined, key),
    nodes() {
      if (query !== '') return [searchPage()];
      if (top === 'diagnostics') return diagnostics.body();
      if (top === 'packs') return packsPage();
      if (mode === 'list') return [renderCategoryNav(categories, { current: null, onPick: id => { pick(id); repaint(); } })];
      const category = categories.find(c => c.id === current);
      if (!category) return [];
      if (category.section.rows?.some(unread)) readUses();
      return pages.page(category.section, () => (renderSection ? renderSection(category.section, ctx) : null), category);
    },
  };
}
