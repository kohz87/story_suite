import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/dom.js';
import { deathSection } from '../../../../../ui/tabs/people/dossier/death.js';
import { dossier, makeCtx } from './helpers.js';

test('Death section: how, when, where, certainty, the reference line, and Mark alive sends npc.markAlive', async () => {
  installFakeDom();
  const ctx = makeCtx();
  const d = dossier('marro');
  const sec = deathSection(d, ctx);
  assert.equal(sec.dataset.section, 'death');
  assert.deepEqual(sec.querySelectorAll('dt').map(n => n.textContent), ['How', 'When', 'Where', 'Certainty']);
  assert.equal(sec.querySelectorAll('dd')[3].textContent, 'Confirmed');
  assert.match(sec.querySelectorAll('dd')[1].textContent, /\(the reply that recorded it\)$/);
  assert.match(sec.querySelectorAll('dd')[2].textContent, /\(where they were\)$/);
  assert.equal(sec.querySelector('.remline').textContent, d.death.referenceLine);
  assert.match(sec.querySelector('.secl').textContent, /When the story mentions Old Marro/);
  sec.querySelector('[data-act="mark-alive"]').click();
  await Promise.resolve();
  assert.deepEqual(ctx.sent(), [['npc.markAlive', { personId: 'marro' }]]);
});

test('a presumed death reads "Presumed", and a person with no death record has no section', () => {
  installFakeDom();
  assert.equal(deathSection(dossier('dren'), {}).querySelectorAll('dd')[3].textContent, 'Presumed');
  assert.equal(deathSection(dossier('temiwa'), {}), null);
});
