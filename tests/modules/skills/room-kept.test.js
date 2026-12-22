// The number a skill keeps for its container after a middle delete: what is live equals a Re-read of the replies left, whichever reply is deleted, for a
// skill made now and for one saved before its words were kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { begin, reply } from './host-setup.js';

const HOLLOW = 'Stores unattended nonliving matter by focused touch; 20 more per rank; time runs on inside';
const room = host => (host.sdk.query('skills.rooms', {}) ?? []).find(row => row.name === 'Hollow')?.room ?? null;
const apply = async (host, write, fields) => { const done = await host.sdk.command('skills.apply', { write, skills: [fields] }, { cause: 'ui' }); assert.equal(done.ok, true, done.message); };
const idOf = host => host.sdk.query('skills.list', {}).find(row => row.name === 'Hollow').id;

// The stored chat as a build before this one wrote it: no row keeps its words.
function strip(value) {
    if (Array.isArray(value)) value.forEach(strip);
    else if (value && typeof value === 'object') {
        if ('points' in value && 'description' in value) { delete value.said; delete value.first; }
        Object.values(value).forEach(strip);
    }
    return value;
}

// A chat with Hollow at Adept (60), then a reply for each of `words`; → where each of those replies is.
async function story(t, saved, words) {
    let { host } = await begin(t);
    await apply(host, 'wr_hollow01', { name: 'Hollow', rank: 'Adept', description: HOLLOW });
    if (saved) {
        host = await reload(createHost, strip({ chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }), [checksModule, skillsModule], {});
        t.after(() => host.close());
        const row = Object.values(host.head().domains.skills.skills).find(each => each.name === 'Hollow');
        assert.deepEqual([row.said, row.first, room(host)], [undefined, undefined, 60]);
    }
    for (const said of words) await host.send(`(OOC: change the description of Hollow to: ${said})`, reply(`Done: ${said}.`, `~ skill Hollow | desc: ${said}`));
    return { host, at: said => host.ctx.chat.findIndex(message => !message.is_user && message.mes.includes(`Done: ${said}.`)) };
}
async function agrees(host, last, wanted, label) {
    assert.equal(room(host), wanted, `${label}: live`);
    const live = JSON.stringify(host.head().domains.skills);
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head().domains.skills), live, `${label}: a rebuild`);
    assert.equal((await host.sdk.reread(last)).ok, true);
    assert.equal(room(host), wanted, `${label}: a Re-read`);
    assert.equal(JSON.stringify(host.head().domains.skills), live, `${label}: the same state`);
}

for (const saved of [false, true]) {
    const who = saved ? 'a skill saved before' : 'a new skill';
    test(`${who}: two rewordings with no number, the first deleted`, async t => {
        const { host, at } = await story(t, saved, ['a quiet place', 'a hush']);
        assert.equal(room(host), 60);
        await host.st.deleteMessage(at('a quiet place'));
        await agrees(host, at('a hush'), 60, 'delete');
    });
    test(`${who}: the reply that set the number deleted`, async t => {
        const { host, at } = await story(t, saved, ['holds 300', 'a hush']);
        assert.equal(room(host), 300);
        await host.st.deleteMessage(at('holds 300'));
        await agrees(host, at('a hush'), 60, 'delete');
    });
    test(`${who}: the same number in other words outlives the first reply that said it`, async t => {
        const { host, at } = await story(t, saved, ['holds 300', 'A hall; holds 300', 'a hush']);
        await host.st.deleteMessage(at('holds 300'));
        await agrees(host, at('a hush'), 300, 'delete');
    });
    test(`${who}: the words first dropped by an Edit, its reply deleted`, async t => {
        const { host, at } = await story(t, saved, []);
        await host.send('On.', 'The gate.');
        const edited = host.ctx.chat.length - 1;
        await apply(host, 'wr_hollow02', { id: idOf(host), description: 'plain' });
        await host.send('(OOC: change the description of Hollow to: a hush)', reply('Done: a hush.', '~ skill Hollow | desc: a hush'));
        await host.st.deleteMessage(edited);
        await agrees(host, at('a hush'), 60, 'delete');
    });
}
