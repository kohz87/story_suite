// Reads the distance the words of where a place lies start with ("12 km", "about 1,650 kilometres", "300 m"). Pure.

// ("in town 300 m east of Lockhead", "in Shorn, 120 m south of the gate": which town is known already)
const IN_TOWN = /^in\s+(?:(?:the\s+)?(?:town|city|village)\b\s*[,:]?|[^,\d]{2,60},)\s+(?=\S)/i;
const FAR = /^(?:about\s+|~\s*)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(km|kilomet(?:re|er)s?|m|met(?:re|er)s?)\s+(\S.*)$/i;

/** The words less an "in town" before them. */
export const lessTown = text => String(text ?? '').trim().replace(IN_TOWN, '');

// (miles, leagues, yards and feet as km: a league is three miles)
const OTHER = /^((?:about\s+|~\s*)?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(miles?|mi|leagues?|yards?|yds?|feet|foot|ft)\.?\s+(\S.*)$/i;
const KM = { m: 1.609344, l: 4.828032, y: 0.0009144, f: 0.0003048 };

/** `text` with a distance in miles, leagues, yards or feet at its start told in km or metres ("14 miles south of X" is "22.5 km south of X"); any other text as it is. */
export function inMetric(text) {
    const words = lessTown(text);
    const match = words.match(OTHER);
    if (!match) return String(text ?? '');
    const km = Number(match[2].replace(/,/g, '') + (match[3] ?? '')) * KM[match[4][0].toLowerCase()];
    const far = km >= 1 ? `${Math.round(km * 10) / 10} km` : `${Math.max(1, Math.round(km * 1000))} m`;
    return `${match[1]}${far} ${match[5]}`;
}

/** `about 12 km north of X` → `{ km: 12, inKm: true, rest: 'north of X', plain: '12 km north of X' }` (`inKm`: said in km, not metres; `plain`: the words less their "about"), or null. */
export function toldDistance(text) {
    const words = lessTown(text);
    const match = words.match(FAR);
    if (!match) return null;
    const inKm = /^k/i.test(match[3]);
    return { km: Number(match[1].replace(/,/g, '') + (match[2] ?? '')) / (inKm ? 1 : 1000), inKm, rest: match[4], plain: words.replace(/^(?:about\s+|~\s*)/i, '') };
}
