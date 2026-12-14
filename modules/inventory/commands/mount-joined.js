// `inventory.mountJoined { stack, key }`: a mount or cart the Bag holds as an item ("+ item Brown mare | mount") is the story's own mount of that name
// (rule mark oneMount): the item goes and what it carried is on the story's mount `key`, or loose when the story just took it away (`key` null).
// Another module's command only (the scene's, scene/mounts-parts/one-mount.js), so a button never runs it.

import { contentsOf } from '../container-holder.js';
import { loadOnMount } from '../story-parts/item-load.js';
import { take } from '../stacks-parts/taking.js';

export function createMountJoinedCommands() {
    return {
        'inventory.mountJoined'(ctx, payload = {}) {
            if (!ctx.caller) ctx.fail('REFUSED', 'Which mount an item is, is settled by the mount\'s own line.');
            const inv = ctx.draft('inventory');
            const stack = Object.hasOwn(inv.stacks, payload.stack) ? inv.stacks[payload.stack] : null;
            if (!stack) ctx.fail('NOT_FOUND', 'That mount is not in the Bag.');
            const key = typeof payload.key === 'string' ? payload.key : null;
            const all = contentsOf(inv, stack.id);
            // (only what is right in it: a bag on it keeps what it holds)
            const load = all.filter(each => each.in === stack.id).map(each => each.id).sort();
            for (const each of [stack, ...all]) ctx.ifThere('inventory', `/stacks/${each.id}`);
            // (left at a place with it: on the story's mount it is where that mount is)
            if (key !== null) for (const each of all) delete each.place;
            if (key !== null) loadOnMount(inv, load, key);
            else for (const id of load) delete inv.stacks[id].in;
            take(inv, stack, stack.qty);
            return { summary: '', data: { key, n: load.length }, narrate: false };
        },
    };
}
