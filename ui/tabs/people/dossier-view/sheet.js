// Builds the dossier sheet for one person: the portrait column on the left (desktop) or on top (phone), then the sections in the design's order on the right,
// with the dossier library strip last. Sections with nothing to show are left out. Styles: ui/css/dossier-sheet.css (.dsheet).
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
 * Builds the sheet for `d`. opts = { youName, following, library (an element for the dossier library strip, or null), onPortrait(), onEdit(), onRefresh(), onMore(),
 * openPerson(id) (a tie's dossier), onAddMemory() (the Add a memory button; left out without it) }.
 * The returned root has the class `dsheet`; its `.dcol-port` and `.dcol-right` columns are the two parts the phone stacks.
 */
export function dossierSheet(d, opts = {}) {
  const sections = [
    rightNowSection(d),
    withYouSection(d, { youName: opts.youName ?? 'you' }),
    whoSection(d),
    looksSection(d),
    abilitiesSection(d),
    tiesSection(d, { openPerson: opts.openPerson }),
    storyTogetherSection(d, { onAdd: opts.onAddMemory }),
    secretsSection(d),
    moreSection(d),
  ].filter(Boolean);
  return h('div', { class: 'dsheet', dataset: { personId: String(d.id ?? '') } },
    portraitColumn(d, { following: opts.following, onPortrait: opts.onPortrait, onEdit: opts.onEdit, onRefresh: opts.onRefresh, onMore: opts.onMore }),
    h('div', { class: 'dcol-right' }, sections, opts.library ?? null));
}
