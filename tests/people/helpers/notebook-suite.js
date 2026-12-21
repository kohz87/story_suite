// The real Story Director and the real NPC State on one synthetic host (ready-suite.js's Oren and Sister Temiwa, with pack secrets) and Bram, who has none,
// so the story may make one up for him. `notebook: false`: the Director without its notebook part, as it was before it. Readers for the notebook, the
// prompts sent, and `make` (the notebook call's step, as it sends it after the newest reply). `parts`: further Director parts for the test ([id, part]).
import { suite } from './pacing-suite.js';
import { people, WORLD } from './ready-suite.js';
import { createModule, PARTS } from '../../../modules/director/module.js';

const blank = { trust: 0, affection: 0, desire: 0, tension: 0 };
export const person = (id, name, more = {}) => ({ id, name, aliases: [], present: true, memories: [], memoryStamps: {}, relationship: { ...blank }, seenCount: 9, ...more });
export const BRAM = 'npc_bram';
// (made up for a test: a pack's secret is never quoted)
export const SECRET = 'He sold his brother\'s boat to pay a gambling debt.';
export const CLUES = ['Bram rubs an old rope burn on his palm.', 'Bram never sits facing the harbour.'];
export const withBram = (more = {}) => ({ ...people(), [BRAM]: person(BRAM, 'Bram', more) });

export async function notebookSuite({ on = true, notebook = true, records = withBram(), trust = { Oren: 12, 'Sister Temiwa': 12 }, settings = {}, parts: more = [] } = {}) {
    let sdk = null;
    const live = { settings: id => sdk?.settings?.(id) ?? null, substitute: text => sdk?.substitute?.(text), feature: id => sdk?.feature?.(id), flag: name => sdk?.flag?.(name) === true, chat: () => s?.host.ctx.chat ?? [] };
    let s = null;
    const parts = [...PARTS.filter(([name]) => notebook || name !== 'notebook'), ...more];
    s = await suite({ lines: true, clock: false, records, features: { [WORLD]: true }, modules: [createModule({ parts, host: live })], st: { contextSize: 200000 }, moduleSettings: { 'story-director': { 'ready.on': on, ...settings } } });
    const { host } = s;
    sdk = host.sdk;
    for (const [name, value] of Object.entries(trust)) await host.sdk.command('npc.set', { name, meters: { trust: value } });
    let from = 0;
    const logged = run => async (...args) => { from = host.st.promptLog.length; return run(...args); };
    const sent = () => Object.fromEntries(host.st.promptLog.slice(from).filter(entry => entry.value).map(entry => [entry.key, entry.value]));
    const head = () => host.head().domains;
    const now = () => head().ready?.now?.[0] ?? null;
    const rows = () => Object.values(head().ready?.rows ?? {}).sort((a, b) => a.turn - b.turn);
    // A reply with its own words, and the reader's message before it.
    const tell = logged(async (text, lines = [], user = 'And then?') => { await host.send(user, `${text}${lines.length ? `\n\n<Changes>\n${lines.join('\n')}\n</Changes>` : ''}`); await s.adapter.ticked(); });
    const sid = () => host.store.carrierSid(host.store.headIndex());
    const make = (who = BRAM, text = SECRET, clues = CLUES, at = sid()) => host.sdk.command('director.notebook.made', { sid: at, person: who, text, clues }, { background: true });
    const rebuilt = why => { const was = JSON.stringify(head()); host.store.rebuild(); if (JSON.stringify(head()) !== was) throw new Error(`rebuild differs: ${why}`); };
    return {
        ...s, say: logged(s.say), swipe: logged(s.swipe), cont: logged(text => host.cont(text)), tell, sent, tail: () => sent().story_suite_tail_1 ?? '',
        set: (key, value) => host.settings.set('story-director', key, value), head, book: () => head().notebook, now, rows, sid, make, rebuilt,
        out: () => rows().map(row => [row.event ?? row.person.slice(4), row.turn, row.out]), q: (name, args = {}) => host.sdk.query(name, args),
        problems: () => (host.store.problems?.() ?? []).map(item => item.message),
    };
}
