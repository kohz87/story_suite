// What a name says is ammunition (static rule mark `cartLoad`, owner 6 Dec): arrows, bolts, quarrels, darts, bullets, shot and sling stones are goods
// that stack in one row, with no slot, even when another word of the name ("Crossbow bolts") would make them a weapon. Javelins are thrown one
// at a time, like a spear, so they are not ammunition. Pure.

import { headNoun } from './carrier-names.js';

const AMMO = new Set(['arrow', 'arrows', 'bolts', 'quarrel', 'quarrels', 'darts', 'bullet', 'bullets', 'shot', 'pellets']);

/** Whether the item name's head noun is ammunition ("Crossbow bolts", "Arrows of fire", "Sling stones"). */
export function isAmmunition(name) {
    const noun = headNoun(name);
    if (AMMO.has(noun)) return true;
    return (noun === 'stones' || noun === 'stone') && /\bsling/i.test(String(name ?? ''));
}

/** Makes a def ammunition: goods that stack, with no slot or soak (a def kept as weapon equipment is made goods; one of another kind keeps it). */
export function asAmmunition(def) {
    if (def.kind === 'equipment') def.kind = 'goods';
    def.slot = null;
    delete def.soak;
    def.stack = true;
    return def;
}
