// Story Suite v2: what the narrator is told about the reader's own card fields: one line for each field that is on, its text the field's prompt block.
// With no field of their own (or no running suite) nothing is sent, so the static prompt is unchanged.

import { boundCard, promptText } from './bound.js';
import { readCardList } from './card-order.js';

const HEADING = 'The reader also wants these kept up to date; keep each true as the story goes:';

/** The text for the card setting `raw` (default: what the bound host holds), '' when there is nothing to say. */
export function cardPromptText(raw = boundCard()) {
    const own = readCardList(raw).filter(field => field.own && field.on);
    if (!own.length) return '';
    return [HEADING, ...own.map(field => `- ${field.label}: ${String(promptText(`card.${field.id}`, field.keep)).trim().replace(/\s*\n\s*/g, ' ')}`)].join('\n');
}
