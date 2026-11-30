// The `name:` label of a `~ npc` line (lines mode, a reply with the `npcRename` rule mark): the new name a person goes by (named, renamed, a true name revealed).
// The new name becomes the dossier's name and the old one stays as another name, so either finds them. Refused when it says nothing, is the name they have, is the
// player's or the played character's, is another listed person's name or alias, or the old name would find no free place among their other names. Read from the
// people as this reply sees them (reply-pinned), so a swipe, a Re-read and a replay decide the same way.
import { labelKey } from '../../dossier/cast-dossier-parts/shared-text.js';
import { NAME_MAX, clean } from '../npc-meters-config.js';
import { ALIASES_MAX } from './aka.js';
import { unknownWord } from './facts.js';

const aliasesOf = record => (Array.isArray(record?.aliases) ? record.aliases.filter(item => typeof item === 'string') : []);

/** The record's names once person `key` of `people` is called `next`: { name, aliases }. The old name is kept as another name, unless a namesake still has it as their own. */
export function renamedNames(record, next, { key, people }) {
    const old = String(record?.name ?? '');
    const aliases = aliasesOf(record).filter(alias => labelKey(alias) !== labelKey(next));
    const shared = Object.entries(people ?? {}).some(([id, other]) => id !== key && labelKey(other?.name) === labelKey(old));
    if (labelKey(old) && !shared && !aliases.some(alias => labelKey(alias) === labelKey(old))) aliases.push(old);
    return { name: next, aliases };
}

/** → { set: { name? }, problems }. `key`: the person's id; `people`: the people records as the reply sees them; `players`: the player's and the played character's names; `aka`: another name the same line adds. */
export function renameField(fields, { key, people, players = [], aka = '' }) {
    if (fields.name === undefined) return { set: {}, problems: [] };
    const text = clean(fields.name, NAME_MAX);
    const asked = labelKey(text);
    const own = people?.[key];
    const no = problem => ({ set: {}, problems: [`name: ${problem}; not used.`] });
    if (!asked || unknownWord(text) || /^(?:clear|keep)\.?$/i.test(text)) return no(`"${clean(fields.name, 40)}" says nothing`);
    if (asked === labelKey(own?.name)) return no(`${text} is already their name`);
    if (/\{\{\s*(?:user|char)\s*\}\}/i.test(text) || players.map(labelKey).includes(asked)) return no(`${text} is the player or the character you play`);
    const other = Object.entries(people ?? {}).find(([id, record]) => id !== key && [record?.name, ...aliasesOf(record)].map(labelKey).includes(asked));
    if (other) return no(`${text} is already ${clean(other[1]?.name, 40)}`);
    const next = renamedNames(own, text, { key, people }).aliases.map(labelKey);
    const more = labelKey(aka) && labelKey(aka) !== asked && !next.includes(labelKey(aka)) ? 1 : 0;
    if (next.length + more > ALIASES_MAX) return no(`they have ${ALIASES_MAX} other names already, so the old name could not be kept`);
    // A locked list of other names is not written: the rename goes through only when the old name is already kept there as the list stands.
    const locked = (Array.isArray(own?.manualProfileFields) ? own.manualProfileFields : []).includes('aliases');
    if (locked && JSON.stringify(renamedNames(own, text, { key, people }).aliases) !== JSON.stringify(aliasesOf(own))) return { set: {}, problems: ['name is locked by you; not changed.'] };
    return { set: { name: text }, problems: [] };
}
