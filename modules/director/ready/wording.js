// The requests as the narrator reads them, for a secret (a pack one or a made-up one) and for a piece of world news, and the first with the secret taken out (for the pages that show what was sent).

const SLIPS = 'lets one true thing slip: ';
const MEANT = 'It is meant to come out now';

/**
 * The request for one secret. `continued`: the reply goes on (a Continue), so it may already stand above. `made`: a made-up secret (the notebook's), whose
 * telling is written `~ told <id>`; a pack one's is `~ reveal`.
 */
export function requestText({ name, text, id, continued = false, made = false }) {
    const said = /[.!?…]["'”’)]*$/.test(text) ? text : `${text}.`;
    const line = made ? `~ told ${id} | quote: "exact words from this reply".` : `~ reveal ${name} | opened: ${id} | quote: "exact words from this reply".`;
    return [
        `[Director] In this reply, ${name} ${SLIPS}${said} ${MEANT}, so it is not dodged or held back: one or two lines in ${name}'s own voice, by word or by something {{user}} notices, the main fact clear and nothing explained. The moment: a lull, or a word, sound or sight that brings it back. ${name} starts it unprompted. If others are near, only {{user}} catches it. If ${name} already let this slip in an earlier reply, do not tell it again; add one small new detail and quote that. Then write: ${line}`,
        `Wait only for: danger (an attack or chase under way or about to start), asleep (${name} or {{user}} is asleep or unconscious), skipped (the reply passes over the moment, or {{user}} is not there), aside (the message is out of character). If so, keep it out completely and write: ~ held ${name} | why: danger. A busy or tense scene is no reason. Always write one of the two lines.`,
        ...(continued ? [`This reply is being continued. If ${name} already let it slip above, do not repeat it; only write the line.`] : []),
    ].join('\n');
}

/** The request for one world event (events.js newsToAsk's entry). `today`: it happens here; else someone tells it, `teller` when the event names someone present. */
export function newsText({ id, text, place = '', teller = '', today = false, continued = false }) {
    const told = `${text.replace(/[\s.!?…]+$/u, '')}${place ? ` (${place})` : ''}`;
    const who = teller || 'someone present or passing by';
    const start = today
        ? `[Director] In this reply, this happens here or has just happened: ${told}. It is meant to come out now: {{user}} notices it by sound, sight or someone's cry, in one or two lines, the main fact clear and nothing explained.`
        : `[Director] In this reply, news reaches {{user}}: ${told}. It is meant to come out now, so it is not put off: ${who} says it in one or two lines in their own voice, the main fact clear and nothing explained.`;
    return [
        `${start} The moment: a lull, or a word, sound or sight that brings it up. What {{user}} does about it is theirs to choose. If {{user}} already heard this in an earlier reply, do not tell it again; add one small new detail and quote that. Then write: ~ news ${id} | quote: "exact words from this reply that say what happened".`,
        'Wait only for: danger (an attack or chase under way or about to start), asleep ({{user}} is asleep or unconscious), skipped (the reply passes over the moment), aside (the message is out of character). If so, keep it out completely and write: ~ held news | why: danger. A busy or tense scene is no reason. Always write one of the two lines.',
        ...(continued ? ['This reply is being continued. If the news already came out above, do not repeat it; only write the line.'] : []),
    ].join('\n');
}

const SECRET = new RegExp(`(${SLIPS})[\\s\\S]*?( ${MEANT})`, 'g');

/** Any sent text with the asked secret replaced by "1 hidden note"; everything else as it is. */
export const redactRequest = text => String(text ?? '').replace(SECRET, (_, before, after) => `${before}1 hidden note.${after}`);
