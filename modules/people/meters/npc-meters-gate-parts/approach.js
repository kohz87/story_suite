// Gating one story-line meter move by the approach rules: less, backfire or suspicion.
import { isInt, isReply, METERS_GATED } from './shared-values.js';
import { FLATTERY_KINDS, normalizeApproachKind } from './kinds.js';
import { GATE_SOURCE, GATE_LOW_TRUST_BELOW, GATE_BACKFIRE_STEP } from './gate-rules.js';
import { strengthRule } from './strengths.js';
import { normalizeGateSettings } from './settings.js';
import { normalizeApproachRing } from './ring.js';
import { priorApproaches, addApproach } from './ring-window.js';
import { gateCue } from './cue.js';

// Care is not a lever: with `steady` these never backfire, and a repeat keeps at least 1 of each trust or affection it raises.
const STEADY_KINDS = Object.freeze(['help', 'shared-danger']);
const STEADY_METERS = Object.freeze(['trust', 'affection']);

// With `rest` a repeat worn down past the strength's place still counts this part (the day's rest share, relationship-pacing.js).
const REPEAT_REST_SHARE = 0.2;

const isLowTrust = trust => typeof trust === 'number' && trust < GATE_LOW_TRUST_BELOW;

/**
 * Gate one story-line meter move. Inputs: source ('story' or a scan source), via (approach label or null), day (story day
 * before the reply), reply (its ID or index), name (for the cue), trust (the NPC's trust before the move), delta (the move
 * { trust, affection, tension }), ring (the NPC's stored `via` ring), settings (gate settings, normalized here), steady (the reply
 * carries the rule mark `helpSteady`), whole (the meters a steady repeat does not cut: those on a checkpoint only a large move opens),
 * calm (the reply carries the rule mark `noBackfire`).
 *
 * Rules, in order:
 *   back   n >= backfireAt: a positive affection is dropped, tension +1, trust set to below zero (min(trust, 0) - 1).
 *   susp   praise or gift from trust below GATE_LOW_TRUST_BELOW with a positive affection: that affection moves to tension.
 *   less   n > 1 (a repeat within the window): each positive trust, affection and tension move is multiplied by the factor.
 *          `steady`, help or shared danger: never `back`; a raised trust or affection keeps at least 1; nothing made smaller is `none`.
 *          `calm`: never `back` for any kind; from n = backfireAt a raised trust or affection gives nothing, nor is it `susp` (help and
 *          shared danger as above), a raised tension is never cut (the story says they mind); nothing made smaller is `none`.
 *          `rest` (with `calm`; the rule mark `repeatRest`): a repeat of praise, a gift, flirting or a threat cuts no trust or affection here: `shares` says which part of each counts
 *          (the factor, and REPEAT_REST_SHARE from n = backfireAt), kept as part-points by the caller; worn praise or a gift to someone of low trust still gives nothing.
 *   none   otherwise, or when the source is not 'story', or the label is not a known kind.
 * n counts the same kind in the window, this reply included (the first approach is n = 1).
 *
 * Returns { delta, mode, n, via, cue, gate, ring }: the adjusted move; the outcome tag; the cue text (or ''); the gate record
 * for the last-change record (null when none fired); and the ring to store (updated for a story approach, unchanged otherwise).
 */
export function gateApproach({ source, via, day, reply, name, trust, delta, ring, settings, steady = false, whole = [], calm = false, rest = false }) {
    const kind = normalizeApproachKind(via);
    const out = { ...(delta ?? {}) };
    const stored = normalizeApproachRing(ring);
    if (source !== GATE_SOURCE || !kind || !isInt(day) || !isReply(reply)) {
        return { delta: out, mode: 'none', n: 0, via: kind, cue: '', gate: null, ring: stored };
    }
    const config = normalizeGateSettings(settings);
    const rule = strengthRule(config.strength);
    const sameKind = priorApproaches(stored, { day, reply, windowDays: config.windowDays }).filter(entry => entry.v === kind);
    const n = sameKind.length + 1;
    const span = n > 1 ? day - Math.min(...sameKind.map(entry => entry.d)) + 1 : 1;

    const care = steady && STEADY_KINDS.includes(kind);
    let mode = 'none';
    const shares = {};
    const worn = n >= rule.backfireAt && !care;
    if (worn && !calm) {
        mode = 'back';
        if (out.affection > 0) out.affection = 0;
        out.tension = (out.tension ?? 0) + GATE_BACKFIRE_STEP;
        out.trust = Math.min(out.trust ?? 0, 0) - GATE_BACKFIRE_STEP;
    } else if (!worn && FLATTERY_KINDS.includes(kind) && isLowTrust(trust) && out.affection > 0) {
        mode = 'susp';
        out.tension = (out.tension ?? 0) + out.affection;
        out.affection = 0;
    } else if (n > 1) {
        mode = 'less';
        for (const meter of METERS_GATED) {
            const kept = care && STEADY_METERS.includes(meter);
            if (!(out[meter] > 0) || (kept && whole.includes(meter)) || (calm && !STEADY_METERS.includes(meter))) continue;
            if (rest && calm && !care && !(worn && FLATTERY_KINDS.includes(kind) && isLowTrust(trust))) { shares[meter] = worn ? REPEAT_REST_SHARE : rule.less; continue; }
            out[meter] = Math.max(worn ? 0 : Math.trunc(out[meter] * rule.less), kept ? 1 : 0);
        }
        if ((care || calm) && !Object.keys(shares).length && METERS_GATED.every(meter => out[meter] === delta?.[meter])) mode = 'none';
    }

    const gate = mode === 'none' ? null : { day, reply, via: kind, mode, n, span };
    return {
        delta: out,
        mode,
        n,
        via: kind,
        cue: gateCue({ mode, via: kind, name }),
        gate,
        ring: addApproach(stored, { day, reply, kind }),
        ...(Object.keys(shares).length ? { shares } : {}),
    };
}
