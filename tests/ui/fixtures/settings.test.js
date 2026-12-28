import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildSettings } from '../../../ui/fixtures/settings.js';

const rowsOf = vm => vm.sections.flatMap(s => s.rows);

describe('buildSettings', () => {
  it('lists the sections the live view-model has, the special pages marked', () => {
    const vm = buildSettings();
    assert.deepEqual(vm.sections.map(s => s.id), ['start', 'look', 'people', 'bag', 'world', 'director', 'money', 'extras', 'models', 'addons', 'prompts', 'budgets', 'help']);
    assert.deepEqual(vm.sections.filter(s => s.special).map(s => [s.id, s.special]), [['start', 'start'], ['models', 'models'], ['prompts', 'prompts'], ['help', 'help']]);
  });

  it('row keys are unique and every row carries its value and its default', () => {
    const rows = rowsOf(buildSettings());
    assert.equal(new Set(rows.map(r => r.key)).size, rows.length);
    for (const r of rows.filter(x => x.type !== 'info' && x.default !== null)) assert.deepEqual(r.value, r.default, r.key);
  });

  it('keeps the pacing numbers: tier caps 1/2/3/6, daily 3/1/1/1, ceiling 15', () => {
    const rows = rowsOf(buildSettings());
    const byKey = Object.fromEntries(rows.map(r => [r.key, r]));
    assert.deepEqual(byKey['people.tierCaps'].value, { Ordinary: 1, Meaningful: 2, Major: 3, Extreme: 6 });
    assert.deepEqual(byKey['people.daily'].value, { Ordinary: 3, Meaningful: 1, Major: 1, Extreme: 1 });
    assert.equal(byKey['people.ceiling'].value, 15);
    assert.equal(byKey['world.daysWhole'].value, 14);
    assert.equal(byKey['world.daysAll'].value, 120);
  });

  it('the plan-spoiler row keeps its merged tag; the Look has no Panel style or Glass strength', () => {
    const rows = rowsOf(buildSettings());
    const byKey = Object.fromEntries(rows.map(r => [r.key, r]));
    assert.ok(byKey['director.hideBehind'].tags.includes('merged:D12'));
    assert.equal(byKey['host.panelStyle'], undefined);
    assert.equal(byKey['host.glassStrength'], undefined);
    assert.ok(byKey['host.font']);
  });

  it('modules: four modules in each set, all on by default, new chats start on', () => {
    const { modules } = buildSettings();
    assert.deepEqual(Object.keys(modules.chat), ['people', 'world', 'director', 'extras']);
    assert.deepEqual(Object.keys(modules.newChats), Object.keys(modules.chat));
    assert.equal(modules.chat.extras.on, true);
    assert.equal(modules.scope, 'chat');
    assert.equal(modules.preset, 'full');
    assert.equal(modules.chat.people.subs.feelingsDriftEachStoryDay, false);
  });

  it('off: a module is off for this chat only', () => {
    const vm = buildSettings({ off: 'extras' });
    assert.equal(vm.modules.chat.extras.on, false);
    assert.equal(vm.modules.newChats.extras.on, true);
    assert.equal(vm.sections.length, 13);
    assert.equal(buildSettings().sections.some(s => s.id === 'rpg'), false);
  });

  it('four connections: Story read-only, Quick helpers, Background and Tracking pick one', () => {
    const { connections } = buildSettings();
    assert.deepEqual(connections.map(c => [c.id, c.readOnly]), [['story', true], ['quick', false], ['background', false], ['tracker', false]]);
    assert.equal(connections[1].usedFor.length, 4);
    assert.equal(connections[2].usedFor.length, 5);
  });

  it('names no model or vendor, and calls return fresh copies', () => {
    const text = JSON.stringify(buildSettings());
    assert.doesNotMatch(text, /claude|gemini|gpt|deepseek|antigravity|opus|sonnet/i);
    const a = buildSettings();
    a.connections[1].usedFor.push('x');
    a.modules.chat.people.subs.stagesAndMilestones = false;
    const b = buildSettings();
    assert.equal(b.connections[1].usedFor.length, 4);
    assert.equal(b.modules.chat.people.subs.stagesAndMilestones, true);
  });
});
