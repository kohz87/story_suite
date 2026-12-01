// Healing by time: a wound step heals every `perStep` whole days (the Check numbers' woundHealDays). Pure.

/** The whole wound steps `days` heal at `perStep` days a step (a step below 1 counts as 1; no days, no steps). */
export function healSteps(days, perStep) {
    const span = Math.max(1, Math.trunc(Number(perStep)) || 1);
    const whole = Math.max(0, Math.trunc(Number(days)) || 0);
    return Math.floor(whole / span);
}
