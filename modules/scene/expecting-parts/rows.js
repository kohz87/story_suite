// Who is with young, as rows for the screens and as the narrator's one line, with how far along they are worked out on the story's date.

import { partyNames } from '../../inventory/gear/carry-parts/party-names.js';
import { knownSpots } from '../../inventory/known-spots.js';
import { standing } from '../../inventory/mount-stand.js';
import { nameKey } from '../mounts-parts/shared-keys.js';
import { dayClock } from './clock.js';
import { carrierOf, isMinor } from './who.js';

const DEAD = /^(?:deceased|dead)$/iu;
// (the last twentieth of the term, at least three days)
const NEAR = term => Math.max(3, Math.round(term / 20));
const FOALS = /horse|mare|pony|cob\b|donkey|mule|zebra|unicorn|pegasus/iu;

function alongWords(days, month) {
    if (days < month) return days < 14 ? 'only just' : `${Math.floor(days / 7)} weeks along`;
    const months = Math.floor(days / month);
    return `${months} month${months === 1 ? '' : 's'} along`;
}

/** [{ key, name, type, by, kind, sinceText, dueText, along, stage: 'early' | 'showing' | 'near' | 'overdue' | '', left, foal, row }] in the order they were told; someone gone or dead is left out. */
export function expectingRows(state, query) {
    const scene = state?.domains?.scene;
    const kept = Object.entries(scene?.expecting ?? {});
    if (!kept.length) return [];
    const clock = dayClock(query);
    return kept.map(([key, row]) => {
        const who = carrierOf(row.name, { mounts: scene.mounts, query });
        const dated = row.since !== null && clock.today !== null;
        const term = dated ? row.due - row.since : 0;
        const gone = dated ? clock.today - row.since : 0;
        const left = dated ? row.due - clock.today : null;
        const stage = !dated ? '' : left < 0 ? 'overdue' : left <= NEAR(term) ? 'near' : gone < term / 3 ? 'early' : 'showing';
        return {
            key, name: who.name, type: who.type, by: row.by, kind: row.kind, sinceText: dated ? clock.show(row.since) : '', dueText: dated ? clock.show(row.due) : '',
            along: dated ? alongWords(Math.max(0, gone), clock.month) : '', stage, left, foal: FOALS.test(row.kind), row: who.row,
        };
    }).filter(item => item.type !== 'other' && !isMinor(item, query) && !DEAD.test(String(item.row?.lifeState ?? '')));
}

const STAGE = { early: 'hardly showing yet', showing: 'showing', near: 'the birth may come any day now' };

/** The narrator's line, or null: those who are here or with the party, and anyone away whose time is past. `ends`: the narrator writes the line that ends it (no tracking model does). */
export function expectingTail(state, query, { ends = false } = {}) {
    const rows = expectingRows(state, query);
    if (!rows.length) return null;
    const scene = state.domains.scene;
    const present = new Set((scene.present ?? []).map(nameKey));
    const crew = partyNames(query);
    const spots = knownSpots(state.domains, query);
    const isHere = item => item.type === 'you' || (item.type === 'mount'
        ? standing(item.row.where, { here: scene.place?.name ?? '', crew, spots, placed: item.row.placed === true }).withParty
        : item.row.withYou === true || [item.row.name, ...(item.row.aliases ?? [])].some(name => present.has(nameKey(name))));
    const told = rows.filter(item => item.stage === 'overdue' || isHere(item)).map(item => {
        const by = item.by ? ` by ${item.by}` : '';
        const time = item.stage === 'overdue'
            ? `was due ${item.dueText}: the birth has come by now; tell it, or what came of it, when the scene allows`
            : [item.along, STAGE[item.stage], item.dueText ? `due about ${item.dueText}` : ''].filter(Boolean).join(', ');
        const close = ends && ['near', 'overdue'].includes(item.stage) ? `; once told, write - pregnancy ${item.name} | born` : '';
        return `${item.name} ${item.foal ? 'in foal' : 'pregnant'}${by}${time ? ` (${time}${close})` : ''}`;
    });
    return told.length ? `With young: ${told.join('; ')}` : null;
}
