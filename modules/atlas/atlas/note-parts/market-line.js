// The narrator's market line: what is cheap and what is dear where the scene is (owner, 13 Dec: no shops and no prices, only what should cost more or less).

import { tradeAt } from '../trade.js';

const PART_CHARS = 120;
/** The line's room in tokens (characters / 4). */
export const MARKET_TAIL_BUDGET = Math.ceil((PART_CHARS * 2 + 1) / 4);

// "Cheap here: grain, salt fish." with as many goods as fit, or ''.
function part(head, goods) {
    let text = '';
    for (const name of goods) {
        const next = text ? `${text}, ${name}` : `${head}: ${name}`;
        if (next.length + 1 > PART_CHARS) break;
        text = next;
    }
    return text && `${text}.`;
}

/** "Cheap here: highland grain, sea fish. Dear: rope, sailcloth, steel." for the scene's place or the town it lies in, or ''. */
export function marketLine(world, here) {
    const trade = tradeAt(world, here);
    if (!trade) return '';
    const cheap = part('Cheap here', trade.makes);
    return [cheap, part(cheap ? 'Dear' : 'Dear here', trade.lacks)].filter(Boolean).join(' ');
}
