// The name-and-skills wizard (RPG off): its draft's rules, and Create sending one skills.create that the engine accepts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { blankSkill, newPlayDraft, payloadOf, problemsOfDraft } from '../../../ui/wizard/play-draft.js';
import { createHost } from '../../../testkit/index.js';
import { skillsModule } from '../../../modules/skills/module.js';

const skill = (name, rank = 'Novice', cost = 'free') => ({ ...blankSkill(), name, rank, cost });

test('Create waits for a name, a name on every filled row and no skill twice, counting the ones already had', () => {
  assert.deepEqual(problemsOfDraft(newPlayDraft('  Astra ')), []);
  assert.equal(problemsOfDraft(newPlayDraft('')).length, 1);
  assert.equal(problemsOfDraft({ name: 'Astra', skills: [{ ...blankSkill(), description: 'bows' }] }).length, 1);
  assert.equal(problemsOfDraft({ name: 'Astra', skills: [skill('Archery'), skill('archery')] }).length, 1);
  assert.equal(problemsOfDraft({ name: 'Astra', skills: [skill('Climbing')] }, ['climbing']).length, 1);
});

test('the payload leaves empty rows out, and the engine makes the character from it', async t => {
  const draft = { name: ' Astra ', skills: [skill('Archery', 'Adept', 'straining'), blankSkill()] };
  const payload = payloadOf(draft, 'wr_abcd1234');
  assert.deepEqual(payload, { write: 'wr_abcd1234', name: 'Astra', skills: [{ name: 'Archery', rank: 'Adept', cost: 'straining', description: '' }] });
  const host = await createHost({ modules: [skillsModule] });
  t.after(() => host.close());
  await host.send('Hello.', 'The road is quiet.');
  const made = await host.sdk.command('skills.create', payload, { cause: 'ui' });
  assert.equal(made.ok, true, made.message);
  assert.deepEqual(host.sdk.query('skills.list', {}).map(row => [row.name, row.rankName, row.label, row.cost]), [['Archery', 'Adept', '0 / 100', 'straining']]);
  assert.equal(host.sdk.query('skills.reader', {}).name, 'Astra');
});
