// Small shared helpers of the skills module: a plain-record test, and the cleaner every skill word goes through (plain text, one line,
// cut to a length). Pure.

/** A plain object: not null, not an array. */
export const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Plain text: NFC, no format characters, runs of white space made one space, trimmed, and cut to `max` characters. */
export const cleanText = (value, max) => String(value ?? '').normalize('NFC').replace(/\p{Cf}+/gu, '').replace(/\s+/gu, ' ').trim().slice(0, max);
