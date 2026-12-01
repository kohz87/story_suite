// Where the checks module keeps its numbers: the first module whose settings hold them (the checks module's own, else Story Director's).

const HOLDERS = ['checks', 'story-director'];

/** → { module, values } for the checks numbers, or null when no module holds them. `settings(id)` is the engine's per-module settings. */
export function checkValuesOf(settings) {
  for (const module of HOLDERS) {
    let values = null;
    try { values = settings?.(module) ?? null; } catch { values = null; }
    if (Number.isFinite(values?.dcEasy)) return { module, values };
  }
  return null;
}
