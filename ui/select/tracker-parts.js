// One tracker drawn the way its pack screen lays it out, for the You tab and the Story page: its `story-block.fields` nodes become parts.
// A map of numbers is rows with a bar from the 0 line in the middle (green above 0 and red below, as the mock draws Standing and Fame alike);
// a record with `tiles` is tiles; any other record is label and value lines (a bar for a number with a maximum); a record whose `when` field
// is false is its `empty` line. A chat block with no screen shows its own fields that way. Pure.

const FIELDS = 'story-block.fields';
const TONES = new Set(['good', 'warn', 'bad', 'accent', 'neutral']);
const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' ? value.trim() : '');
const round = n => Math.round(n * 10) / 10;

/** The fields nodes of a layout, depth first. */
export function fieldsNodes(node, out = []) {
  if (!isRec(node)) return out;
  if (node.type === FIELDS && isRec(node.props)) out.push(node.props);
  for (const child of Array.isArray(node.children) ? node.children : []) fieldsNodes(child, out);
  return out;
}

// Where a bar starts and how wide it is, in % of the track: from the 0 line (clamped into the range) to the value.
function barOf(value, min, max) {
  const span = max - min;
  if (!(span > 0)) return { from: 0, width: 0 };
  const at = v => Math.min(100, Math.max(0, ((v - min) / span) * 100));
  const zero = at(Math.min(max, Math.max(min, 0)));
  const here = at(value);
  return { from: round(Math.min(zero, here)), width: round(Math.abs(here - zero)) };
}

// A choice's shown name, then the unit after it ("12 gold / month").
function wordsOf(spec, value, unit) {
  const names = isRec(spec?.names) ? spec.names : null;
  const said = names && Object.hasOwn(names, String(value)) ? String(names[String(value)]) : value === true ? 'yes' : value === false ? 'no' : String(value ?? '');
  return unit ? `${said} ${unit}` : said;
}

function mapPart(keys, valueOf, spec, props) {
  // (the track runs from -reach to +reach, so 0 sits in the middle for a 0..N map too)
  const reach = Math.max(Math.abs(Number.isFinite(spec?.min) ? spec.min : 0), Math.abs(Number.isFinite(spec?.max) ? spec.max : 100)) || 100;
  const names = isRec(props.names) ? props.names : {};
  const rows = keys.map(key => {
    const value = Number.isFinite(valueOf(key)) ? valueOf(key) : 0;
    return { key, label: text(names[key]) || key, value, text: value > 0 ? `+${value}` : String(value), tone: value > 0 ? 'pos' : value < 0 ? 'neg' : 'zero', ...barOf(value, -reach, reach) };
  });
  return { type: 'map', known: text(props.known), noun: text(props.noun), rows };
}

function recordPart(definition, chat, props, names) {
  const state = isRec(definition.state) ? definition.state : {};
  const labels = isRec(props.labels) ? props.labels : {};
  const units = isRec(props.units) ? props.units : {};
  const tones = isRec(props.tones) ? props.tones : {};
  const items = names.filter(name => Object.hasOwn(chat, name)).map(name => {
    const spec = isRec(state[name]) ? state[name] : {};
    const value = chat[name];
    const tone = isRec(tones[name]) && TONES.has(tones[name][String(value)]) ? tones[name][String(value)] : null;
    const ranged = spec.type === 'int' && Number.isFinite(value) && Number.isFinite(spec.max);
    return { key: name, label: text(labels[name]) || text(spec.label) || name, value: wordsOf(spec, value, text(units[name])), tone, pct: ranged ? barOf(value, Number.isFinite(spec.min) ? spec.min : 0, spec.max).width : null };
  });
  if (!items.length) return null;
  return props.tiles === true ? { type: 'tiles', tiles: items } : { type: 'fields', fields: items };
}

// One fields node as a part (null when it draws nothing here: a card chip, an empty record without a line, or no field to show).
function nodePart(definition, chat, props) {
  const state = isRec(definition.state) ? definition.state : {};
  if (props.as === 'chip') return null;
  if (typeof props.when === 'string' && chat[props.when] !== true) return text(props.empty) ? { type: 'empty', text: text(props.empty) } : null;
  const names = Array.isArray(props.fields) ? props.fields.filter(name => typeof name === 'string') : typeof props.field === 'string' ? [props.field] : [];
  const first = state[names[0]];
  if (!first) return null;
  if (props.as !== 'record' && first.type === 'map' && isRec(chat[names[0]])) {
    const map = chat[names[0]];
    return mapPart(Array.isArray(first.keys) ? first.keys : Object.keys(map), key => map[key], first.values, props);
  }
  if (props.as === 'map') return mapPart(names, name => chat[name], first, { ...props, names: { ...Object.fromEntries(names.map(name => [name, text(state[name]?.label)])), ...(isRec(props.labels) ? props.labels : {}), ...(isRec(props.names) ? props.names : {}) } });
  return recordPart(definition, chat, props, names);
}

/**
 * `definition` (a pinned block), `chat` (its values, dataModules.view's `chat`), `nodes` (the fields nodes of its play screen, none for a chat block)
 * → [part]: { type: 'map', known, noun, rows: [{ key, label, value, text, tone, from, width }] } | { type: 'tiles', tiles } | { type: 'fields', fields }
 * (each item { key, label, value, tone, pct }) | { type: 'empty', text }.
 */
export function trackerParts(definition, chat, nodes = []) {
  const values = isRec(chat) ? chat : {};
  if (nodes.length) return nodes.map(props => nodePart(definition, values, props)).filter(Boolean);
  const state = isRec(definition?.state) ? definition.state : {};
  const parts = [];
  const plain = [];
  for (const [name, spec] of Object.entries(state)) {
    if (!Object.hasOwn(values, name) || spec?.list === true) continue;
    if (spec?.type === 'map' && isRec(values[name])) parts.push(mapPart(Array.isArray(spec.keys) ? spec.keys : Object.keys(values[name]), key => values[name][key], spec.values, { names: {} }));
    else if (!isRec(values[name]) && !Array.isArray(values[name])) plain.push(name);
  }
  const record = plain.length ? recordPart(definition, values, {}, plain) : null;
  return record ? [record, ...parts] : parts;
}
