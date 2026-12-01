// Story Suite v2: the prompt-block registry. A module registers its named pieces of narrator text here: wording the reader may edit,
// and format the code reads (kept as they are). Registration only; what a block says to the reader is resolve.js's job.

export const BLOCK_KINDS = Object.freeze(['wording', 'format']);

const ID = /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)*$/;

/** A block as registered: `id` (dotted slug, unique), `module` (the module that owns it), `title` (the reader's words), `kind`, `text` (the default). */
function checked(block) {
    const problem = (why) => { throw new TypeError(`Prompt block ${block?.id ?? '?'}: ${why}`); };
    if (!block || typeof block !== 'object') problem('not an object');
    if (typeof block.id !== 'string' || !ID.test(block.id)) problem('id must be a dotted lowercase slug');
    if (typeof block.module !== 'string' || !block.module) problem('module is required');
    if (typeof block.title !== 'string' || !block.title.trim()) problem('title is required');
    if (!BLOCK_KINDS.includes(block.kind)) problem(`kind must be one of ${BLOCK_KINDS.join(', ')}`);
    if (typeof block.text !== 'string') problem('default text must be a string');
    return Object.freeze({ ...block });
}

/** An empty registry. `register(block)` adds one (a duplicate id throws); `setModuleBlocks(module, list)` replaces every block of a module (for blocks
 * made from settings, such as the card's custom fields); `get(id)` → the block or null; `list()` → all blocks in registration order; `modules()` → module ids in first-seen order. */
export function createBlockRegistry() {
    const blocks = new Map();
    const registry = {
        register(block) {
            const next = checked(block);
            if (blocks.has(next.id)) throw new Error(`Prompt block ${next.id} is registered twice`);
            blocks.set(next.id, next);
            return next;
        },
        setModuleBlocks(module, list) {
            for (const [id, block] of [...blocks]) if (block.module === module) blocks.delete(id);
            return (Array.isArray(list) ? list : []).map(block => registry.register({ ...block, module }));
        },
        get: id => blocks.get(id) ?? null,
        list: () => [...blocks.values()],
        modules: () => [...new Set([...blocks.values()].map(block => block.module))],
    };
    return registry;
}
