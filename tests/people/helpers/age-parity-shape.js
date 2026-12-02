// The 0.1.8 records of age-parity.test.js, written as the current pack shape stores them (REPORT-P1: ranked abilities, keepsake rarity,
// the retired built-in Level). Only Torka's record changes, and only in these three ways: `level` is gone (a pack's level is ignored), each
// ranked ability gets its rank word as a number (Expert is 3) and its cost, and the keepsake's description reads with its rarity word at the
// end. Every other field is compared exactly as 0.1.8 stored it, so an age or a calendar difference still fails the test.
const TORKA = 'npc_torka';
const RANKED = Object.freeze({
    'Berserker Rush': Object.freeze({ rank: 3, cost: 'straining' }),
    'Maul Swing': Object.freeze({ rank: 3 }),
});
const RARITY = Object.freeze({ 'Huge Spiked Iron Maul': ', uncommon' });

/** The 0.1.8 `records` (an array of dossier records) as the current pack shape writes them; a copy, the input is not changed. */
export function toCurrentPackShape(records) {
    return structuredClone(records).map(record => {
        if (record?.id !== TORKA) return record;
        delete record.level;
        record.abilities = record.abilities.map(row => ({ ...row, ...(RANKED[row.name] ?? {}) }));
        record.keepsakes = record.keepsakes.map(row => (RARITY[row.name] ? { ...row, description: row.description.replace(/\.$/, RARITY[row.name]) } : row));
        return record;
    });
}
