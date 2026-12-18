// The natural-language portrait prompt says who the person is once, and puts the sentences about their clothes under "wears" (the whole Arsveil-Type0 cast).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildNpcPortraitPrompts } from '../../modules/people/core/core.js';
import { PORTRAIT_THEME_PRESETS } from '../../modules/people/settings/runtime-settings-parts/portrait-preset-constants.js';
import { CAST, castMember } from './helpers/type0-cast.js';

const natural = npc => buildNpcPortraitPrompts(npc, { format: 'natural' }).positive;
const body = name => natural(castMember(name)).split(' carries the look of ')[0];
const worn = name => natural(castMember(name)).split(/\. (?:She|He) wears /)[1].split('. Solo character portrait')[0];

test('no cast member is introduced twice', () => {
    assert.equal(CAST.length, 11);
    for (const npc of CAST) {
        const first = natural(npc).split(/[;:]/)[0];
        assert.equal((first.match(/\b(?:woman|man|youth|person)\b/gi) ?? []).length <= 1, true, first);
        assert.doesNotMatch(first, /\bwith (?:an? )?(?:[\w-]+ ){1,3}(?:woman|man|youth|fairy)\b/i, first);
        assert.doesNotMatch(natural(npc), /,\s*,|\bwith\s*[,.:]|undefined|null/);
    }
    assert.match(body('Annet'), /^A portrait of a 20-year-old human woman, about 155 cm: slight, lean and wiry, all elbows and knees; /);
    assert.match(body('Nasai'), /^A portrait of an 18-year-old cat-kin beastfolk woman, barely 145 cm: small and wiry/);
    assert.match(body('Arn'), /^A portrait of a northern human man, of apparent age mid-30s, about 190 cm: huge/);
    assert.match(body('Elwyn'), /^A portrait of a roughly 19-year-old half-elf woman, about 170 cm, slender-shouldered/);
});

test('every clothes sentence of the cast is under "wears", none among the body', () => {
    const garments = { Nasai: ['a mercenary\'s brigandine', 'two heavy hatchets', 'around her neck, the cord'], Kel: ['a Tower servant\'s grey robe'], Annet: ['a Sealwarden runner\'s oilcloth smock'], Arn: ['a rider\'s harness', 'a long, heavy riding spear'],
        Odile: ['a clean black mourning dress', 'a sheer ash-grey veil'], Solenne: ['immaculate white and gold vestments', 'soft white slippers'], 'Wisp-on-Glass': ['the Nightingale\'s dark grey courier clothes', 'a satchel'],
        Elwyn: ['a plain traveller\'s doublet', 'a sword far too fine'], Merisande: ['layered sea-silk', 'a warden\'s torc', 'a water-skin on a cord'], 'Moonlily-in-the-Deep': ['a tiny Deepwalker\'s harness', 'for the moon days, one human-size'], 'Clover Inkwell': ['the Guild clerk\'s green waistcoat', 'a fat leather ledger'] };
    assert.deepEqual(Object.keys(garments).sort(), CAST.map(npc => npc.name).sort());
    for (const [name, list] of Object.entries(garments)) {
        for (const garment of list) {
            assert.ok(worn(name).toLowerCase().includes(garment.toLowerCase()), `${name}: ${garment} is worn`);
            assert.ok(!body(name).toLowerCase().includes(garment.toLowerCase()), `${name}: ${garment} is not part of the body`);
        }
    }
    for (const part of ['a pale scar across one cheek', 'ash-grey cat ears']) assert.ok(body('Nasai').includes(part), part);
});

test('a look that does not open with who they are reads as before', () => {
    const of = appearance => natural({ name: 'Mira', species: 'human', gender: 'female', age: '30', appearance });
    assert.match(of('Tall, with silver hair'), /^A portrait of a 30-year-old tall human woman with silver hair\./);
    assert.match(of('Woman of the hills, grey eyes'), /woman with woman of the hills/i);
    assert.match(of('Human man, scarred'), /human woman with human man/i, 'another gender is not taken for the subject');
});

// The prompts of the styles that were there before, as they read before this change (hybrid and tags for the whole cast; natural for looks without an opening).
test('the earlier styles and their prompts are byte for byte what they were', () => {
    const extra = [{ name: 'A', gender: 'male', age: '16', overallAppearance: 'Tall boy with red hair', appearance: 'Wears a coat' }, { name: 'B', species: 'wolf', appearance: 'grey fur; a leather collar' }, { name: 'C', portraitPromptReplace: true, portraitPromptPositive: 'mine only' }];
    const lines = { tagged: [], natural: [] };
    for (const [theme, preset] of Object.entries(PORTRAIT_THEME_PRESETS)) {
        if (theme === 'dark_fantasy_mix') continue;
        for (const format of ['hybrid', 'tags', 'natural']) [{}, { useLocation: true }, { useMood: false }].forEach((more, at) => {
            for (const npc of format === 'natural' ? extra : [...CAST, ...extra]) {
                const made = buildNpcPortraitPrompts(npc, { theme, stylePositive: preset.positive, styleNegative: preset.negative, format, ...more });
                lines[format === 'natural' ? 'natural' : 'tagged'].push([[theme, format, at, npc.name].join('|'), `${made.positive}\n${made.negative}`]);
            }
        });
    }
    const hash = list => createHash('sha256').update(list.sort(([a], [b]) => (a < b ? -1 : 1)).map(row => row.join('\n')).join('\n')).digest('hex');
    assert.equal(hash(lines.tagged), '4b288c2ab507c1938501a7f4b3aa7b09701f8c11de25f77c251a23d3e9b8e383');
    assert.equal(hash(lines.natural), '8d44c82a877edb13069cdcb253ebb83f5b8b33a9564d4eba236aff4fa9fb1beb');
});

test('a dragon whose look opens as a woman is drawn as a woman; a dragon look stays a dragon', () => {
    const shifter = { name: 'Az', species: 'dragon', gender: 'female', apparentAge: '~19', appearance: 'Slim-waisted young woman, icy azure braids; tall, pale draconic eyes' };
    assert.match(natural(shifter), /^A portrait of a roughly 19-year-old slim-waisted young dragon woman, icy azure braids/);
    assert.match(natural({ ...shifter, appearance: 'Twenty-four feet of azure-scaled wyrm, frost-rimmed wings' }), /^A portrait of a roughly 19-year-old female dragon with /);
    for (const [species, gender, appearance] of [['wolf', 'female', 'Grey female, torn ear'], ['horse', 'male', 'Chestnut male, white blaze'], ['wolf', 'female', 'Grey girl, torn ear']]) {
        assert.doesNotMatch(natural({ species, gender, age: '5', appearance }).split(/[.;]/)[0], /\b(?:woman|man|girl|boy)\b/, appearance);
    }
});
