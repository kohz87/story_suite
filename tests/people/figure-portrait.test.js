// The pure rules of a pack figure's picture (dossier/figure-portrait.js): who may be given one, which figure, and what a removal records.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNpcRecord } from '../../modules/people/core/core.js';
import { applyFigurePortrait, figurePortraitTargets, figurePortraitWanted, markPortraitRemoved } from '../../modules/people/dossier/figure-portrait.js';
import { consolidateAliasLinkedNpcDuplicates } from '../../modules/people/core/core-merge-aliases.js';
import { normalizeNpcRecord } from '../../modules/people/core/core-mechanics.js';
import { npcMattersForRetention } from '../../modules/people/core/core-record.js';

const FILE = (hash = 'a'.repeat(64)) => ({ path: `/user/files/npc-state-delta-portrait-${hash.slice(0, 40)}.png`, type: 'image/png', hash, sourceName: 'wren.webp', updatedAt: 1 });
const figure = (title, names, extra = {}) => ({ pack: 'vale', title, file: `${title.split(' ')[0].toLowerCase()}.webp`, names, url: `/user/files/storysuite-portrait-vale-${title.length.toString(16).padStart(8, '0')}.webp`, ...extra });
const FIGURES = [figure('Wren Tallow', ['Wren Tallow', 'Lady Wren']), figure('Pim Ashby', ['Pim Ashby']), figure('Hollis Brack', ['Hollis Brack']), figure('Hollis Brack II', ['Hollis Brack'], { pack: 'other' })];
const dossier = (name, extra = {}) => ({ ...createNpcRecord(name, []), ...extra });

test('a dossier not from the cast, with no picture of its own and none removed, may be given one', () => {
    assert.equal(figurePortraitWanted(dossier('Wren Tallow')), true);
    assert.equal(figurePortraitWanted(dossier('Wren Tallow', { portrait: FILE() })), false, 'a picture it has');
    assert.equal(figurePortraitWanted(dossier('Wren Tallow', { portrait: { dataUrl: 'data:image/png;base64,AAAA', mime: 'image/png' } })), false, 'an upload');
    assert.equal(figurePortraitWanted(dossier('Wren Tallow', { castFrom: { key: 'vale:wren' } })), false, 'a cast dossier is the cast sync\'s');
    assert.equal(figurePortraitWanted(dossier('Wren Tallow', { figurePortraitRemoved: true })), false, 'removed on purpose');
    assert.equal(figurePortraitWanted(null), false);
});

test('the targets: a name or an alias that answers to exactly one figure (any case or spacing); none or several give nothing', () => {
    const npcs = [dossier('Wren Tallow'), dossier('Hollis Brack'), dossier('Marlow'), dossier('Pim Ashby', { portrait: FILE() })];
    const shown = list => figurePortraitTargets(list, FIGURES).map(({ npc, figure: one, file, url }) => [npc.name, one.title, file, url === one.url]);
    assert.deepEqual(shown(npcs), [['Wren Tallow', 'Wren Tallow', 'wren.webp', true]]);
    assert.deepEqual(shown([dossier('Wren', { aliases: ['lady  WREN'] }), dossier('Marlow')]), [['Wren', 'Wren Tallow', 'wren.webp', true]], 'by an alias');
    assert.deepEqual(figurePortraitTargets(npcs, []), []);
    assert.deepEqual(figurePortraitTargets(npcs, [{ ...FIGURES[0], url: null }]), [], 'a figure whose picture does not answer');
    assert.deepEqual(figurePortraitTargets(npcs, null), []);
});

test('namesakes: a figure two dossiers answer to is given to neither (an archived one does not count); one alone is given', () => {
    const captain = figure('Captain Hale', ['Captain Hale']);
    const twins = [dossier('Captain Hale'), dossier('Hale', { aliases: ['Captain Hale'], portrait: FILE() })];
    assert.deepEqual(figurePortraitTargets(twins, [captain]), [], 'two dossiers answer: neither is filled, even when the other has a picture');
    assert.deepEqual(figurePortraitTargets([dossier('Captain Hale'), dossier('Captain Hale', { archived: true })], [captain]).map(({ npc }) => npc.name), ['Captain Hale']);
    assert.deepEqual(figurePortraitTargets([dossier('Captain Hale')], [captain]).length, 1);
});

test('applying: the picture and where it came from, on a new object; never over a picture the dossier has', () => {
    const wren = dossier('Wren Tallow');
    const given = applyFigurePortrait(wren, FILE(), FIGURES[0]);
    assert.deepEqual(given.portrait, FILE());
    assert.deepEqual(given.figurePortrait, { pack: 'vale', title: 'Wren Tallow', file: 'wren.webp' });
    assert.equal(wren.portrait, null, 'not changed in place');
    assert.equal(applyFigurePortrait(given, FILE('b'.repeat(64)), FIGURES[0]), given, 'one it has is never replaced');
    assert.equal(applyFigurePortrait(wren, { dataUrl: '' }, FIGURES[0]), wren, 'a record without a picture gives nothing');
    assert.equal(applyFigurePortrait(dossier('Wren Tallow', { figurePortraitRemoved: true }), FILE(), FIGURES[0]).portrait, null);
});

test('a removal: a dossier answering to a figure records figurePortraitRemoved; a cast dossier records it in castFrom; any other is unchanged', () => {
    const wren = dossier('Wren Tallow', { portrait: null });
    assert.equal(markPortraitRemoved(wren, FIGURES).figurePortraitRemoved, true);
    assert.equal(wren.figurePortraitRemoved, undefined, 'not changed in place');
    const uploaded = dossier('Pim', { aliases: ['Pim Ashby'] });
    assert.equal(markPortraitRemoved(uploaded, FIGURES).figurePortraitRemoved, true, 'whatever the picture was (a hand upload too)');
    assert.equal(markPortraitRemoved(dossier('Hollis Brack'), FIGURES).figurePortraitRemoved, true, 'a name two figures share is still a figure\'s');
    assert.equal(markPortraitRemoved(dossier('Ivo Brand'), [{ ...figure('Ivo Brand', ['Ivo Brand']), url: null }]).figurePortraitRemoved, true, 'a figure whose picture is not stored counts too');
    assert.equal(markPortraitRemoved(dossier('Renamed', { figurePortrait: { pack: 'vale', title: 'Wren Tallow', file: 'wren.webp' } }), []).figurePortraitRemoved, true, 'one given a figure\'s picture, whatever its name now');
    const plain = dossier('Marlow');
    assert.equal(markPortraitRemoved(plain, FIGURES), plain);
    assert.equal(markPortraitRemoved(wren, []), wren, 'no figures: nothing recorded');
    const cast = dossier('Wren Tallow', { castFrom: { key: 'vale:wren', pack: 'vale', id: 'wren' } });
    const marked = markPortraitRemoved(cast, FIGURES);
    assert.equal(marked.castFrom.portraitRemoved, true);
    assert.equal(marked.figurePortraitRemoved, undefined, 'a cast dossier\'s removal stays in castFrom');
});

test('an alias merge keeps a removal either record holds, and the figure mark of the record whose picture is kept', () => {
    const merge = (a, b) => { const next = { npcs: [a, b], socialGraph: { version: 1, edges: [], unresolved: [] } }; consolidateAliasLinkedNpcDuplicates(next, { updated: [] }); assert.equal(next.npcs.length, 1); return next.npcs[0]; };
    const mark = { pack: 'vale', title: 'Wren Tallow', file: 'wren.webp' };
    const filled = normalizeNpcRecord({ id: 'npc_wren_tallow', name: 'Wren Tallow', aliases: ['Lady Wren'], portrait: FILE(), figurePortrait: mark, createdAt: 2, updatedAt: 2 });
    const bare = normalizeNpcRecord({ id: 'npc_lady_wren', name: 'Lady Wren', aliases: ['Wren Tallow'], createdAt: 1, updatedAt: 1 });
    const kept = merge(bare, filled);
    assert.deepEqual([kept.portrait.path, kept.figurePortrait], [FILE().path, mark], 'the older record survives, with the picture and its mark from the other');
    assert.equal(kept.figurePortraitRemoved, undefined);
    const removed = merge({ ...bare, figurePortraitRemoved: true }, { ...filled, portrait: null, figurePortrait: undefined });
    assert.equal(removed.figurePortraitRemoved, true, 'either record\'s removal holds');
    assert.equal(removed.figurePortrait, undefined, 'no picture kept: no mark');
    const own = merge(bare, { ...filled, portrait: { ...FILE(), sourceName: 'mine.png' }, figurePortrait: undefined });
    assert.equal(own.figurePortrait, undefined, 'a picture of the reader\'s own carries no figure mark');
});

test('a figure\'s picture alone does not keep a dossier from the stale pass; the reader\'s own picture in its place does', () => {
    const mark = { pack: 'vale', title: 'Wren Tallow', file: 'wren.webp' };
    assert.equal(npcMattersForRetention(dossier('Wren Tallow', { portrait: FILE(), figurePortrait: mark })), false, 'the fill\'s picture (named by its file)');
    assert.equal(npcMattersForRetention(dossier('Wren Tallow', { portrait: { ...FILE(), sourceName: 'mine.png' }, figurePortrait: mark })), true, 'replaced by the reader');
    assert.equal(npcMattersForRetention(dossier('Wren Tallow', { portrait: FILE() })), true, 'any other picture');
    assert.equal(npcMattersForRetention(dossier('Wren Tallow', { figurePortrait: mark })), false);
});
