// The news suite with people of the made-up pack, whose secrets have signs. The signs are put into what the pack answers (`packs.content`, kind cast), as an
// installed pack gives them: the dossiers hold the secrets alone.
import { newsSuite } from './news-suite.js';
import { people } from './ready-suite.js';

export const SIGNS = { rite: 'Oren keeps his left hand closed while he reads aloud.', paid: 'Oren turns a coin over and over in his sleeve.', veil: 'Sister Temiwa sits where she can see the door.' };
const who = (id, name, secrets) => ({ id, name, kind: 'figure', role: 'Someone of Highmark.', look: 'Plain clothes.', start: { place: 'Highmark', goal: 'Keep the day quiet.' }, secrets });

/** The dossier field of someone made from the pack's person `id`. */
export const castFrom = id => ({ castFrom: { key: `made-up/${id}`, pack: 'made-up', id, met: { on: '', where: '' }, goal: '', routine: '' } });

/** `cast`: [{ id, name, secrets: [{ id, gate, text }] }], the pack's people; `signs`: { [a secret's id in the pack]: its sign }; `base`: the suite it is built on (its options are the rest). */
export async function castSuite({ cast, signs, base = newsSuite, ...rest }) {
    const s = await base({ cast: cast.map(({ id, name, secrets }) => who(id, name, secrets)), ...rest });
    const { registry } = s.host;
    const query = registry.query;
    const signed = person => ({ ...person, secrets: person.secrets?.map(secret => (signs[secret.id] ? { ...secret, sign: signs[secret.id] } : secret)) });
    registry.query = name => {
        const run = query(name);
        return name !== 'packs.content' ? run : (state, args, tools) => { const rows = run(state, args, tools); return args?.kind === 'cast' && Array.isArray(rows) ? rows.map(signed) : rows; };
    };
    return s;
}

/** Oren and Sister Temiwa of the ready suite as such people; `oren`, `temiwa`: dossier fields of theirs. */
export const signsSuite = ({ signs = SIGNS, oren = {}, temiwa = {}, ...rest } = {}) => castSuite({
    signs, secrets: true, news: false, records: people({ oren: { ...castFrom('oren'), ...oren }, temiwa: { ...castFrom('temiwa'), ...temiwa } }),
    cast: [
        { id: 'oren', name: 'Oren', secrets: [{ id: 'rite', gate: 'meter trust >= 10', text: 'He forged the last rite of the old prior' }, { id: 'paid', gate: 'meter trust >= 40', text: 'The steward paid him for it in silver.' }] },
        { id: 'temiwa', name: 'Sister Temiwa', secrets: [{ id: 'veil', gate: 'meter trust >= 10', text: 'She left her order by night, over the wall.' }] },
    ],
    ...rest,
});
