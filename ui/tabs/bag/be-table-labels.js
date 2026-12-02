// The words the free-form table shows for where an item is (H17): a row's small caption, in bag-edit-where.js's terms.

/** The caption of a destination key: loose, in a container, worn, given to someone, or left at a place. `item` and `people` name them. */
export function choiceLabel(key, item, people = []) {
  if (key === 'loose') return 'Carried, loose';
  if (key === 'worn') return 'Worn';
  if (key.startsWith('in:')) return `Carried in ${item?.boxes?.find(box => `in:${box.stack}` === key)?.name ?? 'a container'}`;
  if (key.startsWith('give:')) return `Given to ${people.find(person => `give:${person.id}` === key)?.name ?? 'someone'}`;
  return `Left at ${key.slice(5)}`;
}
