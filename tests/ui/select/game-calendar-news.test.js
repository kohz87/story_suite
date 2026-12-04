// The game screen's Calendar gets the world's news through the real selector map: an ended item with no narrated day is on the day it ended.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { makeReader } from '../../../ui/port/sb-port.js';
import { buildSelectors } from '../../../ui/select/build.js';

test('older ended news is on its day in the game screen Calendar, read from a real host', async t => {
  const host = await createHost({ modules: [createModule()] });
  t.after(() => host.done?.());
  await host.send('Hello.', 'The harbour.\n<Changes>\n~ time December 7, 1200, 08:00 am\n</Changes>');
  const real = makeReader(host.sdk);
  const news = [
    { id: 'n1', name: 'Toll keeper killed', state: 'resolved', when: 'December 3, 1200, 6:15 am' },
    { id: 'n2', name: 'Fair', state: 'ongoing', when: 'December 3, 1200, 6:15 am' },
  ];
  const read = (name, args) => (name === 'director.world' ? { ...(real(name, args) ?? {}), news } : real(name, args));
  const { calendar } = buildSelectors(() => host.ctx, host.sdk).game(read);
  assert.ok(calendar, 'the calendar is built');
  const lines = Object.values(calendar.records).flat().map(l => l.text);
  assert.deepEqual(lines, ['Toll keeper killed']);
});
