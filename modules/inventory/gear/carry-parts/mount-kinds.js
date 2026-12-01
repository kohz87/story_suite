// The mount carry table: what one mount or cart of a kind carries.

export const KIND_CARRY = Object.freeze({
    pony: 30, horse: 40, mule: 50, donkey: 50, cart: 60, barrow: 60, sledge: 60, carriage: 80, coach: 80, boat: 100, barge: 150, wagon: 150,
});
export const OTHER_CARRY = 20;
const WORD_KIND = Object.freeze({
    horses: 'horse', ponies: 'pony', mules: 'mule', donkeys: 'donkey', carts: 'cart', barrows: 'barrow', sledges: 'sledge', carriages: 'carriage',
    coaches: 'coach', wagons: 'wagon', boats: 'boat', barges: 'barge', handcart: 'cart', handcarts: 'cart',
});

/** What one mount of this kind carries: pony 30, horse 40, mule/donkey/pack animal 50, cart/barrow/hand-cart/sledge 60, carriage/coach 80, boat 100, barge/wagon 150, other 20. */
export function kindCarry(kind) {
    const text = String(kind ?? '').normalize('NFKC').toLowerCase();
    if (/pack[\s-]*(animal|beast|horse|pony)/.test(text)) return 50;
    for (const word of text.split(/[^a-z]+/).filter(Boolean)) {
        const base = WORD_KIND[word] ?? word;
        if (Object.hasOwn(KIND_CARRY, base)) return KIND_CARRY[base];
    }
    return OTHER_CARRY;
}
