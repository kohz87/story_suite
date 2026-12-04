// The job: making the card's picture in the browser: a WebP, PNG or JPEG is checked, then drawn on a canvas with its long side at most
// 1024 px and saved as PNG (a pack's portraits are WebP, which a card cannot be).

import { PORTRAIT_LIMITS } from '../packs/limits.js';
import { MAX_PIXELS, imageSize } from '../packs/portrait-fit.js';
import { sniffImage } from '../packs/portraits.js';

const SIDE = 1024;

/** Picture bytes → PNG bytes. Throws an Error whose message finishes "The picture …". `win`: the page (createImageBitmap and a canvas). */
export async function cardPicture(bytes, win = globalThis) {
    if (!bytes?.length) throw new Error('is empty');
    if (bytes.length > PORTRAIT_LIMITS.source) throw new Error(`is over ${PORTRAIT_LIMITS.source / 1048576} MB`);
    const type = sniffImage(bytes);
    if (!type) throw new Error('is not a WebP, PNG or JPEG image');
    const size = imageSize(bytes, type);
    if (size && size.width * size.height > MAX_PIXELS) throw new Error(`has too many pixels to draw here (at most ${Math.round(MAX_PIXELS / 1e6)} million)`);
    let bitmap;
    try { bitmap = await win.createImageBitmap(new win.Blob([bytes])); } catch { throw new Error('cannot be read by this browser'); }
    try {
        const scale = Math.min(1, SIDE / Math.max(bitmap.width, bitmap.height));
        const canvas = win.document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('cannot be saved as PNG by this browser');
        return new Uint8Array(await blob.arrayBuffer());
    } finally { bitmap.close?.(); }
}
