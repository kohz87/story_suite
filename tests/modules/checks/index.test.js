import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkKind, part } from '../../../modules/checks/index.js';
import { CHECKS_PROMPT_BLOCKS } from '../../../modules/checks/prompt-blocks.js';
import { NUMBER_DEFAULTS } from '../../../modules/checks/numbers.js';

const here = dirname(fileURLToPath(import.meta.url));
const sourceDir = join(here, '../../../modules/checks');

test('the part: the checks domain, the two commands, the three queries and the one line kind', () => {
    assert.deepEqual(Object.keys(part.commands).sort(), ['checks.actor', 'checks.roll', 'checks.unreached']);
    assert.deepEqual(Object.keys(part.queries).sort(), ['checks.policy', 'checks.recent', 'checks.results']);
    assert.deepEqual(Object.keys(part.domains), ['checks']);
    assert.equal(part.kinds.check, checkKind);
    assert.equal(part.context.static(), CHECKS_PROMPT_BLOCKS.filter(block => block.id.startsWith('checks.teach.')).map(block => block.text).join('\n'));
});

test('the settings: one section, the social switch, and every check number at its default', () => {
    assert.equal(part.settings.section, 'Check numbers');
    assert.equal(part.settings.defaults.social, true);
    assert.equal(part.settings.defaults.defaultDc, 14);
    for (const key of Object.keys(NUMBER_DEFAULTS)) assert.equal(part.settings.defaults[key], NUMBER_DEFAULTS[key], key);
    assert.equal(part.settings.schema.social.type, 'bool');
});

test('the module does not depend on the built-in RPG: no file under modules/checks imports from modules/rpg or core RPG names', () => {
    for (const name of readdirSync(sourceDir)) {
        if (!name.endsWith('.js')) continue;
        const source = readFileSync(join(sourceDir, name), 'utf8');
        assert.doesNotMatch(source, /from '[./]*rpg\//, name);
        assert.doesNotMatch(source, /modules\/rpg/, name);
    }
});

test('every file in the module is at most 450 lines', () => {
    for (const name of readdirSync(sourceDir)) {
        const lines = readFileSync(join(sourceDir, name), 'utf8').split('\n').length;
        assert.ok(lines <= 450, `${name} has ${lines} lines`);
    }
});
