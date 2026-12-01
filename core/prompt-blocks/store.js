// Story Suite v2: where the reader's prompt overrides are kept: all chats (`readGlobal` / `writeGlobal`: the host settings) and this chat (`readChat` /
// `writeChat`: the chat's metadata). Prompts are not replayed state, so these are plain reads and writes; a change applies from the next reply.

import { clearOverride, keepMine, readOverrides, setOverride } from './overrides.js';

/** `scope` is 'global' (all chats) or 'chat' (this chat only). Format blocks are read-only: an edit to one throws. */
export function createPromptStore({ registry, readGlobal = () => ({}), writeGlobal = () => {}, readChat = () => ({}), writeChat = () => {} }) {
    const maps = {
        global: { read: () => readOverrides(readGlobal()), write: map => writeGlobal(map) },
        chat: { read: () => readOverrides(readChat()), write: map => writeChat(map) },
    };
    const scoped = scope => {
        if (!maps[scope]) throw new TypeError(`Unknown prompt override scope: ${scope}`);
        return maps[scope];
    };
    const blockOf = id => {
        const block = registry.get(id);
        if (!block) throw new Error(`No prompt block ${id}`);
        return block;
    };
    const edit = (map, id, update) => {
        const block = blockOf(id);
        if (block.kind !== 'wording') throw new Error(`Prompt block ${id} is read-only`);
        return update(map, block);
    };
    return {
        /** The overrides of one scope → { [id]: { text, base } }. */
        overrides: scope => scoped(scope).read(),
        /** Set `text` as this scope's override of block `id` (blank or the default text removes it; for this chat, the default over an all-chats text is kept). */
        set(id, text, scope = 'global') {
            const { read, write } = scoped(scope);
            const overOther = scope === 'chat' && Object.hasOwn(maps.global.read(), id);
            write(edit(read(), id, (map, block) => setOverride(map, block, text, { overOther })));
        },
        /** Remove this scope's override of `id`: Reset to default, or Use new after a default changed. */
        reset(id, scope = 'global') {
            const { read, write } = scoped(scope);
            write(clearOverride(read(), id));
        },
        /** Keep mine: the override stays and is written against the current default. */
        keep(id, scope = 'global') {
            const { read, write } = scoped(scope);
            write(edit(read(), id, (map, block) => keepMine(map, block)));
        },
    };
}
