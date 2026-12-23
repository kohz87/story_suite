// `~ item Ash wagon | note: …` where that is a mount of the story's and no item (static rule mark `townLoad`): a note that plainly says how it is or where it stands is
// the mount's own condition or `where`; any other is left, and the line's reason says what to write.

import { foldKey } from '../../../core/text.js';
import { CORE_FEATURE } from '../../../core/features.js';
import { labelOf } from '../../scene/domains/common.js';
import { resolveDef } from '../../scene/names.js';
import { MAX_CONDITION } from '../../scene/mounts-parts/caps-text.js';
import { captureMount } from '../../scene/mounts-parts/capture.js';
import { mountOnceNamed } from '../../scene/mounts-parts/known-name.js';
import { featureOn } from '../state.js';
import { marked } from './shared-marked.js';

// "stabled at the Brass Eel", "parked behind the tannery", "with the party".
const WHERE = /^(?:with\s+the\s+party|(?:stabled|parked|halted|tethered|tied(?:\s+up)?|penned|stalled|pastured|kept|left|waiting|standing|hitched)\s+(?:at|in|inside|outside|behind|beside|by|near|on|under|to)\s+\S.*)$/iu;
// "lame in the left fore", "badly worn", "rested and fed": a word for how it is comes first.
const STATE = /^(?:(?:very|still|now|badly|slightly|a\s+(?:little|bit)|well|half|freshly|newly)[\s-]+)*(?:lame|tired|weary|sore|hurt|sick|ill|sound|healthy|fit|strong|thin|dirty|clean|wet|dry|empty|full|fresh|shod|worn|torn|broken|cracked|damaged|dented|scorched|repaired|mended|patched|greased|cleaned|rested|exhausted|injured|wounded|bruised|fed|loaded|saddled|unsaddled|laden|winded|spooked|skittish|calm)(?!\p{L})/iu;

/** The result of the line read as the mount's own, or null when it is an ordinary item line. */
export function asMountNote(ctx, inv, line, name) {
    const note = String(labelOf(line, 'note') ?? '').trim();
    if (line.op !== '~' || !note || !marked(ctx, 'townLoad') || !featureOn(ctx, CORE_FEATURE.mounts)) return null;
    const scene = ctx.read('scene');
    const row = Object.values(scene?.mounts ?? {}).find(each => foldKey(each?.name) === foldKey(name)) ?? scene?.mounts?.[mountOnceNamed(scene, name)] ?? null;
    // (a thing so called in the Bag or left somewhere is what an item line means)
    const known = resolveDef(inv, name);
    if (!row || known.status === 'ambiguous' || Object.values(inv.stacks).some(stack => stack.def === known.id)) return null;
    // (a line that says more than its note is no plain note)
    const more = ['qty', 'quantity', 'count', 'in', 'on', 'to', 'from', 'left at', 'name', 'rename', 'wear', 'equipped'].some(label => labelOf(line, label) !== null);
    const label = more ? null : WHERE.test(note) ? 'where' : STATE.test(note) && Array.from(note).length <= MAX_CONDITION ? 'condition' : null;
    if (label) return captureMount(ctx, { op: '~', name: row.name, text: '', labels: { [label]: note } });
    return ctx.fail('REFUSED', `${row.name} is a mount or cart, not an item, so the note was not kept: use its ~ mount line, with condition: or where:`);
}
