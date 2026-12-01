// A name as it is compared: NFKC, lower case, spaces and hyphens gone ("Iron-Breath" = "iron breath").

export const fold = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[\s\-‐‑–—]+/gu, '');
