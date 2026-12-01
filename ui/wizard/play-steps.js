// The three steps of character creation with the RPG off, drawn with the New character sheet's own parts (ui/css/wizard.css): Who (the name),
// Skills (the ones the story already taught, then one card per new skill: name, what it does, starting rank, strain cost) and Review.

import { h } from '../kit/dom.js';
import { button } from '../kit/controls.js';
import { MAX_DESC, MAX_NAME, MAX_SKILLS } from '../../modules/skills/ids.js';
import { RANK_NAMES } from '../../modules/skills/ranks.js';
import { COSTS } from '../../modules/skills/strain.js';
import { blankSkill, problemsOfDraft } from './play-draft.js';

const capital = word => `${word.slice(0, 1).toUpperCase()}${word.slice(1)}`;
const ownedLine = row => `${row.name} · ${row.rankName}, ${row.label}${row.cost === 'free' ? '' : ` · ${row.cost}`}`;

/** The Who step: the name. ctx = { run, summary }. */
export function drawPlayWho({ run, summary }) {
  const name = h('input', { type: 'text', maxlength: String(MAX_NAME), value: run.draft.name, dataset: { wiz: 'name' }, onInput: () => { run.draft.name = name.value; summary(); } });
  return h('div', { class: 'wz-form' },
    h('label', { class: 'ef' }, 'Name', name),
    h('p', { class: 'ps-p wz-help' }, 'What the story calls you.'));
}

function select(options, value, label, field, onChange) {
  const node = h('select', { 'aria-label': label, dataset: { field } }, options.map(([key, text]) => h('option', { value: key, selected: key === value }, text)));
  node.value = value;
  node.addEventListener('change', () => onChange(node.value));
  return node;
}

function skillCard(ctx, row, at) {
  const { run, summary, redraw } = ctx;
  const label = row.name || 'the new skill';
  const name = h('input', { type: 'text', maxlength: String(MAX_NAME), value: row.name, 'aria-label': 'Skill name', dataset: { field: 'name' }, onInput: () => { row.name = name.value; summary(); } });
  const about = h('input', { type: 'text', maxlength: String(MAX_DESC), value: row.description, 'aria-label': `What ${label} does`, dataset: { field: 'about' }, onInput: () => { row.description = about.value; } });
  const rank = select(RANK_NAMES.map(word => [word, word]), row.rank, `Starting rank of ${label}`, 'rank', value => { row.rank = value; summary(); });
  const cost = select(COSTS.map(word => [word, capital(word)]), row.cost, `Strain cost of ${label}`, 'cost', value => { row.cost = value; });
  const remove = button({ label: '×', className: 'wz-x', ariaLabel: `Remove ${label}`, dataset: { wiz: 'remove' }, onClick: () => { run.draft.skills.splice(at, 1); redraw(); } });
  return h('div', { class: 'wz-skill', dataset: { skill: String(at) } },
    h('div', { class: 'wz-skill-top' }, h('label', { class: 'ef' }, 'Skill', name), remove),
    h('label', { class: 'ef' }, 'What it does', about),
    h('div', { class: 'wz-pair' }, h('label', { class: 'ef' }, 'Starts at', rank), h('label', { class: 'ef' }, 'Strain cost', cost)));
}

/** The Skills step. ctx = { run, owned, summary, redraw }; `owned`: the reader's skills as skills.list gives them. */
export function drawPlaySkills(ctx) {
  const { run, owned, redraw } = ctx;
  return h('div', { class: 'wz-skills' },
    h('p', { class: 'ps-p' }, 'List what your character can already do. Skills grow only from use, and the story can teach you more.'),
    owned.length ? [h('div', { class: 'ps-sec' }, 'Already yours'), h('ul', { class: 'wz-list' }, owned.map(row => h('li', null, ownedLine(row))))] : null,
    run.draft.skills.length ? h('div', { class: 'wz-cards' }, run.draft.skills.map((row, at) => skillCard(ctx, row, at))) : null,
    h('div', { class: 'wz-add' },
      button({ label: '+ Add a skill', disabled: run.draft.skills.length + owned.length >= MAX_SKILLS, dataset: { wiz: 'add' }, onClick: () => { run.draft.skills.push(blankSkill()); redraw(); } }),
      h('p', { class: 'ps-p' }, 'Strain cost is what a use takes out of you: free, straining or very straining.')));
}

/** The Review step, with Create. ctx = { run, owned, create }. */
export function drawPlayReview({ run, owned, create }) {
  const problems = problemsOfDraft(run.draft, owned.map(row => row.name));
  const skills = run.draft.skills.filter(row => row.name.trim()).map(row => `${row.name.trim()} · ${row.rank}${row.cost === 'free' ? '' : ` · ${row.cost}`}`);
  const status = h('p', { class: 'ps-p wz-status', role: 'status' }, run.message);
  const make = button({ label: 'Create', tone: 'primary', disabled: problems.length > 0 || run.busy, dataset: { wiz: 'create' }, onClick: () => create(make, status) });
  const all = [...owned.map(ownedLine), ...skills];
  return h('div', { class: 'wz-review' },
    h('dl', { class: 'ps-kv' },
      h('dt', null, 'Name'), h('dd', { dataset: { review: 'who' } }, run.draft.name.trim() || '—'),
      h('dt', null, 'Skills'), h('dd', null, h('ul', { class: 'wz-list' }, (all.length ? all : ['No skills yet']).map(line => h('li', null, line))))),
    h('ul', { class: 'wz-problems', role: 'alert', hidden: problems.length === 0 }, problems.map(problem => h('li', null, problem))),
    h('div', { class: 'ps-row' }, make),
    status);
}
