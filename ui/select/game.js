// The game screen's view-model: its heading, the phone home's short lines, and the People, Calendar, Story and Pulse pages, read whole or one part at a time.
import { selectPeople } from './people.js';
import { peopleParts } from './people-parts.js';
import { calendarOf, selectJournal } from './journal.js';
import { selectGameStory } from './game-story.js';
import { RECENT_SHOWN, selectGamePulse } from './game-pulse.js';
import { pulseOf } from './story.js';
import { calendarModel, shortMonth } from './game-calendar.js';

const text = value => (typeof value === 'string' ? value.trim() : '');
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// The pack in play: the first one switched on, "name version".
function packLine(packs) {
  const rows = Array.isArray(packs) ? packs : Array.isArray(packs?.rows) ? packs.rows : [];
  const pack = rows.find(row => row?.on !== false && row?.enabled !== false && text(row?.name));
  return pack ? { name: text(pack.name), line: [text(pack.name), text(String(pack.version ?? ''))].filter(Boolean).join(' ') } : null;
}

// The phone home's line under each page, from the few answers it needs (the pages themselves are not read for it, but for who was met).
function homeOf(read, ctx) {
  const people = selectPeople(peopleParts(read));
  const met = [people.here, people.elsewhere, people.deceased, people.dormant].reduce((sum, rows) => sum + (rows?.length ?? 0), 0);
  const time = read('director.time', {});
  const calendar = calendarModel({ calendar: calendarOf(read('director.calendar', {}), time) }, time);
  const pulse = pulseOf(read('pulse.view', {}), ctx.planShown === true);
  const draft = ctx.arcStatus?.draft;
  const problems = ctx.problems ?? 0;
  return {
    people: `${met} met`,
    calendar: calendar?.now ? `${calendar.now.day} ${shortMonth(calendar.months[calendar.now.month - 1]?.name)} ${calendar.now.year}`.trim() : '',
    story: ctx.directorOn === false ? 'the Director is off' : draft && typeof draft === 'object' ? 'a plan waiting' : ctx.planShown === true ? 'plan shown' : 'plan hidden',
    pulse: `${pulse.mode} · ${Math.min(pulse.recent.length, RECENT_SHOWN)} recent`,
    settings: 'prompts, card, rules',
    diagnostics: problems > 0 ? count(problems, 'note') : 'nothing to report',
    packs: packLine(ctx.packs)?.line ?? 'none',
  };
}

function headOf(read, ctx) {
  const card = ctx.card;
  return { portrait: card?.you?.portrait ?? null, name: text(card?.you?.name), sub: [packLine(ctx.packs)?.name, text(card?.scene?.date)].filter(Boolean).join(' · ') };
}

const PARTS = {
  head: headOf,
  home: homeOf,
  people: read => selectPeople(peopleParts(read)),
  // The news comes from the world's news (build.js), for the ended news on its day.
  calendar: (read, ctx) => calendarModel({ ...selectJournal(read, { quests: false }), news: ctx.news }, read('director.time', {})),
  story: selectGameStory,
  pulse: selectGamePulse,
};

/**
 * `ctx` = { card (the card view-model: its `you` and `scene.date`), packs (`packs.list`), problems (how many Diagnostics lists), planShown, directorOn, arcStatus,
 * answers (the Director settings' answers), news (the world's news rows), checkValues (the checks module's settings or null), inYou }; build.js gives it as getters, so a part reads only what it uses.
 * `part` ('head', 'home', 'people', 'calendar', 'story' or 'pulse') answers `{ [part]: … }` alone; without it every part is read.
 */
export function selectGame(read, ctx = {}, part = null) {
  const names = part === null ? Object.keys(PARTS) : Object.hasOwn(PARTS, part) ? [part] : [];
  return Object.fromEntries(names.map(name => [name, PARTS[name](read, ctx)]));
}
