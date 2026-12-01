// Opens this chat's trackers in a bottom sheet: where Settings › Packs and trackers sends the reader to edit one or to add one from a template.
import { openSheet } from '../kit/sheet.js';
import { trackersView } from '../tabs/story/trackers.js';
import { leaveTrackerIntent } from '../tabs/story/tracker-intent.js';

/**
 * `where` = { edit: id } or { template: true }; `ctx` = { port, doc, backStack } and `ctx.host` (the sheet's frame).
 * A change made in the sheet draws the list again. Returns the sheet, or null when the chat has no story view.
 */
export function openTrackersSheet(where, ctx) {
  const { port } = ctx;
  const story = port.view('story');
  if (!story) return null;
  leaveTrackerIntent(where);
  const sheet = openSheet(ctx, { id: 'trackers', label: 'Trackers' });
  const inner = { ...ctx, command: (type, payload) => port.command(type, payload), refresh: () => draw(port.view('story') ?? story) };
  const draw = next => sheet.body.replaceChildren(trackersView(next, inner));
  draw(story);
  return sheet;
}
