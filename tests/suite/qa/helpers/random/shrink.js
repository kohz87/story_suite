// Random chats, the shrinker: cuts a failing chat down while the same rule still fails: whole steps first (halves, then one by one), then a reply's
// lines, then the labels of a line. `fails(steps)` → the rule that breaks, or null; nothing is known here of what a step does.

/** `list` without what `fails` does not need: runs of it dropped, the longest first, then shorter ones, until none can go. */
async function cut(list, fails) {
    let kept = list;
    for (let size = Math.ceil(kept.length / 2); size >= 1; size = size === 1 ? 0 : Math.ceil(size / 2)) {
        for (let at = Math.max(0, kept.length - size); ; at = Math.max(0, at - size)) {
            const without = [...kept.slice(0, at), ...kept.slice(at + size)];
            if (without.length < kept.length && await fails(without)) kept = without;
            if (at === 0) break;
        }
    }
    return kept;
}

/** The shortest chat found that still breaks `rule`: `check(steps)` plays one → the rule it breaks, or null. At most `tries` chats are played. */
export async function shrink(steps, rule, check, { tries = 400 } = {}) {
    let left = tries;
    const same = async chat => left > 0 && (left -= 1, await check(chat) === rule);
    let chat = steps, size = Infinity;
    const sizeOf = list => JSON.stringify(list).length;
    while (left > 0 && sizeOf(chat) < size) {
        size = sizeOf(chat);
        chat = await cut(chat, same);
        for (let n = 0; n < chat.length; n += 1) {
            if (!chat[n].lines) continue;
            const put = lines => chat.map((step, at) => (at === n ? { ...step, lines } : step));
            chat = put(await cut(chat[n].lines, lines => same(put(lines))));
            for (let l = 0; l < chat[n].lines.length; l += 1) {
                const label = labels => put(chat[n].lines.map((line, at) => (at === l ? { ...line, labels } : line)));
                chat = label(await cut(chat[n].lines[l].labels, labels => same(label(labels))));
            }
        }
    }
    return chat;
}
