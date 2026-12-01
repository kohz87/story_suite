// The Packs page's "Custom data" card: the data-module trackers this chat keeps, each with its on/off switch for this chat, and the actions that apply.

const text = value => String(value ?? '').trim();

/**
 * `items`: this chat's trackers (`{ id, name, desc, on, source: 'pack' | 'own', packId?, packUpdated? }`; `packUpdated` true when the pack that
 * brings it has a newer version, so it can be migrated). `cap`: the most trackers a chat keeps.
 * → `{ rows: [{ id, name, desc, on, own, canMigrate, canEdit }], count, cap, canAdd }`. `canEdit` is true for the chat's own trackers only
 * (a pack's tracker is edited by its own pack); `canAdd` is false at the cap.
 */
export function selectCustomData(items, cap = 0) {
  const list = (Array.isArray(items) ? items : []).filter(item => item && typeof item === 'object');
  const rows = list.map(item => {
    const own = item.source === 'own';
    return {
      id: text(item.id),
      name: text(item.name) || text(item.id),
      desc: text(item.desc),
      on: item.on === true,
      own,
      canMigrate: !own && item.packUpdated === true,
      canEdit: own,
    };
  });
  const limit = Number.isFinite(cap) && cap > 0 ? cap : 0;
  return { rows, count: rows.length, cap: limit, canAdd: rows.length < limit };
}
