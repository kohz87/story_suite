// Builds the Story page's Secrets section: who keeps what from you. Behind the spoiler switch (a lock line with a count and nothing else in the page while the plan is
// hidden); shown, each secret is blurred until tapped. Edit, Mark revealed and Set aside are the reader's own commands, stored on the latest reply so a swipe takes them back.
// secrets = the view-model of ui/select/game-secrets.js; ctx = { command(name, payload), window (for the edit window) }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { openEditWindow } from '../../kit/edit-window.js';
import { editArea } from '../../kit/edit-field.js';
import { spoilerGate } from './spoiler-gate.js';

const CHIPS = { live: 'Live', waiting: 'Waiting', told: 'Told', aside: 'Set aside' };

// What each action sends: a pack secret opens or sets aside its note through NPC State; a made-up one is marked in the notebook.
const SEND = {
  edit: (row, text) => ['director.notebook.edit', { key: row.key, person: row.person, text }],
  told: row => (row.kind === 'pack' ? ['npc.open', { name: row.target, open: [row.key] }] : ['director.notebook.mark', { key: row.key, person: row.person, s: 'told' }]),
  aside: row => (row.kind === 'pack' ? ['npc.open', { name: row.target, close: [row.key] }] : ['director.notebook.mark', { key: row.key, person: row.person, s: 'aside' }]),
};

function secretText(row) {
  const el = h('p', { class: 'gsecret-text', role: 'button', tabindex: '0', 'aria-pressed': 'false', 'aria-label': `${row.name}'s secret, tap to read`, dataset: { blurred: 'true' } }, row.text || 'No words kept for this one.');
  const flip = () => { const hidden = el.dataset.blurred === 'true'; el.dataset.blurred = hidden ? 'false' : 'true'; el.setAttribute('aria-pressed', String(hidden)); };
  el.addEventListener('click', flip);
  el.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); flip(); } });
  return el;
}

function oneSecret(row, ctx) {
  const send = async ([name, payload]) => ctx.command?.(name, payload);
  function edit() {
    const box = editArea({ value: row.text, rows: 6 });
    box.setAttribute('aria-label', `${row.name}'s secret`);
    const win = openEditWindow(ctx.window ?? {}, {
      id: 'secret-editor', title: `${row.name}'s secret`, save: 'Save', content: [h('p', { class: 'ew-hint' }, 'The words the narrator is given when this secret comes out. Keep it a line or two.'), box],
      onSave: async ({ setError } = {}) => {
        const answer = await send(SEND.edit(row, String(box.value ?? '')));
        if (answer?.ok === false) { (setError ?? win?.setError)?.(answer.message || 'That was not saved.'); return false; }
        return true;
      },
    });
  }
  const act = (label, key, enabled) => button({ label, className: 'gbtn', dataset: { act: key }, disabled: !enabled, onClick: () => send(SEND[key](row)) });
  return h('div', { class: 'gsecret', dataset: { secret: row.key, state: row.state, kind: row.kind } },
    h('div', { class: 'gsecret-head' }, h('b', null, row.name), h('span', { class: 'pill2' }, row.kind === 'made' ? 'Made up' : 'Pack'), h('span', { class: `pill2 gsecret-chip ${row.state === 'told' ? 'g' : ''}`.trim() }, CHIPS[row.state])),
    secretText(row),
    row.clues.length ? h('ul', { class: 'gsecret-clues' }, row.clues.map(clue => h('li', { dataset: { shown: String(clue.shown) } }, h('span', { 'aria-hidden': 'true' }, clue.shown ? '✓ ' : '· '), clue.text))) : null,
    h('div', { class: 'gacts' },
      button({ label: 'Edit', className: 'gbtn', dataset: { act: 'edit' }, onClick: edit }),
      act('Mark revealed', 'told', row.state !== 'told'),
      act('Set aside', 'aside', row.state !== 'aside' && row.state !== 'told')));
}

/** Builds the section's box, or null when `secrets` is null (the switch is off). */
export function buildSecrets(secrets, { shown = false, command, window: win } = {}) {
  if (!secrets) return null;
  const ctx = { command, window: win };
  const body = secrets.count === 0 ? h('p', { class: 'ghint' }, 'Nobody has a secret you could read yet.')
    : spoilerGate(shown, () => (secrets.items ?? []).map(row => oneSecret(row, ctx)), { count: secrets.count, label: 'The secrets are hidden' });
  // (the secrets of people not met yet: a count alone, whether the plan is shown or not)
  const unmet = secrets.unmet > 0 ? h('p', { class: 'ghint gsecrets-unmet' }, `${secrets.unmet} more for people you have not met yet`) : null;
  return h('div', { class: 'gbox gevl gsecrets', dataset: { card: 'secrets' } }, body, unmet);
}
