// Dev harness only: `?wizard=play-who|play-skills|play-review` draws the New character window (name and skills) on that step, on the fake port (no engine).

import { createPlayWizard } from '../wizard/play-wizard.js';

// The window on `step`, with one skill the story already taught and two typed in.
function playDemo(step, { suite, sheetCtx }) {
  const owned = [{ name: 'Climbing', rankName: 'Novice', label: '35 / 100', cost: 'free' }];
  const play = createPlayWizard({ query: name => (name === 'skills.list' ? owned : { name: '' }), command: async () => ({ ok: true }), readerName: () => 'Astra', sheetCtx });
  play.open();
  play.session().draft.skills = [{ name: 'Archery', rank: 'Adept', cost: 'straining', description: 'Bows and slings' }, { name: 'Lightning', rank: 'Apprentice', cost: 'very straining', description: 'Calls it down from a clear sky' }];
  suite.root.querySelector(`.wz-steps button[data-value="${step}"]`)?.click();
}

/** Draws what `value` names over the mounted `suite` (mountSuite's handle). Unknown values draw nothing. */
export function wizardDemo(value, { doc, suite }) {
  if (!value || !value.startsWith('play-')) return;
  const sheetCtx = () => ({ doc, backStack: suite.backStack, sheetHost: suite.root });
  playDemo(value.slice(5), { suite, sheetCtx });
}
