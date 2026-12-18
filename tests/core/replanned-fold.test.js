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

test('a limit note with the same words as an earlier one is listed once, as the newest; another note or a receipt row stays', async t => {
    const host = await createHost();
    t.after(() => host.close());
    host.turn.report({ code: 'LIMITED', quiet: true, module: 'story-block', index: 3, message: 'Your look was cut to 120 characters.' });
    host.turn.report({ code: 'REFUSED', quiet: true, module: 'skills', index: 3, message: 'refused' });
    host.turn.report({ code: 'LIMITED', quiet: true, module: 'story-block', index: 4, message: 'Your outfit was cut to 120 characters.' });
    host.turn.report({ code: 'LIMITED', quiet: true, module: 'story-block', index: 5, message: 'Your look was cut to 120 characters.' });
    host.turn.report({ code: 'LIMITED', quiet: true, module: 'story-block', index: 6, kind: 'notUsed', reason: 'r', message: 'Your look was cut to 120 characters.' });
    assert.deepEqual(host.turn.problems().map(row => [row.message, row.index]), [['refused', 3], ['Your outfit was cut to 120 characters.', 4], ['Your look was cut to 120 characters.', 5], ['Your look was cut to 120 characters.', 6]]);
});

test('the Diagnostics count leaves the "planned again" note out', () => {
    const count = items => selectDiagnostics({ problems: { items, rebuild: null } }).needs.count;
    assert.equal(count([{ code: 'REPLANNED' }, { code: 'LIMITED' }]), 1);
    assert.equal(count([{ code: 'REPLANNED' }]), 0);
});
