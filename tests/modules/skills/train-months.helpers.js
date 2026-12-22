// The host of the train-months tests: three Novice skills, Archery at Adept, a story clock at June 2, 1200, and Sai travelling with the reader.
import assert from 'node:assert/strict';
import { begin, reply } from './host-setup.js';
import { createModule } from '../../../modules/director/module.js';

const RANKS = ['Novice', 'Apprentice', 'Adept', 'Expert', 'Master', 'Grandmaster', 'Legend'];
export const NAMES = ['Stealth', 'Lockpicking', 'Tracking'];
export const points = (host, name) => { const row = host.sdk.query('skills.list', {}).find(each => each.name === name); return RANKS.indexOf(row.rankName) * 100 + row.progress; };
export const abilityPoints = (host, name) => { const row = host.sdk.query('people.skill', { id: 'npc_sai', name }); return row.rank * 100 + row.progress; };
export const all = host => NAMES.map(name => points(host, name));
export const train = (name, sessions, who) => `~ train ${name}${sessions ? ` | sessions: ${sessions}` : ''}${who ? ` | who: ${who}` : ''}`;
/** A reply that moves the clock to `date` and trains by `lines`. */
export const skip = (date, ...lines) => reply('Time passes.', `~ time ${date}, 08:00 am`, ...lines);
export const receipts = host => host.ctx.chat.at(-1).extra.storySuite?.receipts ?? [];

export async function start(t, extra = [], modules = []) {
    let sdk;
    const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
    const made = await begin(t, [director, ...modules]);
    sdk = made.host.sdk;
    made.host.settings.set('story-director', 'tracker.maxJump', 3650); // (the longest jump the reader allows is 30 days until they raise it)
    await made.host.send('Begin.', reply('The yard is dark.', '~ time June 2, 1200, 08:00 am'));
    const skills = [...NAMES.map(name => ({ name, rank: 'Novice' })), ...extra];
    assert.equal((await sdk.command('skills.apply', { write: 'wr_train001', skills }, { cause: 'ui' })).ok, true);
    const last = () => made.host.ctx.chat.length - 1;
    const reread = async (at = last()) => { const done = await made.host.sdk.reread(at); assert.equal(done.ok, true, done.message); };
    const companion = async abilities => {
        const { source } = await sdk.timeline.head({});
        const done = await sdk.command('people.write', { v: 1, source: { sid: source.sid, swipeKey: source.swipeKey }, view: { v: 1, order: ['npc_sai'], npcs: { npc_sai: { id: 'npc_sai', name: 'Sai', withYou: true, abilities } } } }, { cause: 'ui' });
        assert.equal(done.ok, true, done.message);
    };
    return { ...made, reread, companion, last };
}
