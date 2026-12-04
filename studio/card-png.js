// The job: the card data inside a PNG: taking old card chunks out, writing the card as a `chara` tEXt chunk (base64 of the UTF-8 JSON) just
// before IEND, and reading it back. Pure: bytes in, bytes out, no canvas. SillyTavern reads a `ccv3` chunk first, else `chara`.

import { crc32 } from '../packs/zip.js';

const SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const CARD_KEYWORDS = ['chara', 'ccv3'];
const ascii = text => new TextEncoder().encode(text);

function join(parts) {
    const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    for (const part of parts) { out.set(part, at); at += part.length; }
    return out;
}

function word(value) {
    const out = new Uint8Array(4);
    new DataView(out.buffer).setUint32(0, value);
    return out;
}

function chunk(type, data) {
    const body = join([ascii(type), data]);
    return join([word(data.length), body, word(crc32(body))]);
}

// The chunks of a PNG as `{ type, data }`, from IHDR to IEND; throws when the bytes are not one.
function chunksOf(png) {
    const bad = () => new Error('the picture is not a PNG');
    if (!(png instanceof Uint8Array) || png.length < 20 || SIGNATURE.some((value, at) => png[at] !== value)) throw bad();
    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
    const chunks = [];
    for (let at = 8; at < png.length && chunks.at(-1)?.type !== 'IEND';) {
        if (at + 12 > png.length) throw bad();
        const length = view.getUint32(at);
        if (at + 12 + length > png.length) throw bad();
        chunks.push({ type: String.fromCharCode(...png.subarray(at + 4, at + 8)), data: png.subarray(at + 8, at + 8 + length) });
        at += 12 + length;
    }
    if (chunks[0]?.type !== 'IHDR' || chunks.at(-1).type !== 'IEND') throw bad();
    return chunks;
}

const keywordOf = data => { const end = data.indexOf(0); return end < 0 || end > 79 ? '' : String.fromCharCode(...data.subarray(0, end)).toLowerCase(); };
const isCardText = ({ type, data }) => ['tEXt', 'zTXt', 'iTXt'].includes(type) && CARD_KEYWORDS.includes(keywordOf(data));

/** `png` with the card JSON `json` in its one `chara` chunk; any card data it already had is dropped. Throws when `png` is not a PNG. */
export function writeCardPng(png, json) {
    const kept = chunksOf(png).filter(item => !isCardText(item));
    const end = kept.pop();
    const bytes = ascii(json);
    let binary = '';
    for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
    const card = chunk('tEXt', ascii(`chara\0${btoa(binary)}`));
    return join([SIGNATURE, ...kept.map(item => chunk(item.type, item.data)), card, chunk(end.type, end.data)]);
}

/** The card JSON text a PNG carries (a `ccv3` tEXt chunk first, else `chara`), or null. Throws when `png` is not a PNG. */
export function readCardPng(png) {
    const chunks = chunksOf(png);
    for (const keyword of ['ccv3', 'chara']) {
        const found = chunks.find(item => item.type === 'tEXt' && keywordOf(item.data) === keyword);
        if (!found) continue;
        const binary = atob(new TextDecoder('latin1').decode(found.data.subarray(keyword.length + 1)));
        return new TextDecoder().decode(Uint8Array.from(binary, character => character.charCodeAt(0)));
    }
    return null;
}
