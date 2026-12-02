// Many made-up people for the People page in the replica (variant 'crowd'): enough to fill With you, Here, Met elsewhere, Away and Dead, with last-seen turns and the odd followed person.

const NAMES = ['Ansel', 'Bryn', 'Cade', 'Dova', 'Edda', 'Fenn', 'Garrick', 'Hale', 'Isolde', 'Joss', 'Kell', 'Lorna', 'Maro', 'Nessa', 'Orrin', 'Petra', 'Quill', 'Rurik', 'Sable', 'Tamsin', 'Ulric', 'Vesna', 'Wick', 'Yara'];
const ROLES = ['clerk', 'smith', 'scout', 'ferryman', 'healer', 'guard', 'baker', 'scribe'];
const PLACES = ['the harbour', 'the Guild Office', 'the mill', 'Bluewatch gate', 'the old chapel'];
// [kind, count]: kind picks the card's flags.
const PLAN = [['party', 3], ['here', 5], ['away', 3], ['elsewhere', 9], ['dead', 4]];

const meter = n => ({ trust: (n * 7) % 60 - 10, affection: (n * 11) % 50 - 5, desire: 0, tension: (n * 5) % 20 - 8 });

/** { here, elsewhere, deceased } card lists for the crowd (24 people, none shared with the standing cast). */
export function crowdPeople() {
  const out = { here: [], elsewhere: [], deceased: [] };
  let n = 0;
  for (const [kind, count] of PLAN) {
    for (let i = 0; i < count; i += 1, n += 1) {
      const card = {
        personId: `crowd-${NAMES[n].toLowerCase()}`, name: NAMES[n], portrait: null, role: ROLES[n % ROLES.length], aliases: [],
        followed: n % 4 === 0, inParty: kind === 'party', mood: null, meters: meter(n), where: PLACES[n % PLACES.length], lastSeenTurn: 60 - n * 2,
      };
      if (kind === 'party' || kind === 'here') out.here.push(card);
      else if (kind === 'dead') out.deceased.push({ ...card, followed: false, death: { how: 'fell at the gate', when: '', where: null, presumed: false } });
      else out.elsewhere.push({ ...card, lastPlace: card.where, lastSeen: `${3 + n} turns ago`, said: null, away: kind === 'away' });
    }
  }
  return out;
}
