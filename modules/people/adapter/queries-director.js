// Story Director and pack lookups for the Story Suite v2 adapter. A pure part of src/adapter/queries.js
// (same owner, moved without change); queries.js re-exports every public name it exported before.
import { storyMinuteText } from '../calendar/calendar.js';
import { CAST_QUERY } from '../meters/npc-meters.js';
import { normalizeCast } from '../dossier/cast-dossier.js';
import { castAgeDates } from '../dossier/cast-dossier-parts/age-dates.js';
import { safeImageUrl } from './queries-dossier.js';

// Story Block's query for a pack portrait's image URL (read only): packs.portrait({ pack, file }) → a safe URL or null.
const PORTRAIT_QUERY = 'packs.portrait';
// Story Block's query for the world's named lore figures with a stored picture (read only): packs.figures → [{ pack, title, file, names, url }].
const FIGURES_QUERY = 'packs.figures';
// Story Block 2.18.0's query for a format 3 cast member's signature gear line. Pack format 4 removed it (X1): the query is refused, so castGearLine is always '' (left until NPC State's cast entry drops the line).
const CAST_GEAR_QUERY = 'packs.castGear';

export function createDirectorQueriesPart(session, deps, { hostFeature }) {
    const { WORLD_FEATURE } = deps;

    // Whether Story Director's World screen shows the present cast (its feature on); a host without the
    // Features API: whether Story Director is registered.
    function worldShown() {
        if (!session.hosted) return false;
        const on = hostFeature(WORLD_FEATURE);
        if (on !== undefined) return on === true;
        try { return (session.sdkRef?.modules?.() ?? []).some(module => module?.id === 'story-director'); } catch { return false; }
    }

    // The living cast (Story Director's `director.cast`, read only): the cleaned answer with its dates written on Story Director's
    // calendar, or null (not hosted, no Story Director, or one without the query). Null means "no cast anywhere".
    // `named`: also the one unmet living person whose full name or alias that is exactly (a dossier made by a `+ npc` line before the meeting: the picture lookup).
    function castAnswer(named = '') {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function') return null;
        try {
            const answer = session.sdkRef.query(CAST_QUERY, typeof named === 'string' && named.trim() ? { named: named.trim() } : {});
            return Array.isArray(answer) ? answer : null;
        } catch {
            return null;
        }
    }
    function castPeople() {
        const answer = castAnswer();
        if (!answer) return null;
        const calendar = directorCalendar();
        return normalizeCast(answer, minutes => storyMinuteText(minutes, calendar));
    }
    // The slice's record of the cast dossiers made (npc.castMade), {} when there is none or no host.
    function castMade() {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function') return {};
        try {
            const made = session.sdkRef.query('npc.castMade', {});
            return made && typeof made === 'object' && !Array.isArray(made) ? made : {};
        } catch {
            return {};
        }
    }
    // Packs' names by id (`packs.list`), for the badge; {} when the host cannot say.
    function packNames() {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function') return {};
        try {
            const list = session.sdkRef.query('packs.list', {});
            return Object.fromEntries((Array.isArray(list) ? list : []).filter(pack => pack && typeof pack.id === 'string')
                .map(pack => [pack.id, String(pack.name ?? pack.title ?? '').trim()]).filter(([, name]) => name));
        } catch {
            return {};
        }
    }
    // A pack place's name (`packs.content` kind places) for its id, slug, name or alias (any case); '' when no enabled pack has it or the host cannot say.
    function placeName(ref) {
        const placeKey = value => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
        const wanted = placeKey(ref);
        if (!wanted || !session.hosted || typeof session.sdkRef?.query !== 'function') return '';
        try {
            const list = session.sdkRef.query('packs.content', { kind: 'places' });
            for (const place of Array.isArray(list) ? list : []) {
                if (!place || typeof place.name !== 'string' || !place.name.trim()) continue;
                const slug = typeof place.id === 'string' ? place.id.slice(place.id.lastIndexOf('/') + 1) : place.slug;
                if ([place.name, slug, ...(Array.isArray(place.aliases) ? place.aliases : [])].some(word => placeKey(word) === wanted)) return place.name.trim();
            }
        } catch { /* no name */ }
        return '';
    }
    // A pack portrait's image URL (`packs.portrait`) as a safe URL (safeImageUrl), or null.
    function packPortraitUrl(pack, file) {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function' || !pack || !file) return null;
        try { return safeImageUrl(session.sdkRef.query(PORTRAIT_QUERY, { pack, file })); } catch { return null; }
    }
    // The world's named lore figures whose picture is stored (`packs.figures`), each URL a safe one (safeImageUrl): [{ pack, title, file, names, url }];
    // [] when not hosted or the host cannot say. A figure without a safe URL or a name is left out; `all`: those without a stored picture too (url null).
    function packFigures({ all = false } = {}) {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function') return [];
        try {
            const list = session.sdkRef.query(FIGURES_QUERY, all ? { all: true } : {});
            return (Array.isArray(list) ? list : []).flatMap(figure => {
                const url = safeImageUrl(figure?.url);
                const names = Array.isArray(figure?.names) ? figure.names.filter(name => typeof name === 'string' && name.trim()) : [];
                return (url || all) && names.length && typeof figure.pack === 'string' && typeof figure.file === 'string' ? [{ pack: figure.pack, title: String(figure.title ?? ''), file: figure.file, names, url }] : [];
            });
        } catch { return []; }
    }
    // A format 3 cast member's one "Gear: A, B" line (`packs.castGear`), or '': since pack format 4 the query is gone, so always ''.
    function castGearLine(name) {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function' || !name) return '';
        try {
            const line = session.sdkRef.query(CAST_GEAR_QUERY, { name })?.line;
            return typeof line === 'string' ? line.replace(/\s+/g, ' ').trim() : '';
        } catch { return ''; }
    }
    // Story Director's calendar (`director.calendar`: { era, months, leapYears }), or null when it has none to give;
    function directorCalendar() {
        try {
            const config = session.hosted && typeof session.sdkRef?.query === 'function' ? session.sdkRef.query('director.calendar', {}) : null;
            return config && typeof config === 'object' && Array.isArray(config.months) ? config : null;
        } catch {
            return null;
        }
    }
    // Story Director's people away (`director.away`, read only) as it answers, or null: not hosted, no Story Director, or one without the query.
    function awayAnswer() {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function') return null;
        try {
            const answer = session.sdkRef.query('director.away', {});
            return Array.isArray(answer) ? answer : null;
        } catch {
            return null;
        }
    }
    // Whether the away list can be trusted: true when Story Director is not registered on the host (then there is simply no list) or it answers a
    // list or null; false when a registered Story Director throws or answers a non-list, or when the host cannot say. The stale pass deletes nothing while false.
    function awayReadable() {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function') return true;
        try {
            if (!(session.sdkRef.modules?.() ?? []).some(module => module?.id === 'story-director')) return true;
        } catch { return false; }
        try {
            const answer = session.sdkRef.query('director.away', {});
            return answer === null || answer === undefined || Array.isArray(answer);
        } catch {
            return false;
        }
    }
    // The memory of the last absences (npc.awayMemory; the slice's `keyAway`), {} when there is none or no host.
    function awayMemory() {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function') return {};
        try {
            const memory = session.sdkRef.query('npc.awayMemory', {});
            return memory && typeof memory === 'object' && !Array.isArray(memory) ? memory : {};
        } catch {
            return {};
        }
    }
    // The dates a pack person's age is counted from now ({ worldStart, today }), or null when not hosted.
    const ageDates = () => (session.hosted && typeof session.sdkRef?.query === 'function' ? castAgeDates((query, args) => session.sdkRef.query(query, args)) : null);
    // A jump of the story clock across reply `head`, at least the While away recap's length: { from, to } minutes after the reply before it and
    // after it, Story Director's calendar, the stored dossiers, as of `head`, of the people known before that reply, and {{user}}'s ages `you`
    // ({ was, now }, each null while the story kept no birth date); null without such a jump, or when either time has no date yet (`fromDefault`).
    function timeJump(head) {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function' || !Number.isInteger(head) || head < 1) return null;
        try {
            const ask = (name, args = {}) => session.sdkRef.query(name, args);
            const [before, after] = [head - 1, head].map(index => ask('director.time', { asOf: index }));
            const [from, to] = [before, after].map(time => (time?.fromDefault === true ? null : time?.minutes));
            const minimum = ask('time.jumpMinutes');
            const calendar = directorCalendar();
            if (![from, to, minimum].every(Number.isSafeInteger) || to - from < minimum || !calendar) return null;
            const known = ask('people.list', { asOf: head - 1 });
            const people = (Array.isArray(known) ? known : []).map(row => ask('people.dossier', { id: row.id, asOf: head })).filter(Boolean);
            // (`was` is read before that reply too: an age it states first has no earlier one to grow from)
            const age = (asOf, minutes) => { try { return ask('scene.age', { asOf, minutes })?.age ?? null; } catch { return null; } };
            return { from, to, calendar, people, you: { was: age(head - 1, from), now: age(head, to) } };
        } catch {
            return null;
        }
    }
    return { timeJump, castAgeDates: ageDates, worldShown, awayAnswer, awayReadable, awayMemory, castAnswer, castPeople, castMade, packNames, placeName, packPortraitUrl, packFigures, castGearLine, directorCalendar };
}
