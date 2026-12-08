// Settings › Prompts and card on a live host: each prompt can be read, changed and put back, through the real selectors and port; the prompt the
// engine builds carries the reader's text, it reads back after a reload, and the play card's fields are stored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { activeEditWindow, editWindowButton } from '../helpers/edit-window.js';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { createSettingsOverlay } from '../../helpers/settings-shell.js';
import { renderSettingsSection } from '../../../ui/settings/sections/index.js';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { PEOPLE_PROMPT_BLOCKS } from '../../../modules/people/prompt-blocks.js';
import { peoplePrompts } from '../../../modules/people/prompt-texts.js';
import { buildScannerPrompt } from '../../../modules/people/core/core-prompts-scanner.js';
import { DEFAULT_PLANNER_PROMPT, plannerRequest } from '../../../modules/arc/plan.js';
import { promptText } from '../../../core/prompt-blocks/bound.js';

const settled = () => new Promise(resolve => setTimeout(resolve, 0));
const ARC = 'story-director.arc-planner';
// NPC State itself needs SillyTavern's own files: its blocks come in with a stand-in definition, as its adapter lists them.
const PEOPLE = { id: 'people-blocks', name: 'NPC State blocks', version: '1.0.0', promptBlocks: PEOPLE_PROMPT_BLOCKS };

async function live(t) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ core: true, modules: [...BUILTIN_MODULES, PEOPLE] });
  t.after(() => host.close());
  const port = createSbPort({ sdk: host.sdk, writes: host.writes, selectors: buildSelectors(() => null, host.sdk) });
  installFakeDom();
  // `open()` draws Settings as the ⚙ does: a fresh overlay reading the stored values again (a reload)
  const open = () => {
    const doc = globalThis.document;
    const overlay = createSettingsOverlay({
      doc, host: doc.body, settings: port.view('settings'), renderSection: renderSettingsSection,
      onChange: (key, value) => port.command('settings.set', { key, value }), onAction: (key, value) => port.command('settings.action', { key, value }), onView: (name, args) => port.view(name, args),
    });
    overlay.open('prompts');
    const block = id => overlay.el.querySelector(`.pb-blk[data-block="${id}"]`);
    const button = (el, label) => el.querySelectorAll('button').find(b => b.textContent === label);
    const press = async (el, label) => { button(el, label).click(); await settled(); await settled(); };
    // (a block's text is edited in the edit window: its fields and buttons are found there)
    const win = () => activeEditWindow();
    const pressIn = async act => { editWindowButton(act).click(); await settled(); await settled(); };
    const edit = async (id, text) => {
      if (!win()) button(block(id), 'Edit')?.click();
      win().querySelector('textarea').value = text;
      await pressIn('save');
    };
    return { overlay, block, button, press, edit, win, pressIn };
  };
  return { host, open };
}

test('the page lists the prompts grouped by module, each with its size, and the play card list', async t => {
  const { open } = await live(t);
  const { overlay, block, button } = open();
  const page = overlay.el.querySelector('[data-card="prompt-blocks"]');
  assert.ok(page, 'the section is drawn on the live Tools page');
  for (const id of [...PEOPLE_PROMPT_BLOCKS.map(item => item.id), ARC, 'scene.choice.wording', 'scene.chatter.wording']) {
    assert.ok(block(id), id);
    assert.match(block(id).querySelector('.pb-bh small').textContent, /default · \d+ tokens/);
  }
  assert.equal(block('scene.choice.format'), null, 'the fixed line sits under its wording');
  assert.match(block('scene.choice.wording').textContent, /Format the code reads \(fixed\)\? choice Climb the wall/);
  button(block(ARC), 'Edit').click();
  assert.equal(activeEditWindow().querySelector('textarea').value, DEFAULT_PLANNER_PROMPT);
  assert.ok(overlay.el.querySelector('[data-card="play-card"] [data-field="weather"]'));
});

test('an NPC State prompt saved here changes the prompt People builds, reads back after a reload, and Reset puts the built-in text back', async t => {
  const { open } = await live(t);
  const page = open();
  const stored = { relationshipCriteria: 'old stored', relationshipImpactCriteria: 'old', memoryCriteria: 'old', behaviorCriteria: 'old' };
  await page.edit('npc-state.feelings', 'Trust only moves on kept promises.');
  assert.ok(buildScannerPrompt({ transcript: 'x', ...peoplePrompts(stored) }).includes('Trust only moves on kept promises.'));
  page.overlay.destroy();
  const again = open();
  assert.match(again.block('npc-state.feelings').querySelector('.pb-bh small').textContent, /edited/);
  again.button(again.block('npc-state.feelings'), 'Edit').click();
  assert.equal(again.win().querySelector('textarea').value, 'Trust only moves on kept promises.');
  await again.pressIn('reset');
  assert.equal(peoplePrompts(stored).relationshipCriteria, PEOPLE_PROMPT_BLOCKS[0].text);
});

test('This chat only keeps the text in the chat; the arc planner is asked with it', async t => {
  const { host, open } = await live(t);
  const page = open();
  page.button(page.block(ARC), 'Edit').click();
  const box = page.win().querySelector('.ew-check input');
  box.checked = true;
  box.dispatch('change');
  await page.edit(ARC, 'Plan a heist in three beats for {{user}}.');
  assert.equal(host.ctx.chatMetadata.storySuite.promptOverrides[ARC].text, 'Plan a heist in three beats for {{user}}.');
  assert.equal(host.sdk.promptBlocks().global[ARC], undefined);
  assert.ok(plannerRequest({ template: promptText(ARC, '') }).system.includes('Plan a heist in three beats for {{user}}.'));
  assert.match(page.block(ARC).querySelector('.pb-bh small').textContent, /this chat only/);
});

test('the card list: a switch, a new field and its edit are stored and shown', async t => {
  const { host, open } = await live(t);
  const page = open();
  const card = () => page.overlay.el.querySelector('[data-card="play-card"]');
  card().querySelector('[data-field="outfit"] .pb-ck').click();
  await settled(); await settled();
  assert.equal(card().querySelector('[data-field="outfit"] .pb-ck').getAttribute('aria-checked'), 'true');
  card().querySelector('[data-act="own-field"]').click();
  const form = page.win();
  form.querySelector('input').value = 'Hunger';
  form.querySelector('textarea').value = 'How hungry they are.';
  await page.pressIn('save');
  assert.equal(page.win(), null, 'the window closes');
  assert.match(card().querySelector('[data-field="custom-1"]').textContent, /Hunger \(your field\)/);
  assert.deepEqual(host.settings().cardFields.custom, [{ id: 'custom-1', name: 'Hunger', keep: 'How hungry they are.' }]);
  assert.equal(page.block('card.custom-1'), null, 'no box of its own in the list');
  card().querySelector('[data-field="custom-1"] .pb-link').click();
  assert.ok(page.win().querySelector('[data-block="card.custom-1"]'), 'its narrator line is a block in the field\'s window');
  page.win().querySelector('[data-block="card.custom-1"]').querySelectorAll('button').find(b => b.textContent === 'Edit').click();
  await page.edit('card.custom-1', 'Meals since noon.');
  assert.equal(host.sdk.promptBlocks().global['card.custom-1'].text, 'Meals since noon.');
  assert.ok(card().querySelector('[data-field="custom-1"] .pb-dot'), 'the field shows the changed dot');
  // the field's window is still open under the line's: it shows the saved line, and its Edit opens that text
  assert.match(page.win().querySelector('[data-block="card.custom-1"]').textContent, /edited.*Meals since noon\./);
  page.win().querySelector('[data-block="card.custom-1"]').querySelectorAll('button').find(b => b.textContent === 'Edit').click();
  assert.equal(page.win().querySelector('textarea').value, 'Meals since noon.');
  await page.pressIn('reset');
  assert.match(page.win().querySelector('[data-block="card.custom-1"]').textContent, /default.*How hungry they are\./);
});

test('Reset and its words follow what is sent next when an all-chats text and this chat meet', async t => {
  const { open } = await live(t);
  const page = open();
  const id = 'scene.choice.wording';
  const sent = () => promptText(id, '');
  const builtIn = sent();
  const said = () => page.block(id).querySelector('.pb-said').textContent;
  const state = () => page.block(id).querySelector('.pb-bh small').textContent;
  const thisChat = () => {
    page.button(page.block(id), 'Edit')?.click();
    const box = page.win().querySelector('.ew-check input');
    box.checked = true;
    box.dispatch('change');
  };
  const resetWord = () => page.win().querySelector('[data-act="reset"]').textContent;
  await page.edit(id, 'ALL CHATS');
  thisChat();
  await page.edit(id, 'CHAT ONLY');
  page.button(page.block(id), 'Edit').click();
  assert.equal(resetWord(), 'Use all-chats text', 'no plain Reset while this chat holds its own text over an all-chats one');
  await page.pressIn('reset');
  assert.equal(sent(), 'ALL CHATS');
  assert.equal(said(), 'This chat now uses your all-chats text.');
  thisChat();
  assert.equal(resetWord(), 'Reset to default');
  await page.pressIn('reset');
  assert.equal(sent(), builtIn);
  assert.equal(said(), 'This chat uses the built-in text; other chats keep your all-chats text.');
  assert.match(state(), /^default · this chat only/);
  page.button(page.block(id), 'Edit').click();
  await page.pressIn('reset');
  assert.equal(sent(), 'ALL CHATS');
  page.button(page.block(id), 'Edit').click();
  await page.pressIn('reset');
  assert.equal(sent(), builtIn);
  assert.equal(said(), 'The built-in text is back.');
});

test('Use new on a stale text of this chat sends the new built-in text, over an all-chats one too', async t => {
  const { host, open } = await live(t);
  const id = 'scene.choice.wording';
  const builtIn = promptText(id, '');
  host.writes.prompts.set(id, 'ALL CHATS', 'global');
  // a text this chat wrote against an older release's default
  host.ctx.chatMetadata.storySuite ??= {};
  host.ctx.chatMetadata.storySuite.promptOverrides = { [id]: { text: 'OLD CHAT', base: 'older' } };
  const page = open();
  await page.press(page.block(id), 'Use new');
  assert.equal(promptText(id, ''), builtIn);
  assert.equal(page.block(id).querySelector('.pb-said').textContent, 'This chat uses the new built-in text.');
});
