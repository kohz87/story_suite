// The new view's command names that the engine registers under another name or as one dm.set: Quiet scene and End this arc.

import { arcController } from '../../modules/arc/controller.js';

const NO = (message) => ({ ok: false, code: 'FAILED', message });
const RENAMED = Object.freeze({ 'pulse.quiet': 'director.pulse.quiet', 'arc.end': 'director.arc.end' });

/** The names `aliasCommand` answers (the port's `can` counts them). */
export const ARC_NAMES = Object.freeze(['arc.plan', 'arc.accept', 'arc.discard']);
export const ALIAS_NAMES = Object.freeze([...Object.keys(RENAMED), ...ARC_NAMES]);

// Plan the next arc, accept the plan that waits (`text`: the reader's edit of it; `fresh`: an arc of their own), or discard it: the page's planner (modules/arc/controller.js), which writes only through the engine's director.arc.* commands.
async function arcCommand(controller, type, payload) {
  const text = typeof payload?.text === 'string' ? payload.text : null;
  const answer = type === 'arc.discard' ? controller.discard()
    : type === 'arc.accept' ? await controller.accept(text, payload?.fresh === true ? { fresh: true } : {})
      : await controller.plan({ reason: 'manual', note: typeof payload?.note === 'string' ? payload.note : '' });
  return answer?.ok === false ? NO(answer.message) : { ok: true };
}

/** The alias answer for `type`, or null when it is not one of ours. Quiet scene and End this arc are the Director's own commands under their registered names. */
export async function aliasCommand(sdk, type, payload, arc = arcController) {
  if (!ALIAS_NAMES.includes(type)) return null;
  if (ARC_NAMES.includes(type)) return arcCommand(arc(), type, payload);
  if (typeof sdk?.command !== 'function') return NO('The engine has no command.');
  return sdk.command(RENAMED[type], payload ?? {});
}
