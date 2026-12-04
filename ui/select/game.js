// The game screen's view-model: its heading, the phone home's short lines, and the People, Calendar, Story and Pulse pages.
import { selectPeople } from './people.js';
import { peopleParts } from './people-parts.js';
import { selectJournal } from './journal.js';
import { selectGameStory } from './game-story.js';
import { selectGamePulse } from './game-pulse.js';
import { calendarModel, shortMonth } from './game-calendar.js';

const text = value => (typeof value === 'string' ? value.trim() : '');
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// The pack in play: the first one switched on, "name version".
function packLine(packs) {
  const rows = Array.isArray(packs) ? packs : Array.isArray(packs?.rows) ? packs.rows : [];
  const pack = rows.find(row => row?.on !== false && row?.enabled !== false && text(row?.name));
  return pack ? { name: text(pack.name), line: [text(pack.name), text(String(pack.version ?? ''))].filter(Boolean).join(' ') } : null;
}

function homeSubs({ people, calendar, story, pulse, pack, problems }) {
  const met = [people.here, people.elsewhere, people.deceased, people.dormant].reduce((sum, rows) => sum + (rows?.length ?? 0), 0);
  const date = calendar?.now ? `${calendar.now.day} ${shortMonth(calendar.months[calendar.now.month - 1]?.name)} ${calendar.now.year}`.trim() : '';
  return {
    people: `${met} met`,
    calendar: date,
    story: story.plan.off ? 'the Director is off' : story.draft ? 'a plan waiting' : story.plan.shown ? 'plan shown' : 'plan hidden',
    pulse: `${pulse.pulse.mode} · ${pulse.recentPulses.length} recent`,
    settings: 'prompts, card, rules',
    diagnostics: problems > 0 ? count(problems, 'note') : 'nothing to report',
    packs: pack?.line ?? 'none',
  };
}

/**
 * `ctx` = { card (the card view-model), packs (`packs.list`), problems (how many Diagnostics lists), planShown, directorOn, arcStatus,
 * answers (the Director settings' answers), news (the world's news rows), checkValues (the checks module's settings or null), followedFilter? }.
 */
export function selectGame(read, ctx = {}) {
  const people = selectPeople(peopleParts(read));
  const journal = selectJournal(read);
  // The Journal tab's news comes from the world's news (build.js); the Calendar needs it too, for the ended news on its day.
  const calendar = calendarModel({ ...journal, news: ctx.news ?? journal.news }, read('director.time', {}));
  const story = selectGameStory(read, ctx);
  const pulse = selectGamePulse(read, ctx);
  const pack = packLine(ctx.packs);
  const scene = ctx.card?.scene ?? {};
  return {
    head: { portrait: ctx.card?.you?.portrait ?? null, name: text(ctx.card?.you?.name), sub: [pack?.name, text(scene.date)].filter(Boolean).join(' · ') },
    home: homeSubs({ people, calendar, story, pulse, pack, problems: ctx.problems ?? 0 }),
    people, calendar, story, pulse,
  };
}
