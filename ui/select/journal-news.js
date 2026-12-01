// The News rows of the Journal: the world's news items not gone stale, newest heard first, each with the day it was last heard.

/** News rows as { id, title, when, state }; `when` is the last heard stamp's day (or '' when never heard). */
export function newsRows(news = []) {
  return (Array.isArray(news) ? news : [])
    .filter(item => item && item.stale !== true && typeof item.title === 'string')
    .map(item => {
      const heard = Array.isArray(item.heard) ? item.heard : [];
      return { id: String(item.id ?? item.title), title: item.title, when: String(heard[heard.length - 1]?.when ?? ''), state: item.state ?? null };
    });
}
