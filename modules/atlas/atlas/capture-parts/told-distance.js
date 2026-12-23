// Reads the distance the words of where a place lies start with ("12 km", "about 1,650 kilometres", "300 m"). Pure.

// ("in town 300 m east of Lockhead", "in Shorn, 120 m south of the gate": which town is known already)
const IN_TOWN = /^in\s+(?:(?:the\s+)?(?:town|city|village)\b\s*[,:]?|[^,\d]{2,60},)\s+(?=\S)/i;
const FAR = /^(?:about\s+|~\s*)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(km|kilomet(?:re|er)s?|m|met(?:re|er)s?)\s+(\S.*)$/i;

/** The words less an "in town" before them. */
export const lessTown = text => String(text ?? '').trim().replace(IN_TOWN, '');

/** `about 12 km north of X` → `{ km: 12, inKm: true, rest: 'north of X', plain: '12 km north of X' }` (`inKm`: said in km, not metres; `plain`: the words less their "about"), or null. */
export function toldDistance(text) {
    const words = lessTown(text);
    const match = words.match(FAR);
    if (!match) return null;
    const inKm = /^k/i.test(match[3]);
    return { km: Number(match[1].replace(/,/g, '') + (match[2] ?? '')) / (inKm ? 1 : 1000), inKm, rest: match[4], plain: words.replace(/^(?:about\s+|~\s*)/i, '') };
}
