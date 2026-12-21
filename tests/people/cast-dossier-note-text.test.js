// The Cast's dossier list (adapter/cast-ui/dossier-list.js): an opened note's text is its `body` first (the reader's own words for a told pack secret while
// the notebook answers, a told made-up secret), else the dossier's own note.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDossierListPart } from '../../modules/people/adapter/cast-ui/dossier-list.js';
import { normalizeSecrets } from '../../modules/people/meters/npc-meters.js';

const doc = {
    createElement: tag => ({ tag, className: '', textContent: '', parts: [], append(...nodes) { this.parts.push(...nodes); } }),
    createTextNode: text => ({ text }),
};
const PACK = 'Oren copied the prior\'s rite word for word.';
const secrets = [{ packId: 'oren-0', gate: 'meter trust >= 50', text: PACK, title: 'A rite', from: 'pack' }];
const [{ id }] = normalizeSecrets(secrets);
const part = createDossierListPart({}, { dossierOf: () => ({ secrets }) });
const textOf = note => part.noteNodes(doc, { name: 'Oren', opened: [{ id, title: 'A rite', ...note }] })[0].parts.at(-1).text;

test('an opened note shows its body first, else the dossier\'s own words', () => {
    assert.equal(textOf({ body: 'He signed the old rite as his own.' }), ': He signed the old rite as his own.');
    assert.equal(textOf({ body: '' }), `: ${PACK}`);
    assert.equal(textOf({}), `: ${PACK}`);
});
