// Field names and limits of what a pack's region or place makes and lacks.

// `makes`: goods that are plentiful there, so cheap; `lacks`: goods brought in or short, so dear (PACKS.md "What a place makes and lacks").
// On a region they hold for its settlements; on a place they stand in for its region's, both lists together.
export const TRADE_FIELDS = Object.freeze(['makes', 'lacks']);
export const TRADE_LIMITS = Object.freeze({ goods: 8, name: 40 });
