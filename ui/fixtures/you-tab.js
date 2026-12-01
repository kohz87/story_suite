// The You tab's answers for the harness and the tests, as the queries give them (the Bloodlines of the mock's sample reply: Rav, tired, a bow
// hand and five skills). `youAnswers()` → { reader, sentence, condition, skills }: feed selectYou(youAnswers()).
const skill = (id, name, rankName, rankWord, progress, cost, description) => ({
  id, name, rankName, rankWord, progress, cost, description, rank: ['Novice', 'Apprentice', 'Adept', 'Expert', 'Master', 'Grandmaster', 'Legend'].indexOf(rankName), next: 100, label: `${progress} / 100`,
});

/** The answers the You tab reads, fresh on each call. */
export function youAnswers() {
  return {
    reader: { name: 'Rav' },
    sentence: 'Tired from the yard test; his left boot is still soaked through from the bog road.',
    condition: {
      wounds: { stage: 0, word: 'unhurt' },
      strain: { stage: 1, word: 'winded' },
      lead: ['tired', 'left boot soaked'],
      tags: [{ kind: 'strain', text: 'tired' }, { kind: 'other', text: 'left boot soaked' }],
    },
    skills: [
      skill('sk_archery01', 'Archery', 'Expert', 'expert', 62, 'free', 'bow and sling; aimed shots'),
      skill('sk_arcstep1', 'Arc Step', 'Adept', 'skilled', 35, 'straining', 'a lightning-quick dash'),
      skill('sk_tracking', 'Tracking', 'Adept', 'skilled', 80, 'free', 'spoor, ground and wind'),
      skill('sk_thunder1', 'Thunder Arrow', 'Apprentice', 'trained', 20, 'very straining', 'an arrow wrapped in lightning'),
      skill('sk_swimming', 'Swimming', 'Apprentice', 'trained', 45, 'free', 'rivers and cold water'),
      skill('sk_haggling', 'Haggling', 'Novice', 'knows the basics', 70, 'free', 'buying and selling'),
    ],
  };
}
