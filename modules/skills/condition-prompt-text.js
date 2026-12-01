// The prompt wording of wounds and strain (the skills module's static text): three change line grammars and one short teaching. Quoted in the
// step (a) plan for the lead's review (new wording, not yet approved as a golden change). Pure strings.

export const HIT_GRAMMAR = '~ hit <who> | steps: <n> | why: <cause>';
export const HEAL_GRAMMAR = '~ heal <who> | steps: <n>';
export const REST_GRAMMAR = '~ rest <who> | kind: night or short';
export const CONDITION_TEACHING = 'Wounds and strain: a blow is a hit line; a skill try costs its strain by itself; a night\'s rest clears strain, a short one takes a step off. Wounds heal with days.';
