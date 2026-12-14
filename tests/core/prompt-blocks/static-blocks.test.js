// The core's and the modules' static prompt blocks (core-blocks, scene core, tracker, world, atlas, cast): every id unique, each one registers, the
// formats are one line (the envelope excepted), every [[name]] has a value, and the blocks that the default static prompt sends are in its golden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createBlockRegistry } from '../../../core/prompt-blocks/registry.js';
import { fillTokens, tokenNames } from '../../../core/prompt-blocks/fill.js';
import { CORE_PROMPT_BLOCKS } from '../../../core/prompt-blocks/core-blocks.js';
import { CORE_PROMPT_BLOCKS as SCENE_BLOCKS } from '../../../modules/scene/domains/core/prompt-blocks.js';
import { TRACKER_PROMPT_BLOCKS } from '../../../modules/time/tracker/prompt-blocks.js';
import { WORLD_PROMPT_BLOCKS } from '../../../modules/world/prompt-blocks.js';
import { ATLAS_PROMPT_BLOCKS } from '../../../modules/atlas/atlas/prompt-blocks.js';
import { CAST_PROMPT_BLOCKS } from '../../../modules/cast/cast/prompt-blocks.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(readFileSync(path.join(HERE, '../../suite/static-prompt.golden.json'), 'utf8'));
const GOLDEN_DEFAULT = Object.values(golden.default).join('\n');

const ALL = [...CORE_PROMPT_BLOCKS, ...SCENE_BLOCKS, ...TRACKER_PROMPT_BLOCKS, ...WORLD_PROMPT_BLOCKS, ...ATLAS_PROMPT_BLOCKS, ...CAST_PROMPT_BLOCKS];
const byId = id => ALL.find(block => block.id === id);
// The reader's words as the default sends them: the block's values (or the given ones) filled, {{user}} as the story reads it (You).
const sent = (id, values = {}) => fillTokens(byId(id).text, { ...(byId(id).values?.() ?? {}), ...values }).replace(/\{\{user\}\}/g, 'You');
// The agenda line without fights is the same line with the encounter field taken out (time/tracker note-parts/grammar.js GRAMMAR_ALONE).
// The envelope is the one format that runs over several lines (the change block's three lines).
const MULTILINE_FORMATS = new Set(['core.changes.envelope']);

test('every static block id is unique, and each registers', () => {
    const ids = ALL.map(block => block.id);
    assert.equal(new Set(ids).size, ids.length, 'duplicate ids');
    const registry = createBlockRegistry();
    for (const block of ALL) assert.doesNotThrow(() => registry.register(block), block.id);
    assert.equal(registry.list().length, ALL.length);
});

test('ids are dotted slugs, titles are the reader\'s words, and no block is in the card module', () => {
    for (const block of ALL) {
        assert.match(block.id, /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)*$/, block.id);
        assert.ok(block.title.trim(), block.id);
        assert.notEqual(block.module, 'card', block.id);
        assert.ok(['wording', 'format'].includes(block.kind), block.id);
    }
});

test('a format block is one line, the envelope excepted', () => {
    for (const block of ALL.filter(item => item.kind === 'format' && !MULTILINE_FORMATS.has(item.id))) {
        assert.ok(!block.text.includes('\n'), `${block.id} runs over lines`);
    }
});

test('every [[name]] in a block has a value its values function gives', () => {
    for (const block of ALL) {
        const names = tokenNames(block.text);
        if (!names.length) continue;
        assert.ok(block.values, `${block.id} has tokens but no values`);
        const given = block.values();
        for (const name of names) assert.ok(Object.hasOwn(given, name), `${block.id} has no value for [[${name}]]`);
    }
});

test('the blocks the default static prompt sends are in its golden, word for word', () => {
    const shown = [
        sent('core.header.marker'), sent('core.header.facts'), sent('core.changes.intro'), sent('core.changes.envelope'),
        sent('core.changes.ops'), sent('core.changes.only-block'), sent('core.changes.kinds-head'), sent('scene.core.statics'),
        sent('scene.item.line'), sent('scene.item.gear'), sent('scene.item.supply'), sent('scene.coin.line'), sent('scene.place.line'), sent('scene.present.line'),
        sent('scene.weather.line'), sent('scene.mount.line'),
        sent('story-director.rules'), sent('story-director.who-knows'), sent('story-director.breathe'), sent('story-director.pacing.threads'), sent('story-director.initiative'),
        sent('story-director.kind.agenda').replace(', encounter (the foes, for a fight)', ''), sent('story-director.kind.hook'), sent('story-director.kind.time'), sent('story-director.kind.world'),
        sent('story-director.kind.faction'), sent('story-director.kind.route'), sent('story-director.kind.trip'), sent('story-director.pulse.static'),
    ];
    for (const line of shown) assert.ok(GOLDEN_DEFAULT.includes(line), `not in the golden: ${line.slice(0, 80)}`);
});

test('the look line with the lasting clause is the golden\'s line (the golden\'s packs give no rank word since the Frontier rules Guild became a card field, 2 Dec)', () => {
    const lasting = sent('scene.you.lasting', { body: 300 });
    const line = sent('scene.you.line', { rank: '', short: 120, chars: 120, lasting });
    assert.ok(GOLDEN_DEFAULT.includes(line), line);
    const gear = sent('scene.you.line', { rank: '', short: 120, chars: 120, lasting: '' });
    assert.equal(gear.startsWith("~ you outfit: how You's clothes look now (at most 120 characters); clothes You gets or buys are also items"), true);
});

test('the marker and the caps the code passes fill the same numbers as before', () => {
    assert.equal(sent('scene.weather.line'), '~ weather cold drizzle, low fog (only when the weather changes, not every reply; a few words, at most 60 characters)');
    assert.equal(sent('core.header.marker'), '[Story Suite: how this story is kept]');
    assert.equal(fillTokens(byId('story-director.chronicle.events-under').text, { tag: '[World]' }), 'Events under [World] are under way: when time and place allow, let one move on and write its ~ world line.');
});
