import test from 'node:test';
import assert from 'node:assert/strict';
import { createDataModulesPart } from '../../../modules/data-modules/part.js';

test('block edits call the supplied restore reader without a receiver', () => {
    const receivers = [];
    const part = createDataModulesPart({ restore: function () {
        receivers.push(this);
        return { state: this === undefined ? 'pending' : 'idle' };
    } });
    const ctx = { cause: 'ui', caller: null, fail: (code, message) => ({ ok: false, code, message }) };

    const result = part.commands['dm.define'](ctx, { definition: { slug: 'hero' } });

    assert.equal(result.code, 'RESTORE_PENDING');
    assert.deepEqual(receivers, [undefined]);
});
