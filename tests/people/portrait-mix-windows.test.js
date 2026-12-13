// The two portrait windows with the Dark Fantasy Mix style: the rule-built prompt at once, the quick model's description when it comes, and everything that keeps a late one out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DESCRIPTION, page, quickModel, settle } from './helpers/portrait-window.js';
import { castMember } from './helpers/type0-cast.js';

const stored = { storySuite: { schema: 1, modules: { 'npc-state-delta': {} } } };
globalThis.__npcMock = { extensionSettings: stored, context: {} };
globalThis.requestAnimationFrame ??= () => 0;
const { createPortraitPart } = await import('../../modules/people/portrait/runtime-portrait.js');
const { createPublicApiReadPart } = await import('../../modules/people/runtime/runtime-entry-public-read.js');
const { openPortraitTools } = await import('../../modules/people/portrait/portrait-tools.js');
const { closeOverlay, promptDrafts } = await import('../../modules/people/tools/tools-core.js');
const { getSettings } = await import('../../modules/people/settings/runtime-settings.js');
const { pageHandles } = await import('../../modules/people/runtime/handles.js');

// Both windows over one runtime: the same people, settings, chat and quick model.
function rig(t, { style = 'dark_fantasy_mix', on = true, npc = castMember('Clover Inkwell') } = {}) {
    const before = { document: globalThis.document, toastr: globalThis.toastr, api: pageHandles.deltaApi };
    Object.assign(getSettings(), { portraitThemePreset: style, portraitGenerationEnabled: on });
    promptDrafts.clear();
    const state = { chat: 'chat-1', people: [structuredClone(npc)] };
    const find = id => state.people.find(person => person.id === id) ?? null;
    const model = quickModel();
    const rt = { stateVersions: new Map(), peopleAdapter: { askQuick: model.ask } };
    const part = createPortraitPart(rt, { currentNpcById: find, eventTargetClosest: () => null, flushStateFile: async () => {}, getChatKey: () => state.chat, requireReadyChatMutation: () => true, setNpcPortrait: async () => true });
    const read = createPublicApiReadPart({ ...part, findNpcByIdOrName: find, npcFormName: (_npc, form) => form, getSettings, rt, getChatKey: () => state.chat });
    pageHandles.deltaApi = { portraitPrompts: read.portraitPrompts, portraitDescription: read.portraitDescription, portraitSettings: read.portraitSettings, generatePortraitUrl: () => '', uiStatus: () => ({ chatKey: state.chat }), getNpc: find };
    globalThis.toastr = {};
    t.after(() => { closeOverlay(); part.closePortraitGenerator(); globalThis.document = before.document; globalThis.toastr = before.toastr; pageHandles.deltaApi = before.api; });
    const id = state.people[0].id;
    const tools = page('people_tools');
    const generator = page('people_portrait');
    const windows = {
        'the portrait manager': { open() { globalThis.document = tools.document; openPortraitTools(id); return tools.overlay(); }, close: () => closeOverlay(), anew: overlay => overlay.click('[data-generate-prompts]'),
            positive: '#people_tools_positive', negative: '#people_tools_negative', line: '[data-written-status]' },
        'the generator window': { open() { globalThis.document = generator.document; part.openPortraitGenerator(id); return generator.overlay(); }, close: () => part.closePortraitGenerator(), anew: () => part.resetPortraitGeneratorFromDossier(),
            positive: '#people_portrait_positive', negative: '#people_portrait_negative', line: '.ppl-portrait-written' },
    };
    return { state, model, windows, built: () => read.portraitPrompts(id).positive };
}
const each = (name, run, options) => {
    for (const which of ['the portrait manager', 'the generator window']) test(`${which}: ${name}`, async t => {
        const r = rig(t, options);
        const win = r.windows[which];
        const overlay = win.open();
        const box = overlay.querySelector(win.positive);
        const line = overlay.querySelector(win.line);
        await settle();
        await run({ ...r, win, overlay, box, line });
    });
};

each('shows the rule-built prompt and a status line while it is written, then the description followed by the style', async ({ model, box, line, built }) => {
    assert.equal(box.value, built());
    assert.equal(line.hidden, false);
    assert.match(line.textContent, /^Writing a picture description/);
    assert.equal(model.asked.length, 1);
    await model.answer(DESCRIPTION);
    assert.ok(box.value.startsWith(`${DESCRIPTION} Style: dark-fantasy anime`));
    assert.match(line.textContent, /^Written from the dossier/);
});

each('the reader\'s own edit is never overwritten, not even one taken back', async ({ model, overlay, box, line }) => {
    const shown = box.value;
    overlay.type('positive', 'my own words');
    overlay.type('positive', shown);
    await model.answer(DESCRIPTION);
    assert.equal(box.value, shown);
    assert.match(line.textContent, /your text was kept/);
});

each('closing the window stops the call and drops a late answer', async ({ model, win, box }) => {
    const shown = box.value;
    win.close();
    assert.equal(model.asked[0].request.signal.aborted, true);
    await model.answer(DESCRIPTION);
    assert.equal(box.value, shown);
});

each('another chat drops a late answer', async ({ model, state, box }) => {
    const shown = box.value;
    state.chat = 'chat-2';
    await model.answer(DESCRIPTION);
    assert.equal(box.value, shown);
});

each('a changed dossier drops a late answer and says so', async ({ model, state, box, line }) => {
    const shown = box.value;
    state.people[0].overallAppearance = 'Halfling woman, about 110 cm: short black hair.';
    await model.answer(DESCRIPTION);
    assert.equal(box.value, shown);
    assert.match(line.textContent, /changed meanwhile/);
});

for (const [why, answer, says] of [['a failed call', { ok: false, text: '', error: 'FAILED' }, /did not answer/], ['an empty answer', { ok: false, text: '', error: 'EMPTY' }, /no usable description/], ['a useless answer', 'No.', /no usable description/]]) {
    each(`${why} leaves the rule-built prompt with one plain line`, async ({ model, box, line, built }) => {
        await model.answer(answer);
        assert.equal(box.value, built());
        assert.match(line.textContent, says);
        assert.match(line.textContent, /this is the prompt built by rule\.$/);
    });
}

each('an answer about the body of someone called a child or under 18 is not used', async ({ model, box, line, built }) => {
    await model.answer(DESCRIPTION.replace('She wears', 'She has a narrow waist. She wears'));
    assert.equal(box.value, built());
    assert.match(line.textContent, /did not fit this person/);
}, { npc: { ...castMember('Clover Inkwell'), age: '12' } });

each('the button writes it anew, over an edit too, and the earlier call cannot answer any more', async ({ model, win, overlay, box, built }) => {
    overlay.type('positive', 'my own words');
    win.anew(overlay);
    await settle();
    assert.equal(box.value, built());
    assert.equal(model.asked.length, 2);
    assert.equal(model.asked[0].request.signal.aborted, true);
    await model.answer(DESCRIPTION);
    assert.ok(box.value.startsWith(DESCRIPTION));
});

each('every other style makes no call and shows no line', async ({ model, box, line, built }) => {
    assert.equal(model.asked.length, 0);
    assert.equal(line.hidden, true);
    assert.equal(box.value, built());
}, { style: 'fantasy_anime' });

each('a person whose own prompt replaces the automatic one gets it, with no call', async ({ model, box, line }) => {
    assert.equal(box.value, 'my own words');
    assert.equal(model.asked.length, 0);
    assert.equal(line.hidden, true);
}, { npc: { ...castMember('Clover Inkwell'), portraitPromptPositive: 'my own words', portraitPromptReplace: true } });

each('the negative box says it is optional', async ({ overlay }) => {
    assert.match(overlay.innerHTML, /Negative prompt(?:<\/b>)?<small>Optional: only some image models use it\./);
});

test('the portrait manager, opened again: an edit is kept without a call, a written text too while the dossier is the same, an unfinished one is asked again', async t => {
    const { state, model, windows } = rig(t);
    const win = windows['the portrait manager'];
    const open = async () => { const overlay = win.open(); await settle(); return overlay; };
    (await open());
    win.close();
    let overlay = await open();
    assert.equal(model.asked.length, 2, 'nothing was written yet: asked again');
    await model.answer(DESCRIPTION);
    win.close();
    overlay = await open();
    assert.ok(overlay.querySelector(win.positive).value.startsWith(DESCRIPTION));
    assert.equal(model.asked.length, 2);
    win.close();
    state.people[0].role = 'a retired clerk';
    overlay = await open();
    assert.equal(model.asked.length, 3, 'the dossier changed since: written anew');
    overlay.type('positive', 'my own words');
    win.close();
    overlay = await open();
    assert.equal(overlay.querySelector(win.positive).value, 'my own words');
    assert.equal(model.asked.length, 3);
});

each('a call the host refused shows the host\'s own message', async ({ model, box, line, built }) => {
    await model.answer({ ok: false, text: '', error: 'TIMEOUT', message: 'The model did not answer within 90 s.' });
    assert.equal(box.value, built());
    assert.equal(line.textContent, 'The model did not answer within 90 s. This is the prompt built by rule.');
});

test('with Generate portraits off, opening the portrait manager asks nothing; Generate prompts from dossier does', async t => {
    const { model, windows, built } = rig(t, { on: false });
    const overlay = windows['the portrait manager'].open();
    await settle();
    assert.equal(model.asked.length, 0);
    assert.equal(overlay.querySelector('#people_tools_positive').value, built());
    windows['the portrait manager'].anew(overlay);
    await settle();
    assert.equal(model.asked.length, 1);
});
