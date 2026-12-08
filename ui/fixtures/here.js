// Builds the Here tab fixture from the fixtures' people who are here, with what they are doing, sample condition tags and one person who just arrived.

const TAGS = Object.freeze({
  brann: [['soaked to the knees', 'blue']],
  torka: [['winded', 'amber'], ['bruised knuckles', 'red'], ['soaked through', 'blue']],
  temiwa: [['fresh', 'green']],
});

export const sampleTags = id => (TAGS[id] ?? []).map(([label, tone]) => ({ id: label, label, tone }));

/** { people, arrived } as ui/select/here.js answers it, from the here list of the fixture's variant. */
export function buildHere(hereList = []) {
  return {
    people: hereList.map(person => ({
      personId: person.personId, name: person.name, portrait: person.portrait ?? null, followed: person.followed === true, inParty: person.inParty === true,
      thought: person.thought ?? null, doing: person.doing ?? null, tags: sampleTags(person.personId),
    })),
    arrived: hereList.length > 2 ? [hereList.at(-1).personId] : [],
  };
}
