// A picture the reader picked or generated, read and drawn again as a WebP (or JPEG) small enough for a portrait file (portrait-file-parts/data-url.js): the store
// takes file references only, so a portrait that cannot be filed shows in no view and is gone after a reload. Quality goes first and only a little, then the size in
// small steps down to 675 pixels wide, and only what still does not fit is drawn at a lower quality or smaller than that.

import { parseImageDataUrl } from '../portrait/portrait-file.js';

// Enough source resolution for the full-screen dossier viewer and high-DPI mobile/tablet displays.
const MAX_SIDE = 1536;
const MIN_WIDTH = 675;
const MAX_DATA_URL_LENGTH = 1_600_000;   // what may stay image data when no size fits (a browser that encodes neither type)

// The tries, best first, as [width, quality], for a picture drawn `width` pixels wide at most.
function* tries(width) {
    for (const quality of [0.88, 0.84, 0.8, 0.76, 0.72]) yield [width, quality];
    const least = Math.min(width, MIN_WIDTH);
    for (let now = width; now > least;) {
        now = Math.max(least, now * 0.92);
        for (const quality of [0.8, 0.74]) yield [now, quality];
    }
    for (const quality of [0.66, 0.58, 0.5]) yield [least, quality];
    for (let now = least * 0.85; now >= 64; now *= 0.85) yield [now, 0.66];
}

async function decoded(file) {
    const source = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read image.'));
        reader.readAsDataURL(file);
    });
    const image = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Could not decode image.'));
        img.src = source;
    });
    if (!Number.isFinite(image.width) || !Number.isFinite(image.height) || image.width <= 0 || image.height <= 0) throw new Error('Could not decode image dimensions.');
    return image;
}

/** `{ dataUrl, mime, sourceName, width, height, updatedAt }` of a picked image file, the largest and best that a portrait file may hold. */
export async function compressPortrait(file) {
    if (!file || !file.type?.startsWith('image/')) throw new Error('Choose an image file.');
    const image = await decoded(file);
    const canvas = document.createElement('canvas');
    const draw = width => {
        canvas.width = Math.max(1, Math.round(width));
        canvas.height = Math.max(1, Math.round(width * image.height / image.width));
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('Image processing is unavailable in this browser.');
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
    };
    const encode = quality => {
        const value = canvas.toDataURL('image/webp', quality);
        return value.startsWith('data:image/webp') ? value : canvas.toDataURL('image/jpeg', quality);
    };
    let drawn = 0;
    let dataUrl = '';
    for (const [width, quality] of tries(image.width * Math.min(1, MAX_SIDE / Math.max(image.width, image.height)))) {
        if (width !== drawn) draw(width);
        drawn = width;
        dataUrl = encode(quality);
        if (parseImageDataUrl(dataUrl)) break;
    }
    if (!dataUrl || dataUrl.length > MAX_DATA_URL_LENGTH) throw new Error('Portrait is still too large after compression. Try a smaller image.');
    return { dataUrl, mime: dataUrl.slice(5, dataUrl.indexOf(';')), sourceName: file.name, width: canvas.width, height: canvas.height, updatedAt: Date.now() };
}
