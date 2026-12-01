// The Journal and the Hooks list keep their text inside their cards: the rules the screenshots of 8 Nov asked for.

import test from 'node:test';
import assert from 'node:assert/strict';

import { worldScreen } from '../../../../modules/world/world/index.js';

const rule = (css, selector) => css.split('\n').find(line => line.startsWith(selector)) ?? '';

test('Journal lines wrap inside the card, grid children may shrink, section rules stop at the card edge', () => {
    const css = worldScreen.css;
    assert.match(rule(css, '.wv-journal, .wv-journal li'), /overflow-wrap: anywhere/);
    assert.match(rule(css, '.wv, .wv-journal'), /minmax\(0, 1fr\)/);
    assert.match(rule(css, '.wv-fold, .wv-part'), /min-width: 0/);
    assert.match(rule(css, '.wv-part .wv-label'), /overflow: hidden/);
    assert.match(rule(css, '.wv-find-label') + rule(css, '.wv-journal, .wv-journal li'), /wv-find-label/);
});

test('layouts come from the screen\'s own width: no window-width media query in the Story Director screens', async () => {
    const { chronicleScreen } = await import('../../../../modules/world/chronicle/screen.js');
    const { questsScreen } = await import('../../../../modules/director/screens/quests.js');
    const { MAP_CSS } = await import('../../../../modules/atlas/atlas/widget-css.js');
    const all = [worldScreen.css, chronicleScreen.css, questsScreen.css, MAP_CSS].join('\n');
    assert.doesNotMatch(all, /@media[^{]*\((min|max)-width/, 'switch on the pointer or on the container, not on the window');
    assert.match(rule(worldScreen.css, '.wv-now { grid-template-columns'), /minmax\(min\(320px, 100%\), 1fr\)/);
    assert.match(rule(chronicleScreen.css, '.ch-events .ch-list'), /minmax\(min\(300px, 100%\), 1fr\)/);
});
