// The scene's queries: place, present, weather and {{user}}'s look. Pure.

import { WEATHER_FEATURE, YOU_FEATURE } from '../constants.js';
import { rankLabelIn, wornWords } from '../you.js';
import { initialScene } from './state.js';
import { expectingRows } from '../expecting.js';
import { ageOn, stageOf, storyDate } from '../you-parts/age.js';
import { leadCondition, leadOf } from '../you-parts/lead.js';

export const sceneQueries = {
    'scene.place': state => ({ ...(state?.domains?.scene?.place ?? initialScene().place) }),
    'scene.present': state => [...(state?.domains?.scene?.present ?? [])],
    // Who is with young: [{ key, name, type, by, kind, sinceText, dueText, along, stage, left, foal }] (expecting-parts/rows.js).
    'scene.expecting': (state, _args, tools) => (typeof tools?.query === 'function' ? expectingRows(state, tools.query).map(({ row: _row, ...item }) => item) : []),
    // The weather now, `{ text }`, or null when no reply wrote one (and while `story-block.weather` is off).
    'scene.weather': Object.assign(state => {
        const text = state?.domains?.scene?.weather?.text;
        return typeof text === 'string' && text ? { text } : null;
    }, { feature: WEATHER_FEATURE }),
    // What {{user}} wears and their condition, `{ wearing, condition, position }` ('' for a wearing or condition no reply said, no `position` key until one is set; null while `story-block.you` is off).
    // `body` (the lasting body) and `always` (the lasting note only the reader or the greeting's start sets) once set. `condition` leads with the wounds and strain the Skills module keeps (you-parts/lead.js).
    // With a pack that gives a Rank (`packs.youRank`), also `rank` and `rankLabel` (the pack's word for it); without one the stored rank is
    // kept but not answered.
    'scene.you': Object.assign((state, _args, tools) => {
        const you = state?.domains?.scene?.you;
        const text = part => (typeof you?.[part] === 'string' ? you[part] : '');
        const label = typeof tools?.query === 'function' ? rankLabelIn(tools.query) : '';
        // `outfit` and `look` once set, and `gear`: the words for what is equipped (what the story wrote as `wearing` is kept as it was).
        const extra = Object.fromEntries([['outfit', text('outfit')], ['look', text('look')], ['gear', wornWords(state)], ['body', text('body')], ['always', text('always')]].filter(([, words]) => words));
        return { ...(label ? { rank: text('rank'), rankLabel: label } : {}), wearing: text('wearing'), condition: leadCondition(leadOf(tools), text('condition')), ...extra, ...(text('position') ? { position: text('position') } : {}) };
    }, { feature: YOU_FEATURE }),
    // {{user}}'s age, `{ born: { year, month, day }, age, stage }` (stage: child, young teen, teen, adult, elder), on the story clock now or at `{ minutes }`; null
    // until the story has stated an age, while the date is unknown, and on a date before the birth.
    'scene.age': Object.assign((state, args, tools) => {
        const kept = state?.domains?.scene?.you?.born?.[0];
        if (!kept || typeof tools?.query !== 'function') return null;
        const born = { year: kept.year, month: kept.month, day: kept.day };
        const age = ageOn(born, storyDate(tools.query, args?.minutes));
        return age === null ? null : { born, age, stage: stageOf(age) };
    }, { feature: YOU_FEATURE }),
};
