// The reply of a person's last stored change: the highest message index among their memory stamps, field-change stamps and meter rows.
export function lastStamped(dossier, meters) {
  const all = [
    ...Object.values(dossier?.memoryStamps ?? {}).map(stamp => stamp.m),
    ...Object.values(dossier?.fieldChangeMessages ?? {}),
    ...(meters?.recent ?? []).map(row => row.n),
  ].filter(n => Number.isInteger(n) && n >= 0);
  return all.length ? Math.max(...all) : undefined;
}
