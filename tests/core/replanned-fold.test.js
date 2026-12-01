// The "planned again" note after a delete is one row (the newest), however many deletes there were, and Diagnostics does not count it as a problem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../testkit/index.js';
import { selectDiagnostics } from '../../ui/select/diagnostics.js';

test('REPLANNED rows fold into the newest one; other rows stay', async t => {
    const host = await createHost();
    t.after(() => host.close());
    host.turn.report({ code: 'REPLANNED', quiet: true, message: 'first' });
    host.turn.report({ code: 'LIMITED', quiet: true, message: 'kept' });
    host.turn.report({ code: 'REPLANNED', quiet: true, message: 'second' });
    host.turn.report({ code: 'REPLANNED', quiet: true, message: 'third' });
    const rows = host.turn.problems();
    assert.deepEqual(rows.map(row => row.message), ['kept', 'third']);
});

test('the Diagnostics count leaves the "planned again" note out', () => {
    const count = items => selectDiagnostics({ problems: { items, rebuild: null } }).needs.count;
    assert.equal(count([{ code: 'REPLANNED' }, { code: 'LIMITED' }]), 1);
    assert.equal(count([{ code: 'REPLANNED' }]), 0);
});
