// The job: what a lore entry's risky keys (studio/lore-check.js `keys`) are called on the page: one line of words per kind of risk.

const NAMED = 2; // names said of one key before "and 3 more"
const number = n => n.toLocaleString('en-US');
const some = (list, max) => (list.length > max ? `${list.slice(0, max).join(', ')} and ${list.length - max} more` : list.join(', '));
const quoted = key => `“${key}”`;

/** `[{ key, why, count?, names? }]` → the lines to show. */
export function riskLines(risks) {
    const of = why => risks.filter(risk => risk.why === why);
    const common = of('common').map(risk => quoted(risk.key));
    return [
        common.length ? `${some(common, 5)}: ${common.length === 1 ? 'an everyday word' : 'everyday words'}` : null,
        ...of('often').map(risk => `${quoted(risk.key)}: in ${number(risk.count)} other texts of this pack`),
        ...of('shared').map(risk => `${quoted(risk.key)}: also a key of ${some(risk.names, NAMED)}`),
        ...of('inside').map(risk => `${quoted(risk.key)}: part of the place name ${some(risk.names, NAMED)}`),
    ].filter(Boolean);
}
