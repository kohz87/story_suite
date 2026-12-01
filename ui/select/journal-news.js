// The News rows of the Journal: the world's news items not gone stale, in the world's own order, and the words for how each was heard.

/** News rows as { id, title, when, state }; `when` is the last heard stamp's day (or '' when never heard). */
export function newsRows(news = []) {
  return (Array.isArray(news) ? news : [])
    .filter(item => item && item.stale !== true && typeof item.title === 'string')
    .map(item => {
      const heard = Array.isArray(item.heard) ? item.heard : [];
      return { id: String(item.id ?? item.title), title: item.title, when: String(heard[heard.length - 1]?.when ?? ''), state: item.state ?? null };
    });
}

/** Words when and from whom an event was last heard, e.g. "last news: heard in Bluewatch, this morning · from Oyla". */
export function heardLine(heard = []) {
  if (!heard.length) return '';
  const last = heard[heard.length - 1];
  // A world rumour says "rumour" first; its source word would say it twice.
  const source = last.how === 'rumour' && last.from === 'rumour' ? '' : ` · ${last.from ? `from ${last.from}` : 'you were there'}`;
  // A stamp with no place or no date leaves that part out (no "heard , CY 611").
  const where = [last.where, last.when].map(part => String(part ?? '').trim()).filter(Boolean).join(', ');
  return `${last.how ? `${last.how} · ` : ''}${heard.length > 1 ? 'last news: ' : ''}heard${where ? ` ${where}` : ''}${source}`;
}
