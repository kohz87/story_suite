// A cast secret's optional `sign`: one line the pack carries through the install check to packs.content, 12 to 120 characters of plain text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contentOf } from '../../packs/content.js';
import { WORLD_CAST_LIMITS } from '../../packs/limits.js';
import { exportJson } from '../../studio/export.js';
import { openPicked } from '../../studio/load.js';
import { check, sample } from './helpers/world-pack-sample.js';

const SIGN = 'Sir Lothar rubs soot from his thumb with a dry little rasp.';

/** The sample with Sir Lothar's one secret changed by `extra`. */
function packWith(extra, base = { id: 'letter', gate: 'stage >= "Trusted"', text: 'He burned the letter.' }) {
    const pack = structuredClone(sample);
    pack.content.cast[1].secrets = [{ ...base, ...extra }];
    return pack;
}
const lothar = result => contentOf([result.pack], 'cast').find(person => person.id === 'sir-lothar');
const said = result => [...(result.errors ?? []), ...(result.warnings ?? [])].map(item => item.message).join('\n');

test('sign survives install and reaches packs.content, on one line', () => {
    const result = check(packWith({ sign: SIGN, writes_fact: 'letter-gone' }));
    assert.equal(result.ok, true, said(result));
    assert.deepEqual(lothar(result).secrets, [{ id: 'letter', gate: 'stage >= "Trusted"', text: 'He burned the letter.', writes_fact: 'letter-gone', sign: SIGN }]);
    assert.equal(lothar(check(packWith({ sign: ` ${SIGN.replace(' with ', '\nwith ')} ` }))).secrets[0].sign, SIGN);
});

test('sign of 11 or 121 characters refused, 12 and 120 kept; it must be plain text', () => {
    assert.deepEqual([WORLD_CAST_LIMITS.signMin, WORLD_CAST_LIMITS.sign], [12, 120]);
    for (const length of [12, 120]) assert.equal(lothar(check(packWith({ sign: 'a'.repeat(length) }))).secrets[0].sign.length, length);
    for (const sign of ['a'.repeat(11), 'a'.repeat(121), `${'a'.repeat(11)}   `, 'He hums {{user}} a tune.', '', null, 5, ['He hums a tune.']]) {
        const result = check(packWith({ sign }));
        assert.match(said(result), /secrets\[0\]\.sign must be plain text of 12 to 120 characters/, JSON.stringify(sign));
        assert.equal(lothar(result), undefined, 'that person is refused alone, as for any bad secret');
    }
});

test('pack without signs is valid and gains no key; an old-form secret takes none', () => {
    const plain = check(packWith({}));
    assert.equal(plain.ok, true, said(plain));
    assert.equal('sign' in lothar(plain).secrets[0], false);
    const old = check(packWith({ sign: SIGN }, { title: 'Old', text: 'Old secret.', meter: 'trust', at: 40 }));
    assert.match(said(old), /"sign" is not a secret field here/);
});

test('the Studio opens and exports a pack with a sign unchanged', async () => {
    const pack = packWith({ sign: SIGN });
    const opened = await openPicked([new File([JSON.stringify(pack)], 'pack.json', { type: 'application/json' })]);
    assert.equal(opened.ok, true, opened.message);
    const out = exportJson(opened);
    const text = typeof out.text === 'string' ? out.text : new TextDecoder().decode(out.bytes);
    assert.deepEqual(JSON.parse(text).content.cast[1].secrets, pack.content.cast[1].secrets);
});
