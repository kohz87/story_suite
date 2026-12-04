// The tag on a People card (pure): where they are. Here, With you, or the place they were last seen; a dead person is greyed and tagged Dead.
// Returns { tone, words, dead }: tone is the colour class the card's tag uses (great, good, soft), words the text after the dot.

/** The tag of a collected person (people-collect.js); `where` is the place now, `lastPlace` the one last seen. */
export function tagOf(person = {}) {
  if (person.state === 'dead') return { tone: 'soft', words: 'Dead', dead: true };
  if (person.state === 'with-you') return { tone: 'great', words: 'With you', dead: false };
  if (person.state === 'here') return { tone: 'good', words: 'Here', dead: false };
  return { tone: 'soft', words: person.lastPlace || person.where || 'Elsewhere', dead: false };
}
