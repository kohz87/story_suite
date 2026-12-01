import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { portraitColumn, dossierChips } from '../../../../../ui/tabs/people/dossier-view/portrait-column.js';

const sai = { id: 'sai', name: 'Sai', portrait: 'https://example.test/sai.png', idLine: 'Companion · thunderbird', life: 'alive', here: true, inParty: true, following: true };

test('the column names the person, shows the role line and the chips, and Follow and its three buttons call their handlers', () => {
  installFakeDom();
  const calls = [];
  const col = portraitColumn(sai, { onFollow: () => calls.push('follow'), onPortrait: () => calls.push('portrait'), onEdit: () => calls.push('edit'), onRefresh: () => calls.push('refresh'), onMore: () => calls.push('more') });
  assert.equal(col.dataset.part, 'portrait');
  assert.match(col.textContent, /Sai/);
  assert.match(col.textContent, /Companion · thunderbird/);
  assert.match(col.textContent, /● Present/);
  assert.match(col.textContent, /Following/);
  assert.equal(col.querySelector('[data-act="follow"]').getAttribute('aria-pressed'), 'true');
  assert.match(col.textContent, /In your party/);
  const acts = col.querySelector('.dacts');
  assert.match(acts.textContent, /Edit/);
  assert.match(acts.textContent, /Refresh/);
  assert.match(acts.textContent, /More/);
  for (const act of ['follow', 'portrait', 'edit', 'refresh', 'menu']) col.querySelector(`[data-act="${act}"]`).click();
  assert.deepEqual(calls, ['follow', 'portrait', 'edit', 'refresh', 'more']);
  const none = portraitColumn(sai, { canEdit: false, canRefresh: false });
  assert.equal(none.querySelector('[data-act="edit"]'), null);
  assert.equal(none.querySelector('[data-act="refresh"]'), null);
});

test('chips: a presumed-dead person says so and shows no presence or following', () => {
  installFakeDom();
  const text = dossierChips({ ...sai, life: 'presumed' }).map(c => c.textContent).join(' ');
  assert.equal(text, 'Presumed dead In your party');
});

test('the role line takes the stored role with the species, and flags an unstated gender', () => {
  installFakeDom();
  assert.equal(portraitColumn({ ...sai, genderUnknown: true, idLine: 'x', profile: { role: 'guild clerk', species: 'human' } }, {}).querySelector('.drole').textContent, 'guild clerk · human · gender not stated');
});

test('an unsafe portrait URL falls back to the initial disc, not an image', () => {
  installFakeDom();
  const col = portraitColumn({ ...sai, portrait: 'javascript:alert(1)' }, {});
  assert.equal(col.querySelector('img'), null);
});
