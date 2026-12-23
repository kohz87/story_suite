// Whether a place's name in a mount's `where` words says where the animal stands ("on Oxbow Court's green", "outside Far Ford"), not the way there, a
// distance from it or a longer name ("the Far Ford road", "two miles north of Far Ford", "Oxbow Mill"). Pure.

// What may stand right before a place's name when a thing is there ("on Oxbow Court's green", "by the east gate of Far Ford"), not "north of" or "near" it …
const AT_NAME = /(?:^|[,;(]|(?<![\p{L}])(?:at|in|on|inside|within|by|beside|behind|under)|(?<![\p{L}])(?:gates?|edge|side|end|walls?|square|yard|market|green|docks?|quays?|stables?|outskirts|middle|cent(?:re|er)|heart|foot|streets?) of)\s*(?:the\s+)?$/iu;
const OUTSIDE = /(?<![\p{L}])outside\s+(?:the\s+)?$/iu;
// … with no distance told before it …
const AFAR = /(?<![\p{L}])(?:hours?|days?|miles?|leagues?|ride|walk|march|far)(?![\p{L}])[^,;]*$/iu;
// … and what after it makes it another name or the way there: "Oxbow Mill", "the Far Ford road".
const OTHER_NAME = /^(?:[\p{L}\p{N}]|[\s-]+(?:\p{Lu}|(?:road|way|trail|track|path|turn|fork|crossroads)(?![\p{L}])))/u;

/** Whether the words before a place's name tell a distance from it: "a day north of", "two miles from". */
export const saidAfar = before => AFAR.test(before);

/** Whether the name at `text.slice(start, end)` is said as the place a thing is at; with `outside`, "outside" it counts too. */
export function saidAt(text, start, end, { outside = false } = {}) {
  const before = text.slice(0, start);
  return (AT_NAME.test(before) || (outside && OUTSIDE.test(before))) && !AFAR.test(before) && !OTHER_NAME.test(text.slice(end));
}
