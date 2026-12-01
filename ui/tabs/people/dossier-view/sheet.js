// Builds the dossier sheet for one person: the portrait column on the left (on top on a phone), then the sections in the design's order on the right.
// Sections with nothing to show are left out; a dead person's Death section leads. Styles: ui/css/dossier-sheet.css and dossier-story.css (.dsheet).
import { h } from '../../../kit/dom.js';
import { portraitColumn } from './portrait-column.js';
import { rightNowSection } from './right-now.js';
import { withYouSection } from './with-you.js';
import { whoSection } from './who-they-are.js';
import { looksSection } from './how-they-look.js';
import { abilitiesSection } from './abilities.js';
import { tiesSection } from './ties-section.js';
import { storyTogetherSection } from './story-together.js';
import { secretsSection } from './secrets-section.js';
import { moreSection } from './more-section.js';

/**
 * Builds the sheet for `d`. opts = portraitColumn's (following, canEdit, canRefresh, menu, partyButton, onFollow(), onPortrait(), onEdit(), onRefresh(), onMore())
 * plus lead (a node shown first on the right: the Death section), openPerson(id) (a tie's dossier) and onAddMemory() (the Add a memory button; left out without it).
 * The returned root has the class `dsheet`; its `.dcol-port` and `.dcol-right` columns are the two parts the phone stacks.
 */
export function dossierSheet(d, opts = {}) {
  const alive = d.life === 'alive';
  const sections = [
    opts.lead ?? null,
    alive ? rightNowSection(d) : null,
    alive ? withYouSection(d) : null,
    whoSection(d),
    looksSection(d),
    abilitiesSection(d),
    tiesSection(d, { openPerson: opts.openPerson }),
    storyTogetherSection(d, { onAdd: opts.onAddMemory }),
    secretsSection(d),
    moreSection(d),
  ].filter(Boolean);
  return h('div', { class: 'dsheet', dataset: { personId: String(d.id ?? '') } },
    portraitColumn(d, opts),
    h('div', { class: 'dcol-right' }, sections));
}
