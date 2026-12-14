// The fast reads keep the answers of the slow ones: parsePath's remembered keys (each read its own copy, errors every time) and
// settings.value(id, key), which must equal settings(id)[key] through the pack-currency and rule-overlay wrappers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePath } from '../../core/ops/paths.js';
import { createSettings } from '../../core/sdk/settings.js';
import { withPackCurrency } from '../../core/runtime/start.js';
import { withRuleOverlay } from '../../core/timeline/overlay.js';
import { HOST_DOMAIN } from '../../core/timeline/gate.js';

test('parsePath gives the same keys on every read, each a copy, and throws every time on a bad path', () => {
    const first = parsePath('/domains/people/npcs/npc_pell~1x~0y');
    assert.deepEqual(first, ['domains', 'people', 'npcs', 'npc_pell/x~y']);
    first.push('changed');
    assert.deepEqual(parsePath('/domains/people/npcs/npc_pell~1x~0y'), ['domains', 'people', 'npcs', 'npc_pell/x~y']);
    assert.deepEqual(parsePath(''), []);
    for (let i = 0; i < 2; i++) {
        assert.throws(() => parsePath('domains'), /must start/);
        assert.throws(() => parsePath('/a/~2'), /~/);
        assert.throws(() => parsePath('/__proto__'), /__proto__/);
        assert.throws(() => parsePath(7), /text/);
    }
});

test('parsePath stays right past the number of paths it remembers', () => {
    for (let i = 0; i < 5000; i++) assert.deepEqual(parsePath(`/a/${i}`), ['a', String(i)]);
    assert.deepEqual(parsePath('/a/1'), ['a', '1']);
});

const CORE = 'story-block';
function chain({ stored = {}, overlay = null, offer = null } = {}) {
    const modules = {
        [CORE]: { settings: { defaults: { currency: 'Gold', currencyShort: '', currencyPlural: '', coins: [], chatterMax: 3, nested: { a: 1 } }, rules: ['chatterMax'] } },
        other: { settings: { defaults: { level: 2 } } },
    };
    const registry = { module: id => modules[id] ?? null };
    const root = { storySuite: { modules: { [CORE]: stored }, core: {} } };
    const base = createSettings({ root: () => root, registry });
    const state = { domains: { [HOST_DOMAIN]: overlay ? { ruleSettings: { [CORE]: overlay } } : {} } };
    return withRuleOverlay(withPackCurrency(base, () => offer), { registry, state: () => state });
}

test('settings.value(id, key) is settings(id)[key]: stored, default, missing, a rule overlay and the pack currency', () => {
    const cases = [
        chain(),
        chain({ stored: { chatterMax: 7, nested: { a: 2 } } }),
        chain({ overlay: { chatterMax: 9 } }),
        chain({ stored: { chatterMax: 4 }, overlay: { chatterMax: 5 } }),
        chain({ offer: { name: 'Crowns', short: 'cr', plural: 'Crowns', coins: [{ name: 'crown', value: 1 }] } }),
        chain({ stored: { currency: 'Marks' }, offer: { name: 'Crowns', short: 'cr' } }),
    ];
    for (const settings of cases) {
        for (const id of [CORE, 'other', 'missing']) {
            const whole = settings(id);
            for (const key of ['currency', 'currencyShort', 'currencyPlural', 'coins', 'chatterMax', 'nested', 'level', 'none']) {
                assert.deepEqual(settings.value(id, key), whole[key], `${id}.${key}`);
            }
        }
    }
});

test('settings.value hands out a copy, never the stored value', () => {
    const settings = chain({ stored: { nested: { a: 2 } } });
    settings.value(CORE, 'nested').a = 99;
    assert.equal(settings(CORE).nested.a, 2);
});
