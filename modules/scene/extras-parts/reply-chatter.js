// Choices of every reply (query `choices.replies`): each reply's own display lines, read from its own text.

// Each story reply's display read (`display(mes, message)`, as headChatter) in chat order, from the reader's first message on; the reader's
// messages, system ones, the greeting (before the reader's first message) and faded ones (`faded`: a Set of indexes) are left out.
function eachReply(chat, faded, display, take) {
    const list = Array.isArray(chat) ? chat : [];
    const firstUser = list.findIndex(message => message?.is_user);
    if (firstUser < 0 || typeof display !== 'function') return [];
    const out = [];
    for (let index = firstUser + 1; index < list.length; index += 1) {
        const message = list[index];
        if (!message || message.is_user || message.is_system || faded?.has?.(index)) continue;
        let read = {};
        try { read = display(String(message.mes ?? ''), message) ?? {}; } catch { read = {}; }
        const item = take(read, index);
        if (item) out.push(item);
    }
    return out;
}

/** Every reply's own Choices (query `choices.replies`, for the newest reply's What next): [{ index, choices: [text] }], the same rules as every reply's display read. */
export function replyChoices(chat, faded, display) {
    return eachReply(chat, faded, display, (read, index) => {
        const choices = (Array.isArray(read.choice) ? read.choice : []).map(item => String(item?.text ?? '').trim()).filter(Boolean);
        return choices.length ? { index, choices } : null;
    });
}
