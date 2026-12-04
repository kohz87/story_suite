// Screens part: every default screen draws with the module's widgets and keeps its CSS to itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime } from './helpers/runtime.js';
import { headState } from './helpers/fixtures.js';
import { questsWidget, screens } from '../../../../modules/director/screens/index.js';
import { draw as drawBase, skip } from './render.helpers.js';

const draw = (id, state) => drawBase(id, state, { widgets: { ...runtime.widgets, 'story-director.quests': questsWidget } });

test('every screen compiles and renders without a warning, and its CSS scopes cleanly', { skip }, () => {
    for (const screen of screens) {
        const { warnings } = draw(screen.id, headState());
        assert.deepEqual(warnings, [], screen.id);
        const scoped = runtime.scopeCss(screen.css, screen.id);
        assert.deepEqual(scoped.warnings, [], `${screen.id} css`);
        const prefix = `[data-ss-screen="${screen.id}"]`;
        // Every selector of every rule starts at the screen root.
        for (const match of scoped.css.matchAll(/(^|})\s*([^{}@]+)\{/g)) {
            const selectors = match[2].split(',').map(part => part.trim()).filter(Boolean);
            for (const selector of selectors) assert.ok(selector.startsWith(prefix), `${screen.id}: ${selector}`);
        }
    }
});
