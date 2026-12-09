// Time together on the road (NPC State): a person who travelled with the reader through a story week grows a little closer. Pure: the
// tick (npc-meters-commands.js npc.tick) decides who counts (with the reader before this reply and now, not away, not dead) and writes the changes.
import { isInt } from '../npc-meters-config.js';
import { meterValue } from '../npc-meters-slice.js';

/** The rule value the per-reply step is sent with (`npc.tick { together: 1 }`); a tick recorded without it never grows anyone. */
export const TOGETHER_RULE = 1;
/** Time alone never lifts a meter above this; a meter already there or above is left as it is. */
export const TOGETHER_CEILING = 35;
const WEEKS_MAX = 4;
const TENSION_MAX = 50;
const METERS = ['trust', 'affection'];

/** The story weeks crossed from day `before` to day `day` (calendar weeks of 7 days, stateless), at most four for one reply. */
export function togetherWeeks(before, day) {
    if (!isInt(before) || !isInt(day) || day <= before) return 0;
    return Math.min(WEEKS_MAX, Math.floor(day / 7) - Math.floor(before / 7));
}

/**
 * One person's growth for `weeks` weeks together: trust and affection (when those meters exist) each up by `weeks`, never above
 * `ceiling` nor a per-person limit's ceiling (`limits`: { [meter]: { ceiling } }), never lowered; nothing while their tension is
 * `TENSION_MAX` or more. → { changes: [{ meter, before, after }], text } (text '' when nothing moved). The record is not changed.
 */
export function togetherStep(record, { weeks, defs, limits = {}, ceiling = TOGETHER_CEILING }) {
    const byId = new Map((Array.isArray(defs) ? defs : []).map(def => [def.id, def]));
    const tension = byId.get('tension');
    if (!isInt(weeks) || weeks <= 0 || (tension && meterValue(record, tension) >= TENSION_MAX)) return { changes: [], text: '' };
    const changes = [];
    for (const id of METERS) {
        const def = byId.get(id);
        if (!def) continue;
        const value = meterValue(record, def);
        const bound = limits?.[id]?.ceiling;
        const top = Math.min(ceiling, isInt(bound) ? bound : ceiling, isInt(def.max) ? def.max : ceiling);
        const next = Math.max(value, Math.min(value + weeks, top));
        if (next !== value) changes.push({ meter: id, before: value, after: next });
    }
    const label = id => byId.get(id)?.label?.toLocaleLowerCase() ?? id;
    const text = changes.length ? `${record?.name}: ${changes.map(item => `${label(item.meter)} ${item.before} → ${item.after}`).join(', ')} (time together on the road)` : '';
    return { changes, text };
}
