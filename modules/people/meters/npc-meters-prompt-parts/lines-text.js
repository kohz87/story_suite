// The relationships paragraph of the one-pass lines prompt (approved NSD2 wording, plus the G2 default clauses), read from the prompt blocks
// (../../relationship-prompt-blocks.js) at call time, so a reader's edit applies.
import { APPROACH_KINDS } from '../npc-meters-gate.js';
import { blockText } from '../../../../core/prompt-blocks/block-text.js';
import { NPC_RELATIONSHIP_PROMPT_BLOCKS } from '../../relationship-prompt-blocks.js';

const BUILT_IN = ['trust', 'affection', 'desire', 'tension'];

/**
 * The paragraph for one set of features. `via`: the anti-lever feature is on (its sentence is appended as it is today); `rules`: the preset meters' own rules
 * ("id describe", Meter rules while presets are on); `meters`: the ids of the reader's meters that have a rule (they join the list of meters to name). The caps setting
 * and the per-day limit add no text: code enforces them (G2).
 */
export function linesMeterText({ via = true, rules = [], meters = [] } = {}) {
    // SOAKPEOPLE F20: the meters list also names the reader's meters that have a rule in `rules` (built-ins first; G2: a meter with no rule adds no text);
    // with none it is the approved text, byte for byte.
    const extra = meters.filter(id => !BUILT_IN.includes(id));
    const paragraph = blockText(NPC_RELATIONSHIP_PROMPT_BLOCKS, 'npc-state.relationships', { meters: [...BUILT_IN, ...extra].join(', ') });
    const approach = via ? ` ${blockText(NPC_RELATIONSHIP_PROMPT_BLOCKS, 'npc-state.approach', { kinds: APPROACH_KINDS.join(', ') })}` : '';
    const meterRules = rules.length ? ` ${blockText(NPC_RELATIONSHIP_PROMPT_BLOCKS, 'npc-state.meter-rules', { rules: rules.join('; ') })}` : '';
    return `${paragraph}${approach}${meterRules}`;
}
