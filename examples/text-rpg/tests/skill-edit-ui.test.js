// The Party tab's skill form on a Text RPG character, against the real command: what the view sends must be what textRpg.skillEdit takes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../tests/helpers/ui-fake-dom.js';
import { selectParty } from '../../../ui/select/party.js';
import { skillsCard, skillSheet } from '../../../ui/tabs/party/skills.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { PARTY_SHAPE } from '../../../ui/contract/party.js';
import { rowOf } from '../src/module-parts/sheet-row.js';
import { astra } from './helpers/fake-ctx.js';
import { astraOf, withAstra } from './helpers/host.js';

const pause = () => new Promise(resolve => setTimeout(resolve, 20));
const page = () => globalThis.document.body;
const field = name => page().querySelector(`[data-field="${name}"]`);
const press = async selector => { page().querySelector(selector).click(); await pause(); };
const alertText = () => page().querySelector('[role="alert"]').textContent;

/** The view over a live host: the member as the Party tab reads it now, and a port that runs the real command. */
function viewOf(host) {
    const party = () => selectParty({ actors: host.sdk.query('party.actors'), levels: host.sdk.query('party.levels'), sheet: host.sdk.query('rpg.sheet') });
    const port = { command: (type, payload) => host.sdk.command(type, payload) };
    return { party, port, member: () => party().members[0] };
}

test('Edit, Add and Remove on a Text RPG character work through textRpg.skillEdit, and a rebuild reads the same', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await withAstra();
    try {
        installFakeDom();
        const { party, port, member } = viewOf(host);
        assert.deepEqual(checkShape(party().members[0].skills, [PARTY_SHAPE.members[0].skills[0]]), []);
        const first = astraOf(host).skills[0];
        const before = { ...first };

        skillSheet(member(), member().skills[0], { port });
        await press('.ps-row .ps-b');
        await press('[data-save]');
        assert.deepEqual(astraOf(host).skills[0], before, 'saving an untouched form changes nothing');
        assert.equal(page().querySelector('.pty-ov'), null);

        skillSheet(member(), member().skills[0], { port });
        await press('.ps-row .ps-b');
        field('about').value = 'slips from sight';
        field('stat').value = 'wis';
        field('type').value = 'craft';
        field('cost-pool').value = 'mp';
        field('cost-n').value = '3';
        await press('[data-save]');
        assert.deepEqual(astraOf(host).skills[0], { ...before, about: 'slips from sight', stat: 'wis', type: 'craft', cost: { pool: 'mp', n: 3 } });

        const count = astraOf(host).skills.length;
        skillsCard(member(), { port }).querySelector('.edit').click();
        field('name').value = 'Knots';
        field('stat').value = 'dex';
        await press('[data-save]');
        const added = () => astraOf(host).skills.find(skill => skill.name === 'Knots');
        assert.deepEqual([astraOf(host).skills.length, added().stat, added().type, added().cost], [count + 1, 'dex', 'utility', null]);

        skillSheet(member(), member().skills.find(skill => skill.name === 'Knots'), { port });
        await press('.ps-row .ps-b');
        await press('[data-remove]');
        await press('[data-remove]');
        assert.deepEqual([astraOf(host).skills.length, added()], [count, undefined]);

        const live = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), live, 'rebuild == live');
    } finally {
        host.close();
    }
});

test('the command\'s own refusal shows in the form: a skill removed while its sheet was open, and a slot filled meanwhile', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await withAstra();
    try {
        installFakeDom();
        const { port, member } = viewOf(host);
        const stale = member();
        skillSheet(stale, stale.skills[0], { port });
        await press('.ps-row .ps-b');
        await host.sdk.command('textRpg.skillEdit', { member: 'Astra', name: stale.skills[0].name, remove: true });
        await press('[data-remove]');
        await press('[data-remove]');
        assert.equal(alertText(), `Astra has no skill called ${stale.skills[0].name}.`);
        await press('[data-close]');

        const open = member();
        skillsCard(open, { port }).querySelector('.edit').click();
        for (let at = astraOf(host).skills.length; at < open.skillForm.slots; at += 1) {
            assert.equal((await host.sdk.command('textRpg.skillEdit', { member: 'Astra', name: `Filler ${at}`, stat: 'str' })).ok, true);
        }
        field('name').value = 'One too many';
        field('stat').value = 'str';
        await press('[data-save]');
        assert.equal(alertText(), 'Astra has no free skill slot.');
        await press('[data-close]');

        skillsCard(member(), { port }).querySelector('.edit').click();
        assert.match(page().querySelector('[data-note="no-slot"]').textContent, /No free skill slot/);
    } finally {
        host.close();
    }
});

test('a companion and the fallen get no skill form: the command refuses their skills', () => {
    assert.equal(rowOf(astra({ companion: { source: 'story' } })).skillForm, null);
    assert.equal(rowOf(astra({ fallen: { how: 'cut down' } })).skillForm, null);
    const form = rowOf(astra()).skillForm;
    assert.deepEqual([form.slots, form.types.length, form.nameMax, form.aboutMax, form.costMax], [5, 7, 60, 160, 9]);
});
