// SOAK2PEOPLE fixes in the dossier: a held change is not the last change (B14), and the role, tastes and knowledge reach the sheet (B10).
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/dom.js';
import { dossierSheet } from '../../../../../ui/tabs/people/dossier-view/sheet.js';
import { selectDossier } from '../../../../../ui/select/dossier.js';
import { dossier } from './helpers.js';

const text = node => node.textContent;

test('B14: the meter tile skips a change the allowance held back', () => {
  installFakeDom();
  const d = { ...dossier('temiwa'), changes: [
    { date: 'Oct 4', meter: 'trust', delta: 1, why: 'asked gently', heldBack: true },
    { date: 'Oct 3', meter: 'trust', delta: 6, why: 'carried the body', heldBack: false },
  ] };
  const sheet = dossierSheet(d);
  assert.equal(sheet.querySelector('.dmt[data-meter="trust"] b em').textContent, '+6');
  assert.doesNotMatch(text(sheet.querySelector('.dbtw')), /asked gently/);
});

test('B10: the sheet shows the role, tastes and what they know', () => {
  installFakeDom();
  const d = { ...dossier('temiwa'), profile: { role: 'the guild clerk', tastes: [['Likes', 'smoked eel']], knows: ['hunts the singing orc'] } };
  const out = text(dossierSheet(d));
  for (const word of ['the guild clerk', 'Likes', 'smoked eel', 'Knows', 'hunts the singing orc']) assert.ok(out.includes(word), word);
});

test('B10: selectDossier carries the role and the visible notes only', () => {
  const view = selectDossier({ dossier: { id: 'np_1', name: 'Torka', role: 'the hunter', lifeState: 'alive' },
    cast: { notes: { tastes: [{ sign: '+', item: 'smoked eel' }, { sign: '-', item: 'rain' }], knows: [{ hidden: true, text: 'secret' }, { hidden: false, text: 'the ford is low' }] } } });
  assert.equal(view.profile.role, 'the hunter');
  assert.deepEqual(view.profile.tastes, [['Likes', 'smoked eel'], ['Dislikes', 'rain']]);
  assert.deepEqual(view.profile.knows, ['the ford is low']);
});
