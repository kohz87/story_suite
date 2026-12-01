// The prompt host in a whole Story Suite: the reader's text reaches the next reply's prompt, a chat's own text sits on top, old settings are adopted on
// the first read, and the card's own fields are told to the narrator. Prompts are not replayed state.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { chatterGrammar, choiceGrammar } from '../../../modules/scene/extras.js';
import { promptText } from '../../../core/prompt-blocks/bound.js';

const FEATURES = { 'story-block.choices': true, 'story-block.chatter': true };
const reply = text => `${text}\n<Changes>\n</Changes>`;
const lastStatic = host => host.st.promptLog.filter(entry => entry.key === 'story_suite_static' && entry.value).at(-1).value;

async function started(t, options = {}) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ core: true, modules: [...BUILTIN_MODULES], settings: { features: FEATURES, ...options } });
    t.after(() => host.close());
    return host;
}

test('every registered module block is listed once, the five once-editable prompts among them', async t => {
    const host = await started(t);
    const ids = host.sdk.promptBlocks().registry.list().map(block => block.id);
    for (const id of ['story-director.arc-planner', 'scene.choice.format', 'scene.choice.wording', 'scene.chatter.format', 'scene.chatter.wording']) assert.ok(ids.includes(id), id);
    assert.equal(new Set(ids).size, ids.length);
});

test('an override applies from the next reply; a chat text sits on top of the all-chats one; reset brings the built-in line back', async t => {
    const host = await started(t);
    const builtIn = choiceGrammar();
    await host.send('One.', reply('A.'));
    assert.ok(lastStatic(host).includes(builtIn));
    assert.deepEqual(host.writes.prompts.set('scene.choice.wording', '(two bold moves,\nnever more)', 'global'), { ok: true });
    await host.send('Two.', reply('B.'));
    assert.ok(lastStatic(host).includes('? choice Climb the wall (two bold moves, never more)'), 'one grammar line');
    assert.deepEqual(host.writes.prompts.set('scene.choice.wording', '(this chat: one move)', 'chat'), { ok: true });
    assert.equal(choiceGrammar(), '? choice Climb the wall (this chat: one move)');
    assert.equal(host.ctx.chatMetadata.storySuite.promptOverrides['scene.choice.wording'].text, '(this chat: one move)');
    host.writes.prompts.reset('scene.choice.wording', 'chat');
    assert.equal(choiceGrammar(), '? choice Climb the wall (two bold moves, never more)');
    host.writes.prompts.reset('scene.choice.wording', 'global');
    await host.send('Three.', reply('C.'));
    assert.ok(lastStatic(host).includes(builtIn));
});

test('the chatter wording keeps the reader\'s cap token, and a format line refuses an edit', async t => {
    const host = await started(t);
    host.writes.prompts.set('scene.chatter.wording', '…one thought, up to [[max]]', 'global');
    assert.equal(chatterGrammar(7), '~ chatter Name: …one thought, up to 7');
    const refused = host.writes.prompts.set('scene.chatter.format', '~ mutter Name:', 'global');
    assert.equal(refused.ok, false);
    assert.match(refused.message, /read-only/);
});

test('old settings are adopted as all-chats texts on the first read, once', async t => {
    const host = await started(t);
    host.settings.set('story-director', 'arc.prompt', 'My planner for {{genre}}.');
    assert.equal(promptText('story-director.arc-planner', ''), 'My planner for {{genre}}.');
    assert.equal(host.sdk.promptBlocks().global['story-director.arc-planner'].text, 'My planner for {{genre}}.');
    host.writes.prompts.reset('story-director.arc-planner', 'global');
    assert.notEqual(promptText('story-director.arc-planner', ''), 'My planner for {{genre}}.', 'the old setting is not read again');
    assert.equal(host.settings('story-director')['arc.prompt'], 'My planner for {{genre}}.', 'and stays where it was');
});

test('an own card field is told to the narrator while it is on; without one the static prompt is unchanged', async t => {
    const host = await started(t);
    await host.send('One.', reply('A.'));
    const without = lastStatic(host);
    assert.deepEqual(host.writes.prompts.cardAdd({ name: 'Hunger', keep: 'How hungry they are.' }), { ok: true });
    await host.send('Two.', reply('B.'));
    assert.match(lastStatic(host), /- Hunger: How hungry they are\./);
    assert.ok(host.sdk.promptBlocks().registry.get('card.custom-1'));
    host.writes.prompts.set('card.custom-1', 'Meals since noon.', 'global');
    await host.send('Three.', reply('C.'));
    assert.match(lastStatic(host), /- Hunger: Meals since noon\./);
    host.writes.prompts.cardToggle('custom-1', false);
    await host.send('Four.', reply('D.'));
    assert.equal(lastStatic(host), without);
    host.writes.prompts.cardRemove('custom-1');
    host.writes.prompts.cardAdd({ name: 'Thirst', keep: 'How thirsty.' });
    assert.equal(promptText('card.custom-1', ''), 'How thirsty.', 'a reused id starts with no old text');
});

test('after a restart over the stored settings and chat, both texts and the card are read back and old settings are not adopted again', async t => {
    const extensionSettings = {};
    const boot = async () => {
        t.mock.method(console, 'warn', () => {});
        return createHost({ core: true, modules: [...BUILTIN_MODULES], st: { extensionSettings } });
    };
    const first = await boot();
    first.settings.set('story-director', 'arc.prompt', 'Old planner.');
    assert.equal(promptText('story-director.arc-planner', ''), 'Old planner.');
    first.writes.prompts.reset('story-director.arc-planner', 'global');
    first.writes.prompts.set('scene.choice.wording', '(all chats)', 'global');
    first.writes.prompts.set('scene.chatter.wording', '(this chat)', 'chat');
    first.writes.prompts.cardAdd({ name: 'Hunger', keep: 'How hungry.' });
    const stored = JSON.parse(JSON.stringify(extensionSettings));
    const metadata = JSON.parse(JSON.stringify(first.ctx.chatMetadata));
    first.close();
    for (const key of Object.keys(extensionSettings)) delete extensionSettings[key];
    Object.assign(extensionSettings, stored);

    const second = await boot();
    t.after(() => second.close());
    Object.assign(second.ctx.chatMetadata, metadata);
    assert.equal(choiceGrammar(), '? choice Climb the wall (all chats)');
    assert.equal(chatterGrammar(), '~ chatter Name: (this chat)');
    assert.equal(promptText('card.custom-1', ''), 'How hungry.');
    assert.notEqual(promptText('story-director.arc-planner', ''), 'Old planner.', 'the reset holds');
});

const CHOICE = 'scene.choice.wording';

async function withBothTexts(t) {
    const host = await started(t);
    const builtIn = choiceGrammar();
    host.writes.prompts.set(CHOICE, '(all chats, [[max]])', 'global');
    return { host, builtIn };
}

test('over an all-chats text, this chat can be set to the built-in text: by saving it, or by Reset with nothing of its own', async t => {
    const { host, builtIn } = await withBothTexts(t);
    const chat = () => host.sdk.promptBlocks().chat[CHOICE];
    const wording = host.sdk.promptBlocks().registry.get(CHOICE).text;
    host.writes.prompts.set(CHOICE, wording, 'chat');
    assert.equal(choiceGrammar(), builtIn, 'saved as the built-in text');
    assert.deepEqual(chat(), { builtIn: true }, 'no copy of the text: a later release is followed');
    host.writes.prompts.keep(CHOICE, 'chat');
    assert.deepEqual(chat(), { builtIn: true });
    host.writes.prompts.reset(CHOICE, 'chat');
    assert.equal(choiceGrammar(), '? choice Climb the wall (all chats, 4)', 'and the all-chats text comes back');
    host.writes.prompts.reset(CHOICE, 'chat');
    assert.equal(choiceGrammar(), builtIn, 'Reset for this chat, which had no text of its own');
    assert.equal(host.sdk.promptBlocks().global[CHOICE].text, '(all chats, [[max]])', 'other chats keep theirs');
    host.writes.prompts.reset(CHOICE, 'global');
    assert.equal(chat(), undefined);
    host.writes.prompts.set(CHOICE, wording, 'chat');
    assert.equal(chat(), undefined, 'with nothing under it, the built-in text is no override');
});

test('a changed name of an own field keeps the text written over its line; changed keep words replace it', async t => {
    const host = await started(t);
    host.writes.prompts.cardAdd({ name: 'Hunger', keep: 'How hungry.' });
    host.writes.prompts.set('card.custom-1', 'Meals since noon.', 'global');
    host.writes.prompts.cardEdit('custom-1', { name: 'Appetite', keep: 'How hungry.' });
    assert.equal(promptText('card.custom-1', ''), 'Meals since noon.');
    host.writes.prompts.cardEdit('custom-1', { name: 'Appetite', keep: 'How famished.' });
    assert.equal(promptText('card.custom-1', ''), 'How famished.');
});
