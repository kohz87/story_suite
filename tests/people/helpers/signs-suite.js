// The news suite with Oren and Sister Temiwa as people of the made-up pack, whose secrets have signs. The signs are put into what the pack answers
// (`packs.content`, kind cast), as an installed pack gives them: the dossiers hold the secrets alone.
import { newsSuite } from './news-suite.js';
import { people } from './ready-suite.js';

export const SIGNS = { rite: 'Oren keeps his left hand closed while he reads aloud.', paid: 'Oren turns a coin over and over in his sleeve.', veil: 'Sister Temiwa sits where she can see the door.' };
const who = (id, name, secrets) => ({ id, name, kind: 'figure', role: 'Someone of Highmark.', look: 'Plain clothes.', start: { place: 'Highmark', goal: 'Keep the day quiet.' }, secrets });

/** `signs`: { [a secret's id in the pack]: its sign }; `oren`, `temiwa`: dossier fields of theirs. Further options: newsSuite's. */
export async function signsSuite({ signs = SIGNS, oren = {}, temiwa = {}, ...rest } = {}) {
    const from = id => ({ castFrom: { key: `made-up/${id}`, pack: 'made-up', id, met: { on: '', where: '' }, goal: '', routine: '' } });
    const cast = [
        who('oren', 'Oren', [{ id: 'rite', gate: 'meter trust >= 10', text: 'He forged the last rite of the old prior' }, { id: 'paid', gate: 'meter trust >= 40', text: 'The steward paid him for it in silver.' }]),
        who('temiwa', 'Sister Temiwa', [{ id: 'veil', gate: 'meter trust >= 10', text: 'She left her order by night, over the wall.' }]),
    ];
    const s = await newsSuite({ secrets: true, news: false, cast, records: people({ oren: { ...from('oren'), ...oren }, temiwa: { ...from('temiwa'), ...temiwa } }), ...rest });
    const { registry } = s.host;
    const query = registry.query;
    const signed = person => ({ ...person, secrets: person.secrets?.map(secret => (signs[secret.id] ? { ...secret, sign: signs[secret.id] } : secret)) });
    registry.query = name => {
        const run = query(name);
        return name !== 'packs.content' ? run : (state, args, tools) => { const rows = run(state, args, tools); return args?.kind === 'cast' && Array.isArray(rows) ? rows.map(signed) : rows; };
    };
    return s;
}
