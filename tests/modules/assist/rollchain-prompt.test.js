// The pre-roll's list of tries (rule mark rollChain): the owner's approved wording, pinned; the companions' line; the answer's caps; and
// what beforeGenerate sends.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    CHAIN_LINE, CLASSIFIER_HEAD, PRECHECK, PROMPT_BUDGET, classifierPrompt, createAssistPart, estimateTokens, parseClassifierAnswer,
} from '../../../modules/assist/index.js';
import { fakeModel, on, reply, user, view } from './helpers/fakes.js';

// (owner, 20 Dec: everyday work never rolls, the lead's line verbatim; dc names the rank the task itself takes, with the seven rank words;
// lead, 21 Dec: vs: names who opposes the try, so it always rolls)
const DC_LINE = 'dc: the rank the task itself takes, whoever tries it, in its conditions (dark, weather, ground, foes):';
const APPROVED = `No roll (answer: none): talk, plans, moving, looking around, a time skip.
Everyday work never rolls, whoever does it: cooking, mending, harnessing, skinning, ordinary smithing, setting up camp, buying or selling at a fair price, asking a plain question. Roll it only when something is working against them right now: a foe, a chase, a storm, a deadline about to be missed, someone with a reason to refuse.
Roll only tries that could fail, where failing matters: the reader's own, and those of the companions named below. One line per try, in the order the message tells them, at most 5 (at most 3 by the reader). A try whose ending the message already wrote is still rolled:
? check <skill> — <what is attempted> | dc: novice|apprentice|adept|expert|master|grandmaster|legend | who: <companion's name; leave out for the reader> | vs: <who opposes it>`;
const CLOSE = `Never a general word such as magic or combat: for a companion name their skill the try uses; for the reader a listed skill, the power in the message's own words, or the weapon's kind (blades, archery).
Answer with those lines only, or none.`;

test('the head holds the approved lines verbatim and stays first; the reader\'s skills, then the companions, then the message', () => {
    assert.ok(CLASSIFIER_HEAD.startsWith(`You sort one message a reader wrote in an interactive story.\n${APPROVED}\n<skill> is one or two plain words`));
    assert.ok(CLASSIFIER_HEAD.includes(`\n${DC_LINE}\nnovice: a small risk (slip past a dozing guard); apprentice; adept:`));
    assert.ok(CLASSIFIER_HEAD.includes(`grandmaster: almost never done (talk a dragon out of its hoard); legend: a feat told for ages\n${CLOSE}\n\nThe message:`));
    const prompt = classifierPrompt('I loose, and Wren calls the storm.', ['Archery'], [{ name: 'Wren', skills: ['Stormcall', 'Sneaking'] }, { name: 'Odo', skills: [] }]);
    assert.ok(prompt.startsWith(`${CLASSIFIER_HEAD}\nThe reader's own skills (name one of these as <skill> when it is what the action uses; when none fits, name the plain skill the try uses, such as persuasion or deception): Archery\nCompanions here and their skills (name one of these as <skill> for that companion's try when it is what they use): Wren: Stormcall, Sneaking; Odo\n"""\n`), prompt);
    assert.doesNotMatch(classifierPrompt('Hello.', ['Archery'], []), /Companions here/);
});

test('a full party and a long message stay within the budget, with no name cut in half', () => {
    const many = Array.from({ length: 6 }, (_, at) => ({ name: `Companion Number${at}`, skills: Array.from({ length: 12 }, (__, n) => `Long Skill Name ${n}`) }));
    const prompt = classifierPrompt('word '.repeat(2000), ['Archery', 'Stealth', 'Lore'], many);
    assert.ok(estimateTokens(prompt) <= PROMPT_BUDGET, `${estimateTokens(prompt)} tokens`);
    const line = prompt.split('\n').find(part => part.startsWith('Companions here'));
    for (const part of line.slice("Companions here and their skills (name one of these as <skill> for that companion's try when it is what they use): ".length).split('; ')) assert.match(part, /^Companion Number\d(?:: Long Skill Name \d+(?:, Long Skill Name \d+)*)?$/u);
});

const check = (skill, who) => `? check ${skill} — a try | dc: hard${who ? ` | who: ${who}` : ''}`;
const names = result => result.lines.map(line => line.name);

test('caps: five lines in order; three of the reader\'s, companions kept; a bad line is dropped and the rest stay', () => {
    const six = ['one', 'two', 'three', 'four', 'five', 'six'].map((skill, at) => check(skill, at < 2 ? '' : 'Wren')).join('\n');
    assert.deepEqual(names(parseClassifierAnswer(six)), ['one', 'two', 'three', 'four', 'five']);
    const four = [check('one'), check('two', 'you'), check('three', 'Ash Vale'), check('four'), check('five', 'Wren'), check('six', 'Ash')].join('\n');
    const kept = parseClassifierAnswer(four, { readerNames: ['Ash Vale'], companions: ['Wren'] });
    assert.deepEqual(names(kept), ['one', 'two', 'three', 'five']);
    assert.deepEqual(kept.lines.map(line => line.labels.who ?? null), [null, null, null, 'Wren'], 'a reader line is stored without who');
    const shared = parseClassifierAnswer(check('one', 'Ash'), { readerNames: ['Ash Vale'], companions: ['Ash'] });
    assert.equal(shared.lines[0].labels.who, 'Ash', 'a companion of that name wins');
    const mixed = parseClassifierAnswer(`${check('one')}\n? check two — no difficulty\n${check('three', 'Wren')}`);
    assert.deepEqual(names(mixed), ['one', 'three']);
    assert.deepEqual(parseClassifierAnswer('none'), { none: true });
    assert.ok(parseClassifierAnswer('? check two — no difficulty').error);
    const normal = parseClassifierAnswer('? check one — a | dc: normal\n? check two — b | dc: normal | who: Wren');
    assert.deepEqual(normal.lines.map(line => line.labels.dc), [undefined, undefined]);
});

test('beforeGenerate: the companions present are named with their skills; the reply gets the approved line; a swipe reuses the list', async () => {
    const callModel = fakeModel(`${check('Archery')}\n${check('Stormcall', 'Wren')}`);
    const chat = [reply('The yard.'), user('I loose, and Wren calls the storm.')];
    const part = createAssistPart({ callModel, settings: () => on({ classifier: true }), chat: () => chat, chatId: () => 'c', hasKind: () => true, warn: () => {} });
    const answers = {
        'people.travelling': () => [{ id: 'npc_w', name: 'Wren', present: true }, { id: 'npc_o', name: 'Odo', present: false }],
        'people.dossier': args => (args.id === 'npc_w' ? { abilitySkills: [{ name: 'Stormcall' }] } : null),
        'skills.list': () => [{ name: 'Archery' }],
    };
    const seen = { ...view(), query: (name, args) => answers[name]?.(args) ?? null };
    const out = await part.hooks.beforeGenerate(seen, { type: 'normal' });
    assert.match(callModel.calls[0].prompt, /\nCompanions here and their skills \(name one of these as <skill> for that companion's try when it is what they use\): Wren: Stormcall\nThe story just before the message: "The yard."\n"""/u);
    assert.doesNotMatch(callModel.calls[0].prompt, /Odo/u);
    assert.deepEqual(out.lines, [CHAIN_LINE]);
    assert.equal(CHAIN_LINE, '[Happened] numbers the rolls made for the reader\'s message. Tell the message in order, each rolled try as its roll says, even where the message wrote another ending, and write no new check line for those tries. After a failure, go on to the next try only if it still makes sense; if it cannot, or the reader would now want to choose, stop there and write `- check <number> — not reached` for each roll left untold.');
    const [command] = out.commands;
    assert.deepEqual([command.type, command.payload.rollChain, command.payload.lines.map(line => line.name), 'line' in command.payload], [PRECHECK, true, ['Archery', 'Stormcall'], false]);
    chat.push(reply('Done.'));
    assert.deepEqual(await part.hooks.beforeGenerate(seen, { type: 'swipe' }), out);
    assert.equal(callModel.calls.length, 1);
});
