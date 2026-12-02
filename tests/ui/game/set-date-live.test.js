// The Calendar page's Set date and time on a real engine through the live port: `director.clock` reaches the Director, and the game view's clock follows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { activeEditWindow, editWindowButton } from '../helpers/edit-window.js';
import { buildCalendarPage } from '../../../ui/game/calendar/calendar-page.js';

const tick = () => new Promise(resolve => { setImmediate(resolve); });
const reply = (text, lines) => `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>`;

test('Set date and time moves the story clock, and a rebuild keeps it', async t => {
  t.mock.method(console, 'warn', () => {});
  installFakeDom();
  let host = null;
  const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text), chat: () => host?.ctx.chat ?? [] } });
  host = await createHost({ modules: [module] });
  try {
    await host.send('Hello.', reply('The road.', ['~ time March 3, 1200, 08:00 am']));
    const port = createSbPort({ sdk: host.sdk, selectors: buildSelectors(() => host.ctx, host.sdk) });
    assert.equal(port.can('director.clock'), true);
    const view = () => port.view('game').calendar;
    assert.equal(view().now.day, 3);
    const answers = [];
    const page = buildCalendarPage(view(), { command: async (name, payload) => { const answer = await port.command(name, payload); answers.push(answer); return answer; } });
    page.querySelector('[data-act="set-date"]').click();
    activeEditWindow().querySelector('input[type="number"]').value = '9';
    editWindowButton('save').click();
    await tick();
    await tick();
    assert.equal(answers[0]?.ok, true, answers[0]?.message);
    assert.deepEqual([view().now.month, view().now.day, view().now.minutes], [3, 9, 8 * 60]);
    host.store.rebuild();
    assert.equal(view().now.day, 9);
  } finally { host.close(); }
});
