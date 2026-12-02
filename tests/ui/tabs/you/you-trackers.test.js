// The trackers drawn in play: the You tab's section under Skills (groups, cards, the pack's words, folding, Edit), the Story page's section
// (every key, the fold, Show in You and Edit) and the card's rank chip from a card-only module.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { youTab } from '../../../../ui/tabs/you/you-tab.js';
import { buildTrackersSection } from '../../../../ui/game/story/trackers-section.js';
import { newestTopOf } from '../../../../ui/select/newest-top.js';
import { trackerAnswers } from '../../../../ui/fixtures/trackers.js';
import { selectPlayTrackers } from '../../../../ui/select/tracker-groups.js';
import { trackersForYou, trackersForStory } from '../../../../ui/select/tracker-views.js';

const model = (inYou = {}) => selectPlayTrackers(trackerAnswers(), { inYou });
const texts = (el, selector) => el.querySelectorAll(selector).map(node => node.textContent);

test('the You tab draws Trackers under Skills: its pack, the groups, each card with the pack\'s words, rows away from 0; Edit opens the window', () => {
  installFakeDom();
  let opened = 0;
  const el = youTab({ skills: [], trackers: trackersForYou(model()) }, { onTrackers: () => { opened += 1; } });
  assert.deepEqual(el.children.map(child => child.className), ['you-sh', 'you-note', 'you-trk']);
  const section = el.querySelector('.you-trk');
  assert.equal(section.querySelector('.you-sct').textContent, 'TrackersFrontier rules');
  assert.deepEqual(texts(section, '.tk-gh span'), ['Reputation', 'Holding']);
  assert.deepEqual(texts(section, '.tk-name'), ['Standing with the powers · the ones you have met', 'Fame by region · where you are known', 'Your Holding']);
  assert.deepEqual(texts(section.querySelector('[data-tracker="pack.ersveil-game/standing"]'), '.tk-v'), ['+6', '-4', '+2', '+12', '-15']);
  assert.equal(section.querySelector('[data-tracker="pack.ersveil-game/standing"] .tk-bar i.neg').style.getPropertyValue('left'), '48%');
  assert.equal(section.querySelector('.tk-hint').textContent, 'Grouped the way the pack groups them (its Reputation and Holding tabs). Standing with the powers and Fame by region show only the powers and regions that have moved from 0; the Story page shows all of them.');
  section.querySelector('[data-act="trackers-edit"]').click();
  assert.equal(opened, 1);
});

test('a group folds and opens from its header; the Holding group starts folded with its empty line inside', () => {
  installFakeDom();
  const section = youTab({ skills: [], trackers: trackersForYou(model()) }, {}).querySelector('.you-trk');
  const holding = section.querySelector('[data-group="holding"]');
  assert.equal(holding.querySelector('.tk-gb').hasAttribute('hidden'), true);
  assert.equal(holding.querySelector('.tk-gh b').textContent, '▸');
  assert.equal(holding.querySelector('.tk-none').textContent, 'No holding founded yet. It fills in when the story founds one.');
  holding.querySelector('.tk-gh').click();
  assert.equal(holding.querySelector('.tk-gb').hasAttribute('hidden'), false);
  assert.equal(holding.querySelector('.tk-gh').getAttribute('aria-expanded'), 'true');
  holding.querySelector('.tk-gh').click();
});

test('with no tracker shown in You there is no Trackers section', () => {
  installFakeDom();
  const off = Object.fromEntries(['standing', 'fame', 'holding'].map(slug => [`pack.ersveil-game/${slug}`, false]));
  const el = youTab({ skills: [], trackers: trackersForYou(model(off)) }, {});
  assert.equal(el.querySelector('.you-trk'), null);
});

test('the Story page lists every tracker with Show in You and Edit; the long map folds its keys at 0 until tapped; Add opens the templates', () => {
  installFakeDom();
  const sent = [];
  const opened = [];
  const el = buildTrackersSection(trackersForStory(model({ 'pack.ersveil-game/holding': false })), [{ id: 'quest-log', name: 'Quest log', about: '' }], { command: (name, payload) => sent.push([name, payload]), openTrackers: where => opened.push(where) });
  assert.equal(el.querySelector('.tk-st').textContent, 'Trackers3 from Frontier rules+ Add from a template');
  assert.equal(el.querySelectorAll('.tk-col').length, 2);
  assert.match(el.querySelector('.tk-hint').textContent, /^A pack’s trackers are switched on in Packs › Custom data; your own are added here\./);
  assert.deepEqual(el.querySelectorAll('[data-act="tracker-you"]').map(sw => sw.getAttribute('aria-checked')), ['true', 'true', 'false']);
  const fame = el.querySelector('[data-tracker="pack.ersveil-game/fame"]');
  assert.equal(fame.querySelectorAll('.tk-row').length, 16);
  assert.equal(fame.querySelector('.tk-rest').hasAttribute('hidden'), true);
  assert.equal(fame.querySelector('.tk-more').textContent, '+ 11 more regions at 0');
  fame.querySelector('.tk-more').click();
  assert.equal(fame.querySelector('.tk-rest').hasAttribute('hidden'), false);
  assert.equal(fame.querySelector('.tk-more'), null);
  el.querySelector('[data-act="tracker-you"][data-tracker="pack.ersveil-game/holding"]').click();
  assert.deepEqual(sent, [['tracker.pin', { id: 'pack.ersveil-game/holding', on: true }]]);
  el.querySelector('[data-act="tracker-edit"][data-tracker="pack.ersveil-game/standing"]').click();
  el.querySelector('[data-act="tracker-add"]').click();
  assert.deepEqual(opened, [{ edit: 'pack.ersveil-game/standing' }, { template: true }]);
});

test('the Story page with no tracker says where they come from', () => {
  installFakeDom();
  const el = buildTrackersSection({ groups: [] }, [], {});
  assert.match(el.textContent, /No trackers yet\. A pack’s trackers are turned on in Packs\./);
});

test('the card\'s rank tag is a module\'s card chip, before the rank the story stated; none without a chip or a stated rank', () => {
  const chips = [{ module: 'pack.ersveil-game/guild-membership', text: 'E-rank adventurer' }];
  assert.equal(newestTopOf({ 'dataModules.chips': chips, 'scene.you': { rank: 'F-rank, Guild' } }, {}).you.rank, 'E-rank adventurer');
  assert.equal(newestTopOf({ 'dataModules.chips': [], 'scene.you': { rank: 'F-rank, Guild' } }, {}).you.rank, 'F-rank, Guild');
  assert.equal(newestTopOf({ 'dataModules.chips': [] }, {}).you.rank, null);
});
