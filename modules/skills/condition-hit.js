// A hit: the wound steps a blow lands after the reader's or a person's armour and shield. Armour lightens a hit by one step (not below none). A
// shield turns one hit a fight: the first hit in a fight it is held against lands nothing (and that fight is recorded). Pure.

/**
 * `applyHit({ steps, armour, shieldHeld, shield, fight })` → { steps, shield } where `steps` is what lands and `shield` the fights a shield has
 * turned a hit in (with this one added when the shield turned it). `fight` is the fight's key (the line names one, or the reply's key stands).
 */
export function applyHit({ steps, armour = false, shieldHeld = false, shield = [], fight }) {
    const blow = Math.max(0, Math.trunc(Number(steps)) || 0);
    if (blow === 0) return { steps: 0, shield };
    if (shieldHeld && !shield.includes(fight)) return { steps: 0, shield: [...shield, fight] };
    return { steps: armour ? blow - 1 : blow, shield };
}
