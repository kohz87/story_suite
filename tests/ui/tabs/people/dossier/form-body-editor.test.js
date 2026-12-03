import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { appearanceUiModel } from '../../../../../modules/people/tools/continuity-ui.js';
import { EDITOR_SECTIONS } from '../../../../../modules/people/tools/editor-sections-map.js';
import { appearanceDraftRecord, formatAppearanceForms, parseAppearanceFormsText, resolveNpcAppearance } from '../../../../../modules/people/appearance/appearance.js';

// The dossier edit window's Forms rows show each form's body as a tag (owner, 3 Dec: looks in the pack's structure): "Ephemeral-tail (same body) | …" is
// only what it changes on her body, "Azure Dragon (own body) | …" a different body; a row without a tag is own. Body and Wearing now stay their own rows.
const TAIL = 'A six-foot tail of azure scale coils from the base of her spine';
const DRAGON = 'Five-foot coiling azure serpentine dragon';
const ys = extra => ({ id: 'npc_ys', name: 'Ys', overallAppearance: 'Tall girl, river-azure hair', appearance: 'a grey shawl', appearanceModelVersion: 2,
    appearanceForms: [{ name: 'Ephemeral-tail', appearance: TAIL, body: 'same' }, { name: 'Azure Dragon', appearance: DRAGON }], ...extra });

test('the Forms rows show the body tag, and an old form without one shows as own', () => {
    assert.equal(formatAppearanceForms(appearanceUiModel(ys()).appearanceForms), `Ephemeral-tail (same body) | ${TAIL}\nAzure Dragon (own body) | ${DRAGON}`);
});

test('the rows read back with their tag; a row without one is own; the tag is not part of the name', () => {
    assert.deepEqual(parseAppearanceFormsText(`Ephemeral-tail (same body) | ${TAIL}\nAzure Dragon (Own Body) | ${DRAGON}\nFox | A red fox`), [
        { name: 'Ephemeral-tail', appearance: TAIL, body: 'same' }, { name: 'Azure Dragon', appearance: DRAGON, body: 'own' }, { name: 'Fox', appearance: 'A red fox', body: 'own' }]);
    assert.throws(() => parseAppearanceFormsText('Fox (same body) | a\nfox | b'), /Duplicate appearance form/);
    const text = formatAppearanceForms(ys().appearanceForms);
    assert.equal(formatAppearanceForms(parseAppearanceFormsText(text)), text, 'a round trip changes nothing');
});

test('applying the editor in a same-body form keeps what she wears; in an own form the form alone shows', () => {
    const formsText = formatAppearanceForms(ys().appearanceForms);
    const tail = appearanceDraftRecord(ys(), { overallAppearance: 'Tall girl, river-azure hair', currentForm: 'Ephemeral-tail', currentAppearance: 'a silver-badger pelt cloak', formsText });
    assert.equal(tail.appearanceForms[0].body, 'same');
    assert.equal(resolveNpcAppearance(tail), `Tall girl, river-azure hair; ${TAIL}; a silver-badger pelt cloak`);
    assert.equal(appearanceUiModel(tail).currentAppearance, 'a silver-badger pelt cloak', 'the Wearing now row reads it back');
    const dragon = appearanceDraftRecord(ys(), { overallAppearance: 'Tall girl, river-azure hair', currentForm: 'Azure Dragon', currentAppearance: 'a silver-badger pelt cloak', formsText });
    assert.equal(resolveNpcAppearance(dragon), DRAGON);
    assert.equal(JSON.stringify(appearanceDraftRecord(ys(), { overallAppearance: 'Tall girl, river-azure hair', currentForm: 'Ephemeral-tail', currentAppearance: 'a silver-badger pelt cloak', formsText })), JSON.stringify(tail), 'the same edit gives the same record');
});

test('the editor keeps its layout: Body and Wearing now rows, the Forms hint and placeholder name the tag', () => {
    const looks = EDITOR_SECTIONS.find(section => section.key === 'looks').items.map(item => [item.label, item.hint]);
    assert.deepEqual(looks.map(([label]) => label), ['Body', 'Wearing now', 'Current look', 'Forms', 'Current form']);
    assert.equal(looks[3][1], 'one per line: Tail (same body) | what it changes');
    const source = readFileSync(new URL('../../../../../modules/people/tools/continuity-ui.js', import.meta.url), 'utf8');
    assert.match(source, /Ephemeral-tail \(same body\) \| a six-foot tail/);
    assert.match(source, /Azure Dragon \(own body\) \|/);
    assert.match(source, /sameBodySelected\(section, select\?\.value\)/, 'Wearing now shows beside a same-body form');
});
