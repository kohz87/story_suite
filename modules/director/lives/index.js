// Story Director v2, part **lives** (setting `lives.on`, off by default): people live on while you are away. When a story day passes, up to three people you
// have met, none of them here, get on with their own goals (choose.js); the draw stores how it went (command.js, hook.js). The world pulse tells it when you
// meet them again or someone who knows them is here. No model call, and nothing but the draw is stored.

import { DRAW, drawCommand } from './command.js';
import { livesDomain, readLives } from './domain.js';
import { livesHook } from './hook.js';

/** director.lives.status() → null while the switch is off, else { moved, told }: the kept rows (at most 24) and how many of them were told. */
function livesStatus(state, args = {}, tools = null) {
    if (tools?.settings?.()?.on !== true) return null;
    const { rows, told } = readLives(state?.domains?.lives);
    return { moved: rows.length, told: rows.filter(row => Object.hasOwn(told, row.key)).length };
}

export const part = {
    domains: { lives: livesDomain },
    commands: { [DRAW]: (ctx, payload) => drawCommand(ctx, payload) },
    queries: { 'director.lives.status': livesStatus },
    hooks: { afterCapture: livesHook },
    settings: {
        defaults: { on: false },
        schema: { on: { type: 'bool', label: 'People live on while you are away', help: 'When a story day passes, up to three people you have met get on with their goals. You hear how it went when you meet again. Needs the World pulse.' } },
    },
};
