/* The prompt box of a portrait window while the quick model writes the description: the status line, and when a finished text may take the box. */

const TEXT = Object.freeze({
    writing: 'Writing a picture description from the dossier. Until it is ready, this is the prompt built by rule.',
    done: 'Written from the dossier by the quick model. Edit it as you like.',
    missing: 'The quick model did not answer, so this is the prompt built by rule.',
    empty: 'The quick model gave no usable description, so this is the prompt built by rule.',
    body: 'The quick model\'s description did not fit this person, so this is the prompt built by rule.',
    edited: 'You changed the prompt, so your text was kept.',
    changed: 'The dossier or the portrait settings changed meanwhile, so the new description was not used.',
});

/**
 * `box` (the textarea) and `line` (the status line) of one open window; `job()` gives the person's describe job now (describe-job.js) or null;
 * `current()` is false once the window is closed or the chat changed; `onWritten(text, key)` runs after a text was put in the box.
 * start() asks anew (dropping an earlier ask); stop() drops a running ask and clears the line.
 */
export function createWrittenBox({ box, line, job, current, onWritten = () => {} }) {
    let asked = null;
    const tell = text => {
        if (!line) return;
        line.textContent = text;
        line.hidden = !text;
    };
    const drop = () => { asked?.abort(); asked = null; };
    async function start() {
        drop();
        tell('');
        const mine = job();
        if (!mine || !box) return false;
        const control = new AbortController();
        asked = control;
        const shown = box.value;
        let touched = false;
        const touch = () => { touched = true; };
        box.addEventListener?.('input', touch);
        tell(TEXT.writing);
        const out = await mine.write(control.signal);
        box.removeEventListener?.('input', touch);
        if (asked !== control) return false;
        asked = null;
        if (!current()) return false;
        if (job()?.key !== mine.key) { tell(TEXT.changed); return false; }
        if (touched || box.value !== shown) { tell(TEXT.edited); return false; }
        if (!out.ok) { tell(out.said ? `${out.said} This is the prompt built by rule.` : TEXT[out.why] ?? TEXT.missing); return false; }
        box.value = out.positive;
        tell(TEXT.done);
        onWritten(out.positive, mine.key);
        return true;
    }
    return { start, stop() { if (asked) { drop(); tell(''); } } };
}
