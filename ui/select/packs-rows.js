// The Packs page's rows: one row per installed pack, with its name and version, kind, size, and whether it is up to date or an update is ready.

const KIND = { world: 'world', game: 'game rules', addon: 'add-on' };

/** Bytes as a short size for the reader: "512 B", "48 KB", "1.2 MB"; '—' when the size is not known. */
export function sizeText(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const text = value => String(value ?? '').trim();

/**
 * `rows`: the installed packs (packs.list rows: id, name, version, kind, addOn, enabled, problem; optional `bytes` (the stored size) and
 * `update` ({ version } when a newer copy is ready to re-import)). → `[{ id, name, version, kind, size, status, on, problem }]` in the list's order.
 * `status` is 'update ready' or 'up to date'; `kind` is 'world', 'game rules', 'add-on' or 'pack' (an older pack).
 */
export function selectPackRows(rows) {
  return (Array.isArray(rows) ? rows : []).filter(row => row && typeof row === 'object').map(row => {
    const kind = row.addOn ? 'addon' : text(row.kind);
    const update = row.update && typeof row.update === 'object' ? row.update : null;
    return {
      id: text(row.id),
      name: text(row.name) || text(row.id),
      version: text(row.version),
      kind: KIND[kind] ?? 'pack',
      size: sizeText(row.bytes),
      status: update ? 'update ready' : 'up to date',
      on: row.enabled !== false,
      problem: row.problem ? text(row.problem) : null,
      updateVersion: update ? text(update.version) : null,
    };
  });
}
