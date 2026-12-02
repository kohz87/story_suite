// The budgets' use wired through: the sent answer's room and people, Settings › Budgets rows carrying `use`, and Diagnostics › This reply drawing the four bars.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { selectSent } from '../../../ui/select/tools.js';
import { selectSettings } from '../../../ui/select/settings.js';
import { selectDiagnostics } from '../../../ui/select/diagnostics.js';
import { renderDiagnosticsPage } from '../../../ui/settings/diagnostics-page.js';
import { renderRow } from '../../../ui/settings/fields.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { SETTINGS_SHAPE } from '../../../ui/contract/settings.js';
import { HOST_SETTINGS_DEFAULTS, HOST_SETTINGS_SCHEMA } from '../../../core/sdk/constants-parts/host-settings.js';

const size = { tail: 551, static: 900, own: [{ id: 'npc-state-delta', tokens: 700 }, { id: 'npc-state-delta', tokens: 100 }, { id: 'other', tokens: 40 }], total: 2191 };
const read = { size, budget: 1500, room: 5000, dossier: 700, text: 'hello' };
const limits = { tailBudget: 1500, contextShare: 40, maxChangeLines: 150, peopleBlockBudget: 4000 };

test('selectSent carries the room and the NPC State dossier\'s tokens (the capture text is not counted) (none: null room, 0 people)', () => {
  const sent = selectSent(read);
  assert.deepEqual([sent.room, sent.people, sent.total], [5000, 700, 2191]);
  const none = selectSent({ size: { tail: 1, static: 1, own: [], total: 2 }, budget: 1500, text: '' });
  assert.deepEqual([none.room, none.people], [null, 0]);
});

test('Settings › Budgets: each limit row carries its used / limit text, and the view keeps the settings contract', () => {
  const answers = { host: { ...HOST_SETTINGS_DEFAULTS }, schema: HOST_SETTINGS_SCHEMA, defaults: HOST_SETTINGS_DEFAULTS, tools: { sent: read, problems: [], blocked: null }, reply: { changeLines: { read: 23, of: 23 }, helpers: [] } };
  const vm = selectSettings(answers);
  const rows = vm.sections.find(s => s.id === 'budgets').rows;
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map(r => r.use.text), ['551 / 1,500', '44% / 40%', '23 / 150']);
  assert.deepEqual(checkShape(vm, SETTINGS_SHAPE), []);
  assert.equal(selectSettings({ ...answers, tools: null, reply: null }).sections.find(s => s.id === 'budgets').rows[0].use.text, '— / 1,500');
});

test('a row with a use draws its text next to the limit', () => {
  installFakeDom();
  const row = { key: 'host.tailBudget', group: 'Budgets', type: 'num', label: 'Notes per reply', hint: null, value: 1500, default: 1500, options: null, unit: 'tokens', tags: [], wide: false, use: { text: '551 / 1,500', pct: 37, used: 551, color: '#f0b84a' } };
  assert.equal(renderRow(row, {}).querySelector('.use').textContent, '551 / 1,500');
  assert.equal(renderRow({ ...row, use: undefined }, {}).querySelector('.use'), null);
});

test('Diagnostics › This reply draws the four bars, used / limit, in order', () => {
  installFakeDom();
  const view = selectDiagnostics({ problems: { items: [], rebuild: null }, sent: selectSent(read), reply: { changeLines: { read: 23, of: 23 }, helpers: [] }, limits });
  const el = renderDiagnosticsPage(view, {}).find(n => n.querySelector?.('[data-card="budget-use"]'));
  const bars = el.querySelectorAll('[data-card="budget-use"] .brow2');
  assert.deepEqual(bars.map(b => b.dataset.budget), ['tailBudget', 'contextShare', 'maxChangeLines', 'peopleBlockBudget']);
  assert.deepEqual(bars.map(b => b.childNodes[2].textContent), ['551 / 1,500', '44% / 40%', '23 / 150', '700 / 4,000']);
  const none = renderDiagnosticsPage(selectDiagnostics({}), {}).map(n => n.textContent).join(' ');
  assert.ok(none.includes('— / —'));
});
