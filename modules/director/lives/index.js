// Story Director v2, part **lives** (setting `lives.on`, off by default): people live on while you are away. When a story day passes, up to three people you
// have met, none of them here, get on with their own goals (choose.js); the draw stores how it went (command.js, hook.js). The world pulse tells it when you
// meet them again or someone who knows them is here, and in its place now and then one more beat of the people you know: something you did comes back
// (consequence.js), someone from before (from-before.js), a change of heart (heart.js), a quiet moment after a run of tension (breather.js). No model call;
// nothing but the draw and the marks of what was told (beats-marks.js) is stored.

import { DRAW, drawCommand } from './command.js';
import { livesDomain, readLives } from './domain.js';
import { livesHook } from './hook.js';

/**
 * director.lives.status() → null while the switch is off, else { moved, told, did, before, heart }: the kept rows (at most 24), how many of them were told, and
 * the pulse's beats whose marks stand (beats-marks.js): something you did that came back, someone from before, a change of heart.
 */
function livesStatus(state, args = {}, tools = null) {
    if (tools?.settings?.()?.on !== true) return null;
    const { rows, told, beats } = readLives(state?.domains?.lives);
    const of = letter => Object.keys(beats).filter(key => key.startsWith(`${letter}_`)).length;
    return { moved: rows.length, told: rows.filter(row => Object.hasOwn(told, row.key)).length, did: of('c'), before: of('r'), heart: of('h') };
}

export const part = {
    domains: { lives: livesDomain },
    commands: { [DRAW]: (ctx, payload) => drawCommand(ctx, payload) },
    queries: { 'director.lives.status': livesStatus },
    hooks: { afterCapture: livesHook },
    settings: {
        defaults: { on: false },
        schema: { on: { type: 'bool', label: 'People live on while you are away', help: 'When a story day passes, up to three people you have met get on with their goals. You hear how it went when you meet again, and now and then someone from before turns up, something you did comes back, someone has a change of heart or the scene gets a quiet moment. Needs the World pulse.' } },
    },
};
