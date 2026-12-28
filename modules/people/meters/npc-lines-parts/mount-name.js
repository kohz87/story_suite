// A mount's name is no person (rule mark `mountNoNpc`; owner, 28 Dec: the horse Asta got a dossier on every rerun). Lines about someone nobody has a record of,
// whose name one of the party's mounts has or had, change nothing and are no Problem. Someone listed already stays a person, also when they are ridden.
import { labelKey } from '../../dossier/cast-dossier-parts/shared-text.js';
import { knownPerson } from './stub.js';

export const MOUNT_MARK = 'mountNoNpc';

/** Whether one of `mounts` (the scene's rows) has this name, or had it before. */
export function mountNamed(mounts, name) {
    const asked = labelKey(name);
    return Boolean(asked) && Object.values(mounts && typeof mounts === 'object' ? mounts : {}).some(row => [row?.name, ...(Array.isArray(row?.was) ? row.was : [])].some(known => labelKey(known) === asked));
}

/** `handler` for the lines about a person, with those about a mount passed over (lines mode, a reply with the mark). */
export function pastMounts(handler, linesMode) {
    return function personLine(ctx, line = {}) {
        const mount = linesMode(ctx) && ctx.carrier?.rules?.includes(MOUNT_MARK) && !line.personId && mountNamed(ctx.read('scene')?.mounts, line.name) && !knownPerson(ctx, line.name);
        return mount ? { summary: '', data: {}, narrate: false } : handler(ctx, line);
    };
}
