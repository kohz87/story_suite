// The game view in parts: each part is what the whole view has, read once, read again by a new set, and kept from before when it cannot be read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { selectJournal } from '../../../ui/select/journal.js';
import { calendarModel } from '../../../ui/select/game-calendar.js';
import { gameParts } from '../../../ui/game/game-parts.js';

const said = (text, lines = []) => `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const NAMES = ['head', 'home', 'people', 'calendar', 'story', 'pulse'];

test('every part equals that part of the whole view, after each reply', async t => {
  const host = await createHost({ modules: [createModule()] });
  t.after(() => host.close());
  const port = createSbPort({ sdk: host.sdk, selectors: buildSelectors(() => host.ctx, host.sdk) });
  const same = () => {
    const whole = port.view('game');
    assert.deepEqual(Object.keys(whole), NAMES);
    for (const part of NAMES) assert.deepEqual(port.view('game', { part }), { [part]: whole[part] }, part);
    return whole;
  };
  same();
  await host.send('Hello.', said('The harbour.', ['~ time December 7, 1200, 08:00 am', '+ clock Thaw — the ice goes | due: December 9', '+ quest Find the bell — it rang at night']));
  const first = same();
  await host.send('On.', said('The road.', ['~ time December 8, 1200, 09:00 am']));
  const second = same();
  assert.notDeepEqual(second.calendar.now, first.calendar.now, 'the next reply moved the calendar');
  const read = (name, args) => host.sdk.query(name, args);
  const journal = selectJournal(read, {});
  assert.equal(journal.quests.length, 1);
  assert.deepEqual(second.calendar, calendarModel({ ...journal, news: [] }, read('director.time', {})), 'the page has no use for the quests it does not read');
  assert.deepEqual(port.view('game', { part: 'toString' }), {}, 'an unknown part is nothing');
});

test('a part is read once per set; a new set reads it again; one that fails keeps what was there', () => {
  let n = 0;
  let broken = false;
  const port = { view: (name, { part }) => (broken ? null : { [part]: part === 'calendar' ? null : `${part} ${(n += 1)}` }) };
  const one = gameParts(port);
  assert.deepEqual([one.part('story'), one.part('story')], ['story 1', 'story 1']);
  assert.deepEqual([one.has('calendar'), one.part('calendar')], [true, null], 'a story with no calendar is an answer');
  const two = gameParts(port, one);
  assert.equal(two.part('story'), 'story 2');
  broken = true;
  const three = gameParts(port, two);
  assert.equal(three.part('story'), 'story 2');
  assert.deepEqual([three.has('pulse'), three.part('pulse')], [false, null]);
});
