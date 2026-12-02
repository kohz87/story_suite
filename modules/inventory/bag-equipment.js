// The Bag's Equipment group (B2, bag-engine item 4): "You" with your own worn gear (the stack's owner and equipped slot, as today), then
// each travelling companion who has keepsakes of yours, with their keepsakes as NPC State holds them. Pure over the rows and the people's lists.

/**
 * `[{ id: 'you', name: 'You', items: [bagRow] }, { id, name, keepsakes: [{ name, description }] }]`. `worn` are the rows worn by you;
 * `people` are `{ id, name, keepsakes }` (NPC State's list); a person with no keepsakes is left out.
 */
export function equipmentGroups(worn, people, rowOf) {
    const groups = [{ id: 'you', name: 'You', items: worn.map(rowOf) }];
    for (const person of people) {
        if (!Array.isArray(person.keepsakes) || person.keepsakes.length === 0) continue;
        groups.push({ id: person.id, name: person.name, keepsakes: person.keepsakes.map(entry => ({ name: entry.name, description: entry.description ?? '' })) });
    }
    return groups;
}
