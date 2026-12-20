// The request as the narrator reads it, and the same with the secret taken out (for the pages that show what was sent).

const SLIPS = 'lets one true thing slip: ';
const MEANT = 'It is meant to come out now';

/** The request for one secret. `continued`: the reply goes on (a Continue), so it may already stand above. */
export function requestText({ name, text, id, continued = false }) {
    const said = /[.!?…]["'”’)]*$/.test(text) ? text : `${text}.`;
    return [
        `[Director] In this reply, ${name} ${SLIPS}${said} ${MEANT}, so it is not dodged or held back: one or two lines in ${name}'s own voice, by word or by something {{user}} notices, the main fact clear and nothing explained. The moment: a lull, or a word, sound or sight that brings it back. ${name} starts it unprompted. If others are near, only {{user}} catches it. If ${name} already let this slip in an earlier reply, do not tell it again; add one small new detail and quote that. Then write: ~ reveal ${name} | opened: ${id} | quote: "exact words from this reply".`,
        `Wait only for: danger (an attack or chase under way or about to start), asleep (${name} or {{user}} is asleep or unconscious), skipped (the reply passes over the moment, or {{user}} is not there), aside (the message is out of character). If so, keep it out completely and write: ~ held ${name} | why: danger. A busy or tense scene is no reason. Always write one of the two lines.`,
        ...(continued ? [`This reply is being continued. If ${name} already let it slip above, do not repeat it; only write the line.`] : []),
    ].join('\n');
}

const SECRET = new RegExp(`(${SLIPS})[\\s\\S]*?( ${MEANT})`, 'g');

/** Any sent text with the asked secret replaced by "1 hidden note"; everything else as it is. */
export const redactRequest = text => String(text ?? '').replace(SECRET, (_, before, after) => `${before}1 hidden note.${after}`);
