// Builds the character-card view-model from recorded query answers; gaps come back as null.

// answers: { [queryName]: answer } as the port read them (a missing key is a query that is not there).
// opts: { persona: string (the reader's name), portrait: string|null (the `npc.portrait` answer for the lead) }.

const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' ? value.trim() : '');
const orNull = value => text(value) || null;

// `director.time` (SD/tracker/domain.js:326) answers text "Goldwane 12, 611, 6:40 am": the last comma part is the clock.
function dateAndClock(time) {
  const full = text(time?.text);
  const at = full.lastIndexOf(', ');
  // A clock that began at the calendar's default start (no pack date, `fromDefault`) has no date to show yet: the time alone.
  if (time?.fromDefault === true) return { date: '', time: at < 0 ? full : full.slice(at + 2), undated: true };
  return at < 0 ? { date: '', time: full } : { date: full.slice(0, at), time: full.slice(at + 2) };
}

// `director.status` (SD/screens/queries.js:386 statusExtras) gives the place line and region; `scene.place` (SB/domains/scene.js:92) is the fallback.
function sceneOf(answers) {
  const { date, time, undated } = dateAndClock(answers['director.time']);
  const status = isRec(answers['director.status']) ? answers['director.status'] : {};
  const place = isRec(answers['scene.place']) ? answers['scene.place'] : {};
  const weather = isRec(answers['scene.weather']) ? text(answers['scene.weather'].text) : '';
  return {
    date,
    // director.time answers the weekday's name ('' while there is no clock or no week).
    weekday: undated ? null : orNull(isRec(answers['director.time']) ? text(answers['director.time'].weekday) : ''),
    time,
    place: text(status.place) || text(place.name),
    region: orNull(status.region) || orNull(place.region),
    weather: orNull(status.weather) || orNull(weather),
  };
}

// `mounts.pace` (SB/domains/mounts.js:271 → mountsPace :98): { pace, mounts, riders, short, slowest }; short riders walk.
function paceOf(pace) {
  if (!isRec(pace) || !Number.isFinite(pace.pace)) return null;
  const short = Number.isFinite(pace.short) ? pace.short : 0;
  return { kmDay: pace.pace, by: text(pace.slowest) || 'mounts', slowed: short > 0, why: short > 0 ? `${short} on foot` : null };
}

// `inventory.encumbrance` (SB/domains/inventory/queries.js:151): { on, encumbered, load, capacity }; timed conditions and stances are a gap.
function statusesOf(answers) {
  const bag = answers['inventory.encumbrance'];
  if (!isRec(bag) || bag.on !== true || bag.encumbered !== true) return [];
  return [{ id: 'encumbered', label: 'Encumbered', note: `${bag.load} / ${bag.capacity}`, tone: 'debuff' }];
}

export function selectCard(answers = {}, opts = {}) {
  const lead = isRec(answers['party.pc']) ? answers['party.pc'] : null;
  return {
    rpg: false,
    scene: sceneOf(answers),
    you: { portrait: orNull(opts.portrait), name: text(lead?.name) || text(opts.persona) },
    chips: { pace: paceOf(answers['mounts.pace']) },
    statuses: statusesOf(answers),
  };
}
