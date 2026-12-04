// Asks another module's query from inside a command: { ok, value } where a query that is missing or throws gives ok false and null.

export function ask(ctx, name, args) {
    try {
        return { ok: true, value: ctx.query(name, args) ?? null };
    } catch {
        return { ok: false, value: null };
    }
}
