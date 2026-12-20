// Runs a test with the host's random source counted out from one start, so two hosts give the same ids and the same dice. Tests only.
import { mock } from 'node:test';

export async function steady(run) {
    let state = 1;
    const next = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state >>> 8; };
    const values = mock.method(globalThis.crypto, 'getRandomValues', array => { for (let i = 0; i < array.length; i += 1) array[i] = next(); return array; });
    const uuid = mock.method(globalThis.crypto, 'randomUUID', () => { const hex = Array.from({ length: 32 }, () => (next() & 15).toString(16)).join(''); return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`; });
    try { return await run(); } finally { values.mock.restore(); uuid.mock.restore(); }
}
