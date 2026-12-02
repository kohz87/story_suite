// The visible effects the settings walk checks after a change, for the rows that have one (Look, Panel background, Calendar, a module switch).

const LOOK_ROWS = new Set(['host.panelStyle', 'host.glassStrength', 'host.font', 'host.textSize']);
const CUSTOM_ONLY = ['world.era', 'world.months', 'world.weekdays', 'world.leapYears'];

// The category a module's own settings are on (its switch is under What the suite tracks).
const MODULE_PAGES = { 'npc-state-delta': 'people', extras: 'extras' };

const on = value => value === true || value === 'true';
const parse = text => { try { return JSON.parse(text ?? 'null'); } catch { return null; } };

// Turning a module off should grey its own Settings page (its rows can no longer be changed).
async function moduleGreys(session, control, ctx) {
  const target = MODULE_PAGES[control.id.slice(4)] ?? null;
  if (!target) return { name: 'module page greys', pass: null, note: 'the module has no category of its own' };
  if (!(await session.sections()).includes(target)) return { name: 'module page greys', pass: false, note: `the module's category "${target}" is not listed` };
  await session.gotoSection(target);
  const rows = (await session.controls()).filter(c => c.kind !== 'act' && !c.id.startsWith('mod:') && !c.id.startsWith('sub:'));
  const live = rows.filter(c => !c.disabled).map(c => c.id);
  await session.gotoSection(ctx.section);
  await session.controls();
  if (!rows.length) return { name: 'module page greys', pass: true, note: `${target}: no rows left` };
  return { name: 'module page greys', pass: live.length === 0, note: live.length ? `${target}: ${live.length} of ${rows.length} rows still editable (${live.slice(0, 3).join(', ')}${live.length > 3 ? ', …' : ''})` : `${target}: all ${rows.length} rows greyed` };
}

/**
 * Checks the visible effect of the change just made, when the row has one. `ctx` = { section, from, to, look0, look1, idsBefore, idsAfter }.
 * Returns `{ name, pass, note }` (pass null when the check could not run), or null when the row has no visible effect to check.
 */
export async function checkEffect(session, control, ctx) {
  const { id } = control;
  if (LOOK_ROWS.has(id)) {
    const pass = ctx.look0 !== ctx.look1;
    return { name: 'suite look changes', pass, note: pass ? 'computed style or attributes changed' : 'nothing on the suite view changed (style, fonts, blur, attributes)' };
  }
  if (id === 'look.panelBg') {
    const want = on(ctx.to) ? 'on' : 'off';
    const got = parse(ctx.look1)?.attrs?.['data-panelbg'] ?? '(none)';
    return { name: 'suite data-panelbg', pass: got === want, note: `data-panelbg=${got}, wanted ${want}` };
  }
  if (id === 'world.calendar') {
    const custom = ctx.to === 'Custom';
    const shown = CUSTOM_ONLY.filter(k => ctx.idsAfter.includes(k));
    const pass = custom ? shown.length === CUSTOM_ONLY.length : shown.length === 0;
    return { name: 'Custom-only rows follow Calendar', pass, note: `Calendar ${ctx.to}: ${shown.length ? shown.join(', ') : 'no Custom rows'} shown` };
  }
  if (id.startsWith('mod:') && !on(ctx.to)) return moduleGreys(session, control, ctx);
  return null;
}
