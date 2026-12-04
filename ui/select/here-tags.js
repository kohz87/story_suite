// Reads a person's condition tags for the Here portrait: those with a label, in the stored order.

/** Tags as { id, label, tone } in the stored order (the first two show, the rest wait behind "+N"). Tags without a label are dropped. */
export function conditionTags(tags = []) {
  return (Array.isArray(tags) ? tags : [])
    .filter(tag => tag && typeof tag.label === 'string' && tag.label.trim())
    .map(tag => ({ id: String(tag.id ?? tag.label), label: tag.label.trim(), tone: tag.tone ?? null }));
}
