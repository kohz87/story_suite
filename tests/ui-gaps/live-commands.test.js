// Contract: every command the new view can send (a source scan of ui/, so a new button cannot slip through) is answered by the live port or registered on a full host plus NPC State;
// a control whose command nobody answers is listed here, drawn only when `port.can` says yes, and stays off the screen otherwise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHost } from '../../testkit/index.js';
import { BUILTIN_MODULES } from '../../core/modules-list.js';
import { COMMAND_NAMES } from '../../modules/people/storysuite-v2.js';
import { settingsCategories } from '../../ui/select/settings-nav.js';
import { createSbPort } from '../../ui/port/sb-port.js';
import { buildSelectors } from '../../ui/select/build.js';

// Not the new view's: old code, fixtures, the harness, contract text, the selectors' query names, the settings pages (keys sent through settings.set / settings.action), the port's answers to those keys and the old Fight tab (nothing mounts it).
const SKIP = /^ui\/(legacy|fixtures|dev|contract|select|settings)(\/|$)|^ui\/port\/(people-settings|rpg|world-keys|world-settings|settings-director|money|extras|host-settings|resets|module-cards|packs)\.js$|^ui\/tabs\/fight\//;
// Strings of the right shape that are not commands: fold keys, a settings row key, view-model ids, the queries ui/wizard reads, and the like.
const NOT_COMMANDS = new Set(['skills.enabled', 'skills.list', 'skills.reader', 'rpg.characterFile', 'bag.assets', 'journal.calendar', 'journal.closed', 'story.agendas.all', 'story.trackers', 'rpg.difficulty', 'now.turn.all', 'now.you', 'fight.party', 'svg.mp', 'rpg.sheet', 'models.test', 'tools.rebuild', 'tools.report', 'tools.gamepack.export', 'tools.npcdata.backup', 'tools.npcdata.diagnostics', 'tools.npcdata.restore', 'people.open', 'people.reread', 'tools.savepoint.forget', 'tools.savepoint.make', 'tools.savepoint.return', 'tools.history.on', 'tools.prompt.save', 'tools.prompt.reset', 'tools.prompt.keep', 'tools.card.toggle', 'tools.card.move', 'tools.card.add', 'tools.card.edit', 'tools.card.remove', 'tools.people.export', 'calls.fallback', 'calls.repair', 'calls.maxOutput', 'calls.kinds', 'calls.queue', 'calls.keepBlocks', 'trackers.open', 'packs.import', 'packs.lorebook', 'packs.lorebook.make', 'packs.remove', 'inventory.currency', 'packs.content', 'packs.list', 'journal.fold.${name}', 'world.fold.nearby', 'world.fold.now', 'world.fold.route',
  // the game screen's setting keys, sent through settings.set, and the module keys they are saved under
  'game.preroll', 'game.socialDossier', 'game.dailyPass', 'checks.social', 'arc.dailyPass']);
// Sent after the work is done locally, or only as a fallback the live mount never takes (the spoiler pref has port.prefs): nothing waits for the answer.
// (npc.map is the dossier More menu's own view, the relationship map: the scan reads every menu id as a command, and this one is never sent)
const LOCAL = new Set(['suite.go', 'suite.settings', 'prefs.spoiler.set', 'npc.map']);
// Nobody registers these yet: the control is drawn only while `port.can` says yes.
const UNWIRED = ['npc.inspect', 'npc.merge', 'npc.memory.add', 'party.invite', 'party.bench', 'party.leave', 'rpg.skill.edit', 'item.use', 'scene.correct'];

const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const path = join(dir, entry.name);
  if (SKIP.test(path)) return [];
  return entry.isDirectory() ? walk(path) : path.endsWith('.js') ? [path] : [];
});

function sentNames() {
  const found = new Map();
  for (const file of walk('ui')) {
    const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    for (const match of source.matchAll(/['"`]([a-z]+(?:\.[a-z][A-Za-z]*|\.\$\{[a-z]+\})+)['"`]/g)) {
      const names = match[1] === 'npc.${id}' ? [...(source.match(/MENU = Object\.freeze\(\[[\s\S]*?\]\);/)?.[0] ?? '').matchAll(/\['([a-z]+)', '[A-Z]/g)].map(m => `npc.${m[1]}`) : [match[1]];
      for (const name of names) found.set(name, [...(found.get(name) ?? []), file]);
    }
  }
  return found;
}

async function livePort(options) {
  const host = await createHost({ core: true, modules: BUILTIN_MODULES, ...options });
  const sdk = { ...host.sdk, modules: () => [...host.sdk.modules(), { id: 'npc-state', commands: COMMAND_NAMES }] };
  return { host, port: createSbPort({ sdk }) };
}

for (const lazyRpg of [false, true]) {
  test(`every command the new view sends is answered, or its control is gated by port.can (lazyRpg ${lazyRpg})`, async t => {
    const { host, port } = await livePort({ lazyRpg });
    t.after(() => host.close());
    const sent = [...sentNames()].filter(([name]) => !NOT_COMMANDS.has(name) && !LOCAL.has(name) && !name.startsWith('interaction.'));
    assert.ok(sent.length > 30, 'the scan found the commands');
    const dead = sent.filter(([name]) => !port.can(name)).map(([name]) => name);
    assert.deepEqual(dead.sort(), UNWIRED.filter(name => sent.some(([n]) => n === name)).sort());
    for (const name of UNWIRED) assert.equal(port.can(name), false, `${name} is unwired, so can says no`);
    for (const [name, files] of sent.filter(([name]) => UNWIRED.includes(name))) {
      assert.ok(files.some(file => /\bcan\(/.test(readFileSync(file, 'utf8'))), `${name}: a file that sends it asks can()`);
    }
  });
}

test('the wired names reach the engine: can says yes and the Director names are registered', async t => {
  const { host, port } = await livePort({});
  t.after(() => host.close());
  for (const name of ['pulse.quiet', 'arc.end', 'arc.plan', 'arc.accept', 'arc.discard', 'quest.edit', 'quest.giveup', 'quest.delete', 'rpg.stats.spend', 'tracker.pin', 'dm.set', 'people.follow', 'settings.set', 'packs.offer']) assert.equal(port.can(name), true, name);
  assert.equal(port.can('nothing.here'), false);
});

// The Settings pages send keys, not command names, so the name scan cannot see a dead one: this sends every key the live port's own Settings view-model draws
// (each row with its own value, each module card's switches, each page's Reset, Reset to Standard) and fails on any the engine does not know.
test('every Settings row, module-card switch and Reset on the live port is answered (none falls through to UNKNOWN_COMMAND)', async t => {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ core: true, modules: BUILTIN_MODULES });
  t.after(() => host.close());
  const writes = { settings: { set: (id, key, value) => host.settings.set(id, key, value) }, features: { set: (id, on) => host.features.set(id, on) } };
  const port = createSbPort({ sdk: host.sdk, writes, selectors: buildSelectors(() => null, host.sdk), rpgValues: () => host.sdk.settings('story-block') });
  const view = port.view('settings');
  const sent = [];
  const send = async (type, payload) => { const answer = await port.command(type, payload); sent.push(`${type} ${payload.key}`); assert.notEqual(answer?.code, 'UNKNOWN_COMMAND', `${type} ${payload.key}`); return answer; };
  for (const def of view.modules.defs) {
    const set = view.modules[view.modules.scope][def.id];
    assert.equal((await send('settings.set', { key: `modules.chat.${def.id}`, value: set.on })).ok, true, def.id);
    for (const sub of def.subs) assert.equal((await send('settings.set', { key: `modules.chat.${def.id}.${sub.key}`, value: set.subs[sub.key] })).ok, true, sub.key);
  }
  assert.ok(sent.some(k => k.includes('story-block.rpg')) && sent.some(k => k.includes('story-director')), 'the RPG switch and the Director card were sent');
  assert.equal((await send('settings.action', { key: 'modules.reset', value: 'Reset to Standard' })).ok, true);
  // The pages are the Settings categories (each Reset carries its category's name); the Story and Pulse and checks rows are sent too.
  for (const row of [...view.story, ...view.pulse]) if (!['info', 'btn'].includes(row.type) && row.value !== null) await send('settings.set', { key: row.key, value: row.value });
  for (const { section, name } of settingsCategories(view.sections)) {
    for (const row of section.rows) if (!['info', 'btn'].includes(row.type) && row.value !== null) await send('settings.set', { key: row.key, value: row.value });
    if (section.rows.some(r => r.type !== 'info' && r.type !== 'btn')) await send('settings.action', { key: section.id === 'rpg' ? 'rpg.reset' : 'settings.reset', value: `Reset ${name} to defaults` });
  }
  assert.ok(sent.length > 30, 'the sweep sent the page keys');
});
