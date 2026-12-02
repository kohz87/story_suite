// Which game-screen pages show the budget bar: the Setup pages that hold the budgets (Settings in every category, and Diagnostics), never the PLAY pages.
// Packs is not on the list, so the bar stays off there; the phone home and any unknown page are off too.
const BAR_PAGES = Object.freeze(new Set(['settings', 'diagnostics']));

/** True when the game screen's page id `page` (ui/game/nav-items.js) shows the bar. Edit windows are the caller's business (they hide it while open). */
export function showsBudgetBar(page) {
  return BAR_PAGES.has(page);
}
