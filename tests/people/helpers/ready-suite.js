// The real Story Director and the real NPC State on one synthetic host, with two people who have made-up pack secrets: Oren (two) and Sister Temiwa (one).
// `asks` given: the test asks (the payloads of the next replies, in order) instead of the Director's own choice.
import { suite, dossiers } from './pacing-suite.js';
import { createModule, PARTS } from '../../../modules/director/module.js';
import { normalizeSecrets } from '../../../modules/people/meters/npc-meters.js';

export const WORLD = 'story-director.world-events';
export const OREN = [
    { packId: 'rite', gate: 'meter trust >= 10', text: 'He forged the last rite of the old prior', title: 'The rite', from: 'pack' },
    { packId: 'paid', gate: 'meter trust >= 40', text: 'The steward paid him for it in silver.', title: 'The silver', from: 'pack' },
];
export const TEMIWA = [{ packId: 'veil', gate: 'meter trust >= 10', text: 'She left her order by night, over the wall.', title: 'The wall', from: 'pack' }];
const ids = notes => normalizeSecrets(notes).map(note => note.id);
export const [RITE, PAID] = ids(OREN);
export const [VEIL] = ids(TEMIWA);

export function people({ oren = {}, temiwa = {} } = {}) {
    const all = dossiers();
    Object.assign(all.npc_oren, { secrets: OREN, seenCount: 9 }, oren);
    Object.assign(all.npc_temiwa, { secrets: TEMIWA, seenCount: 9 }, temiwa);
    return all;
}

export async function readySuite({ asks = null, on = true, records = people(), trust = { Oren: 12, 'Sister Temiwa': 12 }, settings = {}, features = {}, modules = [], contextSize = 200000 } = {}) {
    const own = ([name, part]) => (name !== 'ready' || !asks ? [name, part] : [name, { ...part, hooks: { ...part.hooks, beforeGenerate: (view, info) => (info.commit === false || !asks.length ? undefined : { commands: [{ type: 'director.ready.ask', payload: { at: view.chat.length - (info.type === 'swipe' ? 1 : 0), ...asks.shift() } }] }) } }]);
    const s = await suite({ lines: true, clock: false, records, features: { [WORLD]: true, ...features }, modules: [createModule({ parts: PARTS.map(own) }), ...modules], st: { contextSize }, moduleSettings: { 'story-director': { 'ready.on': on, ...settings } } });
    const { host } = s;
    const set = (key, value) => host.settings.set('story-director', key, value);
    for (const [name, value] of Object.entries(trust)) await host.sdk.command('npc.set', { name, meters: { trust: value } });
    const ready = () => host.head().domains.ready;
    const now = () => ready()?.now?.[0] ?? null;
    const rows = () => Object.values(ready()?.rows ?? {}).sort((a, b) => a.turn - b.turn);
    const problems = () => (host.store.problems?.() ?? []).map(item => item.message);
    const told = () => host.sdk.query('npc.meters', { name: 'Oren' })?.unlocked ?? [];
    return { ...s, set, ready, now, rows, out: () => rows().map(row => [row.person.slice(4), row.turn, row.out, ...(row.own ? ['own'] : [])]), problems, told };
}
