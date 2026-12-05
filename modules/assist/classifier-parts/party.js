// Who the pre-roll may roll for besides the reader: the companions travelling with the reader who are here, with their skills
// (the abilities `checks.roll` reads for a `who:` person), and the names that mean the reader. Read from the view; never stored.

const asked = (view, name, args) => { try { return view?.query?.(name, args) ?? null; } catch { return null; } };
const label = value => String(value ?? '').trim();

/** → { companions: [{ name, skills }], readerNames: [string] } for the scene `view` shows. */
export function partyOf(view) {
    const rows = asked(view, 'people.travelling', {});
    const companions = (Array.isArray(rows) ? rows : []).filter(row => row?.present === true && label(row.name)).slice(0, 6)
        .map(row => ({ name: label(row.name), skills: (asked(view, 'people.dossier', { id: row.id })?.abilitySkills ?? []).map(ability => label(ability?.name)).filter(Boolean) }));
    const readerNames = [asked(view, 'skills.reader', {})?.name, asked(view, 'persona.name', {})].map(label).filter(Boolean);
    return { companions, readerNames };
}
