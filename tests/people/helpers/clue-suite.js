// The signs suite (Oren and Sister Temiwa, whose pack secrets have signs) with Bram, who has no secret of his own, so the story may make one up for him.
import assert from 'node:assert/strict';
import { castFrom, signsSuite, SIGNS } from './signs-suite.js';
import { people } from './ready-suite.js';
import { BRAM, CLUES, SECRET, person } from './notebook-suite.js';

const NOTHING = { Oren: 0, 'Sister Temiwa': 0 };
const WORLD = /World this reply: [^\n]*/;

/** The signs suite with Bram, who has no secret of his own; `make()` stores his made-up one after the newest reply. `signs: {}`: no pack sign; `bram`: his dossier's fields. */
export async function clueSuite({ signs = SIGNS, trust = NOTHING, bram = {}, ...rest } = {}) {
    const records = { ...people({ oren: castFrom('oren'), temiwa: castFrom('temiwa') }), [BRAM]: person(BRAM, 'Bram', bram) };
    const s = await signsSuite({ signs, trust, records, ...rest });
    const sid = () => s.host.store.carrierSid(s.host.store.headIndex());
    const make = async (clues = CLUES) => {
        const out = await s.host.sdk.command('director.notebook.made', { sid: sid(), person: BRAM, text: SECRET, clues }, { background: true });
        assert.equal(out.ok, true, out.message);
        return out.data?.made ?? Object.keys(s.host.head().domains.notebook.made)[0];
    };
    const book = () => s.host.head().domains.notebook ?? {};
    const line = () => WORLD.exec(s.tail())?.[0] ?? '';
    const asked = () => /\[Director\]/.test(s.tail());
    return { ...s, make, book, line, asked, entry: () => s.host.head().domains.director.pulse[0].results.at(-1) };
}
