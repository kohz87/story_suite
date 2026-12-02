// The Studio's game Rules (you, pacing): the rank label and the tempo; groups for the key the pack lacks, and taking a key out when its last value is
// cleared. Edited packs still pass the game's own pack checker. An old pack's `rpg` section is not drawn (it is read and noted, not used).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { editSection } from '../../../studio/edit/game-rules.js';
import { openDoc } from '../../../studio/model/doc.js';
import { apply } from '../../../studio/model/edits.js';
import { validatePack } from '../../../packs/validate.js';

const GAME = JSON.parse(readFileSync(new URL('../../packs/studio/fixtures/game4-mini.json', import.meta.url), 'utf8'));
// A host: the game document, a commit that applies the patches, and a draw of every section the pack has, in the part's order.
function host(extra = {}, more = {}) {
    installFakeDom();
    const content = { ...structuredClone(GAME.content), ...structuredClone(extra) };
    for (const [key, value] of Object.entries(extra)) if (value === undefined) delete content[key];
    const requires = { ...GAME.requires };
    const me = { doc: openDoc({ doc: { ...structuredClone(GAME), requires, content } }), patches: [], kept: {}, problems: [] };
    me.ctx = () => ({ doc: me.doc, kind: 'game', legacy: false, problems: me.problems, focus: null, keep: id => (me.kept[id] ??= {}), go: () => {},
        commit: patches => { me.patches.push(patches); const result = apply(me.doc, patches); if (result.ok) me.doc = result.doc; return result; }, ...more });
    me.draw = () => {
        const c = me.doc.doc.content;
        me.root = document.createElement('div');
        me.root.append(...['you', 'pacing'].filter(key => c[key] !== undefined).flatMap(key => editSection({ key, where: 'content', value: c[key], count: 1 }, me.ctx())));
        return me.root;
    };
    me.content = () => me.doc.doc.content;
    me.check = () => validatePack(me.doc.doc).errors ?? [];
    return me;
}
const field = (root, key) => root.querySelector(`[data-key="${key}"]`);
const edit = (input, value) => { input.value = value; input.dispatch('change'); };
const titles = root => root.querySelectorAll('.gt').map(node => node.textContent);

test('the groups follow the mock, whichever of the two keys the pack has', () => {
    const full = host({ you: { rank: { label: 'Guild rank' } }, pacing: { tempo: 2 } });
    assert.deepEqual(titles(full.draw()), ['Your rank', 'Pace']);
    assert.equal(field(full.root, 'you.rank.label').querySelector('input').value, 'Guild rank');
    assert.equal(field(full.root, 'pacing.tempo').querySelector('input').value, '2');
    const onlyPace = host({ pacing: { tempo: 1 } });
    const root = onlyPace.draw();
    assert.deepEqual(titles(root), ['Your rank', 'Pace']);
    assert.equal(root.querySelectorAll('.st-rules').length, 1, 'one section draws the groups of the key the pack lacks');
    assert.deepEqual(onlyPace.check(), []);
});

test('a value for a key the pack lacks writes the key; clearing the last value takes it out, unless the part would be empty', () => {
    const me = host({ you: undefined, pacing: { tempo: 1 } });
    edit(field(me.draw(), 'you.rank.label').querySelector('input'), ' Guild rank ');
    assert.deepEqual(me.patches.at(-1), [{ op: 'set', path: ['content', 'you'], value: { rank: { label: 'Guild rank' } } }]);
    edit(field(me.draw(), 'pacing.tempo').querySelector('input'), '0.5');
    assert.deepEqual(me.content().pacing, { tempo: 0.5 });
    edit(field(me.draw(), 'you.rank.label').querySelector('input'), '');
    assert.deepEqual(me.patches.at(-1), [{ op: 'remove', path: ['content', 'you'] }]);
    edit(field(me.draw(), 'pacing.tempo').querySelector('input'), '');
    assert.deepEqual(me.patches.at(-1), [{ op: 'remove', path: ['content', 'pacing', 'tempo'] }], 'the last key stays, so the part does too');
    assert.deepEqual(me.content().pacing, {});
    assert.deepEqual(me.check(), []);
});

test('bad values are refused under their field: a label with braces or too long, a tempo past 4', () => {
    const me = host({ you: { rank: { label: 'Guild rank' } }, pacing: { tempo: 1 } });
    const root = me.draw();
    edit(field(root, 'you.rank.label').querySelector('input'), 'Rank {x}');
    assert.equal(field(root, 'you.rank.label').querySelector('.st-problem').textContent, 'No < > { } in it.');
    edit(field(root, 'you.rank.label').querySelector('input'), 'x'.repeat(31));
    assert.equal(field(root, 'you.rank.label').querySelector('.st-problem').textContent, 'At most 30 characters.');
    edit(field(root, 'pacing.tempo').querySelector('input'), '5');
    assert.equal(field(root, 'pacing.tempo').querySelector('.st-problem').textContent, 'Tempo must be a number from 0.25 to 4.');
    assert.equal(me.patches.length, 0);
});

test('there is no row for an old rpg section; a checker problem shows under its row; a pack that cannot be edited, or a key that is not an object, is read-only', () => {
    const me = host({ you: { rank: { label: 'Guild rank' } }, pacing: { tempo: 1 } });
    me.problems = [{ path: 'content.pacing.tempo', message: 'tempo.', level: 'error' }];
    const root = me.draw();
    assert.equal(field(root, 'pacing.tempo').querySelector('.st-problem').textContent, 'tempo.');
    assert.equal(field(root, 'rpg.levelCap'), null);
    const legacy = host({ you: { rank: { label: 'Guild rank' } } }, { legacy: true });
    assert.equal(legacy.draw().querySelector('[data-key="you.rank.label"]'), null);
    installFakeDom();
    const nodes = editSection({ key: 'pacing', where: 'content', value: 2, count: 1 }, { doc: {}, kind: 'game', problems: [], commit: () => ({ ok: true }), keep: () => ({}) });
    assert.equal(nodes[0].querySelector('.st-rules'), null);
});
