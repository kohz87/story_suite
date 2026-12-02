// Opens this chat's trackers in the edit window: where Settings › Packs and trackers sends the reader to edit one or to add one from a template.
import { openEditWindow } from '../kit/edit-window.js';
import { trackersView } from '../tabs/story/trackers.js';
import { leaveTrackerIntent } from '../tabs/story/tracker-intent.js';

/**
 * `where` = { edit: id } or { template: true }; `ctx` = { port, doc, backStack }.
 * A change made in the window draws the list again. Returns the window, or null when the chat has no story view.
 */
export function openTrackersSheet(where, ctx) {
  const { port } = ctx;
  const story = port.view('story');
  if (!story) return null;
  leaveTrackerIntent(where);
  const sheet = openEditWindow(ctx, { id: 'trackers', title: 'Trackers', save: null });
  const inner = { ...ctx, command: (type, payload) => port.command(type, payload), refresh: () => draw(port.view('story') ?? story) };
  const draw = next => sheet.body.replaceChildren(trackersView(next, inner));
  draw(story);
  return sheet;
}
