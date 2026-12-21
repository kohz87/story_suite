// The real Story Director and the real NPC State on one synthetic host, with two people who have made-up pack secrets: Oren (two) and Sister Temiwa (one).
// `asks` given: the test asks (the payloads of the next replies, in order) instead of the Director's own choice. `part: false`: the Director
// as it was before it had this part and the background lives. `parts`: further parts for the test ([id, part]). `edit`: each real part ([id, part]) as the
// test has it (a wrapped one, or null to leave it out).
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

export async function readySuite({ asks = null, on = true, records = people(), trust = { Oren: 12, 'Sister Temiwa': 12 }, settings = {}, features = {}, modules = [], contextSize = 200000, part = true, parts = [], edit = entry => entry, core = {} } = {}) {
    const own = ([name, part]) => (name !== 'ready' || !asks ? [name, part] : [name, { ...part, hooks: { ...part.hooks, beforeGenerate: (view, info) => (info.commit === false || !asks.length ? undefined : { commands: [{ type: 'director.ready.ask', payload: { at: view.chat.length - (info.type === 'swipe' ? 1 : 0), ...asks.shift() } }] }) } }]);
    // (a running SillyTavern has the live sdk; here the module is handed this host's)
    let sdk = null;
    const live = { settings: id => sdk?.settings?.(id) ?? null, substitute: text => sdk?.substitute?.(text), feature: id => sdk?.feature?.(id), flag: name => sdk?.flag?.(name) === true, chat: () => s?.host.ctx.chat ?? [] };
    let s = null;
    s = await suite({ lines: true, clock: false, records, features: { [WORLD]: true, ...features }, modules: [createModule({ parts: [...PARTS.filter(([name]) => part || !['ready', 'lives'].includes(name)).map(own).map(edit).filter(Boolean), ...parts], host: live }), ...modules], st: { contextSize }, core, moduleSettings: { 'story-director': { 'ready.on': on, ...settings } } });
    const { host } = s;
    sdk = host.sdk;
    const set = (key, value) => host.settings.set('story-director', key, value);
    for (const [name, value] of Object.entries(trust)) await host.sdk.command('npc.set', { name, meters: { trust: value } });
    const ready = () => host.head().domains.ready;
    const now = () => ready()?.now?.[0] ?? null;
    const rows = () => Object.values(ready()?.rows ?? {}).sort((a, b) => a.turn - b.turn);
    const problems = () => (host.store.problems?.() ?? []).map(item => item.message);
    // Every prompt text sent for the last reply, by key; `tail` the one at the end.
    let from = 0;
    const logged = run => async (...args) => { from = host.st.promptLog.length; return run(...args); };
    const sent = () => Object.fromEntries(host.st.promptLog.slice(from).filter(entry => entry.value).map(entry => [entry.key, entry.value]));
    const tail = () => sent().story_suite_tail_1 ?? '';
    // A reply with its own words (say writes "The story goes on."), and the reader's message before it.
    const tell = logged(async (text, lines = [], user = 'And then?') => { await host.send(user, `${text}${lines.length ? `\n\n<Changes>\n${lines.join('\n')}\n</Changes>` : ''}`); await s.adapter.ticked(); });
    const told = () => host.sdk.query('npc.meters', { name: 'Oren' })?.unlocked ?? [];
    return { ...s, say: logged(s.say), swipe: logged(s.swipe), cont: logged(text => host.cont(text)), regenerate: logged(text => host.regenerate(text)), tell, set, ready, now, rows, out: () => rows().map(row => [row.event ?? row.person.slice(4), row.turn, row.out, ...(row.own ? ['own'] : [])]), problems, told, sent, tail };
}
