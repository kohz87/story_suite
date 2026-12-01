// The new view's command names that the engine registers under another name or as one dm.set: Quiet scene, End this arc and Spend points.

import { arcController } from '../../modules/arc/controller.js';
import { actorIdOf } from '../../modules/rpg/roster-parts/actor-id.js';

const NO = (message) => ({ ok: false, code: 'FAILED', message });
const RENAMED = Object.freeze({ 'pulse.quiet': 'director.pulse.quiet', 'arc.end': 'director.arc.end' });

/** The names `aliasCommand` answers (the port's `can` counts them). */
export const ARC_NAMES = Object.freeze(['arc.plan', 'arc.accept', 'arc.discard']);
export const ALIAS_NAMES = Object.freeze([...Object.keys(RENAMED), ...ARC_NAMES, 'rpg.stats.spend']);

// The member's Character block row of dataModules.setup, found by the actor id the sheet gives it.
function blockOf(sdk, member) {
  const rows = sdk?.query?.('dataModules.setup', {});
  return (Array.isArray(rows) ? rows : []).find((row) => row?.pinned === true && row.pinnedDefinition?.role === 'character' && actorIdOf(row.module) === member) ?? null;
}

/** A row command name a plug-in sheet may name. */
const COMMAND_NAME = /^[A-Za-z][\w.-]{0,79}$/;

// What each stat was raised by: the Party sheet sends the new values, a plug-in's spend command takes the points bought ({} when nothing changed; { bad } names a stat that is unknown or lowered).
function raisedBy(was, now) {
  const raised = {};
  for (const [key, value] of Object.entries(now ?? {})) {
    const from = was?.[key];
    if (!Number.isInteger(value) || !Number.isInteger(from)) return { bad: 'That is not a stat.' };
    if (value < from) return { bad: 'Points cannot be taken back.' };
    if (value > from) raised[key] = value - from;
  }
  return raised;
}

// The same one `dm.set` the removed Spend points sheet sent: the raised stats and the points left, all or nothing.
async function spend(sdk, payload) {
  const rows = sdk?.query?.('rpg.sheet', {});
  const sheet = (Array.isArray(rows) ? rows : []).find((row) => row?.id === payload?.member);
  // A plug-in sheet (a module that answers `rpg.sheet` itself) names its own spend command on the row: it gets the member and the points bought for each stat.
  const own = sheet?.commands?.spend;
  if (typeof own === 'string' && COMMAND_NAME.test(own)) {
    const raised = raisedBy(sheet.stats, payload?.stats);
    if (typeof raised.bad === 'string') return NO(raised.bad);
    return Object.keys(raised).length ? sdk.command(own, { member: payload?.member, stats: raised }) : { ok: true };
  }
  const block = blockOf(sdk, payload?.member);
  if (!sheet || !block || !sheet.stats) return NO('That character has no points to spend.');
  const fields = {};
  let spent = 0;
  for (const [key, value] of Object.entries(payload?.stats ?? {})) {
    const was = sheet.stats[key];
    if (!Number.isInteger(value) || !Number.isInteger(was)) return NO('That is not a stat.');
    if (value < was) return NO('Points cannot be taken back.');
    if (value > was) { fields[key.toLowerCase()] = value; spent += value - was; }
  }
  if (spent === 0) return { ok: true };
  if (spent > (sheet.points ?? 0)) return NO('There are not that many points to spend.');
  fields.points = sheet.points - spent;
  const subject = block.pinnedDefinition.scope === 'chat' ? null : block.subjects?.[0];
  return sdk.command('dm.set', { module: block.module, fields, ...(subject ? { who: subject } : {}) });
}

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
  if (type === 'rpg.stats.spend') return spend(sdk, payload);
  return sdk.command(RENAMED[type], payload ?? {});
}
