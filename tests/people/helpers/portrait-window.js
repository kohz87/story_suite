// A page just big enough for the two portrait windows: an overlay whose boxes, status line and buttons are found by the selectors the code uses, typing and
// clicking included; and a quick model the test answers by hand (`asked` holds the requests, `answer(text)` ends the newest).
export function element(init = {}) {
    const listeners = {};
    return {
        value: '', textContent: '', innerHTML: '', hidden: true, disabled: false, isConnected: true, dataset: {}, style: { setProperty() {} }, ...init,
        addEventListener(type, run) { (listeners[type] ??= []).push(run); },
        removeEventListener(type, run) { listeners[type] = (listeners[type] ?? []).filter(one => one !== run); },
        dispatch(type, event = {}) { for (const run of [...(listeners[type] ?? [])]) run({ target: this, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {}, ...event }); },
        setAttribute() {}, removeAttribute() {}, focus() {}, select() {}, setSelectionRange() {}, querySelectorAll: () => [], matches: () => false, closest: () => null,
    };
}
const unescape = text => text.replace(/&quot;/g, '"').replace(/&#0?39;/g, '\'').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** document with createElement whose innerHTML fills the two prompt boxes (`#<prefix>_positive`, `#<prefix>_negative`). → { document, overlay() } */
export function page(prefix) {
    let overlay = null;
    const create = () => {
        const found = new Map();
        const made = element({ className: '', id: '' });
        let html = '';
        Object.defineProperty(made, 'innerHTML', { get: () => html, set(value) {
            html = value;
            for (const which of ['positive', 'negative']) {
                const box = new RegExp(`<textarea id="${prefix}_${which}"[^>]*>([\\s\\S]*?)</textarea>`).exec(html);
                if (box) found.set(`#${prefix}_${which}`, element({ value: unescape(box[1]) }));
            }
        } });
        made.querySelector = selector => { if (!found.has(selector)) found.set(selector, element()); return found.get(selector); };
        made.remove = () => { made.isConnected = false; };
        // a reader's typing: the box's own listeners, then the window's
        made.type = (which, text) => {
            const box = made.querySelector(`#${prefix}_${which}`);
            box.value = text;
            box.dispatch('input');
            made.dispatch('input', { target: { matches: selector => selector.includes(`#${prefix}_${which}`) } });
        };
        made.click = selector => made.dispatch('click', { target: { closest: asked => (asked === selector ? { dataset: {} } : null), matches: () => false } });
        return made;
    };
    const classList = { add() {}, remove() {} };
    const body = { classList, appendChild(made) { overlay = made; } };
    return { document: { body, documentElement: { classList }, activeElement: null, createElement: create, querySelector: () => null, getElementById: () => null }, overlay: () => overlay };
}

export function quickModel() {
    const asked = [];
    return {
        asked,
        ask(request) {
            return new Promise(resolve => {
                const entry = { request, done: resolve };
                asked.push(entry);
                request.signal?.addEventListener('abort', () => resolve({ ok: false, text: '', error: 'ABORTED' }), { once: true });
            });
        },
        async answer(result) { asked.at(-1).done(typeof result === 'string' ? { ok: true, text: result, error: null } : result); await settle(); },
    };
}
export const settle = async () => { for (let i = 0; i < 12; i += 1) await new Promise(resolve => setImmediate(resolve)); };

/** An answer a good model would give (plain prose, about 100 words, no word for the body's shape). */
export const DESCRIPTION = 'A vertical 9:16 portrait of a young woman who works as a runner in an old tower. She stands turned toward a lamp with her face to the viewer, one hand lifting a small lantern and the other resting on a coil of rope. Warm light falls on her face and leaves the far side in soft shadow. She wears a green wool coat with brass buttons, a brown scarf and fingerless gloves. Her skin is pale and freckled, her red hair is loosely braided, and her grey eyes are calm and a little tired. Behind her, worn stone steps climb past a narrow window into the dark.';
