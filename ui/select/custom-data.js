// The Packs page's "Custom data" card: this chat's data-module trackers, each with its on/off switch for this chat, and the actions that apply.

const text = value => String(value ?? '').trim();

/**
 * `items`: this chat's trackers (`{ id, name, desc, from, on, source: 'pack' | 'own', blocked?, packUpdated? }`; `blocked` true when it cannot be switched
 * on now, `migrateTo` the newer version's number, `packUpdated` true when the pack that brings it has a newer version it can be migrated to). `cap`: the most trackers a chat keeps.
 * → `{ rows: [{ id, name, desc, from, on, locked, own, canMigrate, migrateTo, canEdit }], count (those in use), cap, canAdd }`. A tracker in use is `locked`: the engine
 * has no way to switch one off. `canEdit` is true for the chat's own trackers in use (a pack's tracker is changed by its pack); `canAdd` is false at the cap.
 */
export function selectCustomData(items, cap = 0) {
  const list = (Array.isArray(items) ? items : []).filter(item => item && typeof item === 'object');
  const rows = list.map(item => {
    const own = item.source === 'own';
    const on = item.on === true;
    return {
      id: text(item.id),
      name: text(item.name) || text(item.id),
      desc: text(item.desc),
      from: text(item.from) || (own ? 'your own' : ''),
      on,
      locked: on || item.blocked === true,
      own,
      canMigrate: !own && on && item.packUpdated === true,
      migrateTo: text(item.migrateTo),
      canEdit: own && on,
    };
  });
  const limit = Number.isFinite(cap) && cap > 0 ? cap : 0;
  const count = rows.filter(row => row.on).length;
  return { rows, count, cap: limit, canAdd: count < limit };
}
