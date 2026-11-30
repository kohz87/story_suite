// Builds the Skills list (glyph, kind line, rank pill, seven-step mastery bar, practice to the next rank), the one-skill sheet and the Add skill sheet.
import { h } from '../../kit/dom.js';
import { glyph } from '../../kit/glyphs.js';
import { openSheet } from './slot-picker.js';
import { can } from '../../runtime/can.js';
import { skillForm } from './skill-form.js';

const KIND_LABEL = { attack: 'Attack', area: 'Area attack', magic: 'Magic attack', heal: 'Heal', stance: 'Stance' };
const KIND_GLYPH = { attack: 'atk', area: 'area', magic: 'bolt', heal: 'heal', stance: 'stance' };
const RESOURCE = { stamina: 'Stamina', mana: 'Mana' };

const glyphOf = skill => (glyph(skill.glyph) ? skill.glyph : KIND_GLYPH[skill.kind] ?? 'atk');
const editName = member => (typeof member?.commands?.skillEdit === 'string' ? member.commands.skillEdit : 'rpg.skill.edit');
const text = v => (typeof v === 'string' ? v.trim() : '');
// A sheet that sends `skillForm: null` says this member's skills cannot be edited (a Text RPG companion).
const editable = (member, ctx) => member?.skillForm !== null && can(ctx, editName(member));
// The cost, or nothing when the view has none: 0 means a story-only skill; a cost or resource the view left out is never printed.
function costText(s) {
  if (!Number.isFinite(s.cost)) return '';
  if (s.cost === 0) return 'Story only';
  const pool = text(RESOURCE[s.resource] ?? s.resource);
  return `${s.cost}${pool ? ` ${pool}` : ''}${s.kind === 'stance' ? ' each exchange' : ''}`;
}
const kindText = s => (s.kind === 'stance' && text(s.stance) ? `${text(s.stance)} stance` : text(KIND_LABEL[s.kind] ?? s.kind));
const factsText = s => [text(s.stat), costText(s)].filter(Boolean).join(' · ');
const rowText = s => text(s.line) || [kindText(s), text(s.stat), costText(s)].filter(Boolean).join(' · ');

// The practice toward the next rank: "134/200" (all the practice so far, of what the next rank needs: owner, 25 Nov), "Max" at the top; the sheet's line names the rank and a level it still needs.
const toNext = s => (s.next ? `${Math.max(0, s.practice ?? 0)}/${s.next.at}` : Number.isFinite(s.practice) ? 'Max' : '');
const nextLine = s => (s.next ? `${s.practice ?? 0} of ${s.next.at} to ${s.next.name}${s.next.levelOk ? '' : ` (needs level ${s.next.minLevel})`}` : 'Highest rank');

function masteryBar(mastery, extra) {
  return h(
    'span',
    { class: ['mbar', extra], role: 'img', 'aria-label': `Mastery ${mastery} of 7` },
    [1, 2, 3, 4, 5, 6, 7].map(n => h('i', { class: n <= mastery ? 'on' : null })),
  );
}

/** Opens the sheet for one skill: kind, stat, cost, rank with mastery, and Edit skill. */
export function skillSheet(member, skill, ctx = {}) {
  const sheet = openSheet(ctx, { title: skill.name, subtitle: [member.name, text(skill.rank)].filter(Boolean).join(' · ') });
  const edit = h('button', {
    type: 'button',
    class: 'ps-b',
    onClick: async () => {
      // A sheet that describes its skill form is edited here; any other command takes the member and the skill and does the rest itself.
      if (!member.skillForm) { await ctx.port?.command(editName(member), { member: member.id, skill: skill.name }); sheet.close(); return; }
      sheet.body.replaceChildren(skillForm(member, skill, { port: ctx.port, command: editName(member), done: sheet.close, cancel: () => { draw(); edit.focus(); } }));
      sheet.body.querySelector('[data-field="about"]').focus();
    },
  }, 'Edit skill');
  const draw = () => sheet.body.replaceChildren(...[
    h('div', { class: 'ps-i' },
      h('span', { class: 'ti' }, glyph(glyphOf(skill))),
      h('div', null, h('div', { class: 'ps-n ps-n2' }, kindText(skill)), h('div', { class: 'ps-s' }, factsText(skill)))),
    text(skill.about) ? h('p', { class: 'ps-p' }, text(skill.about)) : null,
    text(skill.rank) && Number.isFinite(skill.mastery)
      ? h('dl', { class: 'ps-kv' }, h('dt', null, 'Rank'), h('dd', null, `${skill.rank}, mastery ${skill.mastery} of 7 `, masteryBar(skill.mastery, 'inline')),
        Number.isFinite(skill.practice) ? [h('dt', null, 'Practice'), h('dd', null, nextLine(skill))] : null)
      : null,
    editable(member, ctx) ? h('div', { class: 'ps-row' }, edit) : null,
  ].filter(Boolean));
  draw();
  return sheet;
}

// The heading's Edit for a sheet with a skill form: the Add skill form while a slot is free, else why there is none.
function addSkillSheet(member, ctx) {
  const sheet = openSheet(ctx, { title: 'Add skill', subtitle: member.name });
  const used = (member.skills ?? []).length;
  const { slots } = member.skillForm;
  if (used >= slots) {
    sheet.body.replaceChildren(h('p', { class: 'ps-p', dataset: { note: 'no-slot' } },
      `No free skill slot: ${member.name} has ${used} skills and ${slots} slots. To change or remove one, tap it in the list, then Edit skill.`));
    return sheet;
  }
  sheet.subtitle(`${member.name} · ${used} of ${slots} slots used. To change a skill, tap it in the list.`);
  sheet.body.replaceChildren(skillForm(member, null, { port: ctx.port, command: editName(member), done: sheet.close, cancel: sheet.close }));
  sheet.body.querySelector('[data-field="name"]').focus();
  return sheet;
}

function skillRow(member, skill, ctx) {
  return h(
    'button',
    { type: 'button', class: ['sk', skill.kind === 'stance' ? 'stance' : null], dataset: { skill: skill.name }, onClick: () => skillSheet(member, skill, ctx) },
    h('span', { class: 'ti' }, glyph(glyphOf(skill))),
    h('span', null, h('b', null, skill.name), h('small', null, rowText(skill))),
    h('span', { class: 'skr' }, h('span', { class: 'rk' }, text(skill.rank)), masteryBar(skill.mastery), toNext(skill) ? h('small', { class: 'skp', title: nextLine(skill) }, toNext(skill)) : null),
  );
}

/** Builds the Skills block for a member (heading with count and Edit, then the rows), or null when there are none and none can be added. */
export function skillsCard(member, ctx = {}) {
  const skills = member.skills ?? [];
  if (!skills.length && !(member.skillForm && editable(member, ctx))) return null;
  const edit = h('button', {
    type: 'button',
    class: 'edit',
    onClick: () => (member.skillForm ? addSkillSheet(member, ctx) : ctx.port?.command(editName(member), { member: member.id })),
  }, 'Edit');
  return h(
    'div',
    { class: 'skills-col' },
    h('div', { class: 'secl' }, `Skills · ${skills.length}`, editable(member, ctx) ? edit : null),
    h('div', { class: 'skl' }, skills.map(s => skillRow(member, s, ctx))),
  );
}
