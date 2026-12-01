// A fake port whose game screen lists the same people as the dossier fixtures, so a test can open a dossier from the People page.
import { createFakePort } from '../../ui/port/fake-port.js';
import { fixture } from '../../ui/fixtures/index.js';

/** The default views, with the game screen's People page drawn from the cast fixture. */
export function gameViews(variant = 'default') {
  const views = fixture(variant);
  return { ...views, game: { ...views.game, people: views.people } };
}

export const gamePort = () => createFakePort({ views: gameViews() });
