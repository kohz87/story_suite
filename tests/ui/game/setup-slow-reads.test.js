// Settings reads its slow figures only for the page that shows them: the next prompt's size for Budgets, the token figures for What the suite tracks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createSetupController } from '../../../ui/game/setup-controller.js';
import { buildSettings } from '../../../ui/fixtures/settings.js';

// The settings view as the port gives it: without `costs` the presets have no figures, without `sent` a use is a dash.
function make() {
  const doc = installFakeDom();
  const asked = [];
  const now = { use: '10 / 1,500', tokens: 4321 };
  const view = (name, args = {}) => {
    if (name !== 'settings') return null;
    asked.push([args.sent !== false && 'sent', args.costs !== false && 'costs'].filter(Boolean).join('+'));
    const vm = buildSettings();
    for (const p of vm.modules.presets) p.tokens = args.costs === false ? null : now.tokens;
    vm.sections.find(s => s.id === 'budgets').rows[0].use = { text: args.sent === false ? '— / 1,500' : now.use };
    return vm;
  };
  const quick = { sent: false, costs: false };
  const ctl = createSetupController({ snapshot: () => ({ ...view('settings', quick), costs: false }), view, actions: { onChange: () => ({ ok: true }) } });
  const text = () => { const box = doc.createElement('div'); for (const node of ctl.nodes().flat()) box.appendChild(node); return box.textContent; };
  return { ctl, text, asked, now };
}

test('the first page drawn already has the token figures, also after other pages were shown', () => {
  const { ctl, text } = make();
  assert.match(text(), /4,321 tokens/);
  ctl.pick('people');
  text();
  ctl.pick('suite');
  assert.match(text(), /4,321 tokens/);
});

test('the next prompt is built only when a Budgets row shows; a write reads the use again', () => {
  const { ctl, text, asked, now } = make();
  for (const id of ['people', 'suite', 'look']) { ctl.pick(id); text(); }
  assert.equal(asked.some(a => a.includes('sent')), false);
  ctl.pick('budgets');
  assert.match(text(), /10 \/ 1,500/);
  assert.equal(asked.filter(a => a.includes('sent')).length, 1);
  now.use = '20 / 1,500';
  ctl.sync('host.tailBudget');
  assert.match(text(), /20 \/ 1,500/);
});

test('a use that could not be read is read again when the page shows next', () => {
  const { ctl, text, now } = make();
  ctl.pick('budgets');
  now.use = '— / 1,500';
  assert.match(text(), /— \/ 1,500/);
  now.use = '30 / 1,500';
  ctl.pick('people');
  text();
  ctl.pick('budgets');
  assert.match(text(), /30 \/ 1,500/);
  ctl.setQuery('notes per reply');
  now.use = '— / 1,500';
  ctl.sync('host.tailBudget');
  assert.match(text(), /— \/ 1,500/, 'a search with a failed read draws too');
});

test('a search that finds a Budgets row shows its use', () => {
  const { ctl, text } = make();
  ctl.setQuery('notes per reply');
  assert.match(text(), /10 \/ 1,500/);
});
