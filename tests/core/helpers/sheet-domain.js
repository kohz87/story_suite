// A data-module domain written straight into state: `blocks` = { slug: { role?, definition?, fields } } (one chat instance each).
export function sheetDomain(blocks) {
    const domain = { pins: {}, active: {}, instances: {}, perReply: {} };
    Object.entries(blocks).forEach(([slug, block], n) => {
        const id = `pack.chat/${slug}`;
        domain.pins[`h${n}`] = { definition: { ...block.definition, id, slug, name: slug, role: block.role, schema: block.definition?.schema ?? 1, scope: 'chat' }, packId: 'chat', interpreter: 1 };
        domain.active[id] = { hash: `h${n}`, generation: 1, subjects: ['chat'] };
        domain.instances[id] = { chat: { fields: block.fields, timers: {}, offers: {}, settled: {} } };
    });
    return domain;
}
