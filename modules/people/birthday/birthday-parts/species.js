// Which peoples age slower than humans (species words): their looks say nothing about their years, and NPC State's life stages are human ones.

const SLOW_AGEING = /(?:^|[^\p{L}])(?:elf|elfs|elves|elven|elvish|elfin|elfkin|drow|dwelf|dwarf|dwarfs|dwarves|dwarven|dwarvish|dwarfish|gnomes?|gnomish|fae|fey|fairy|fairies|faerie|spiritfolk|dragon|dragons|dragonkin|vampires?|vampiric|immortals?|undead|ageless)(?![\p{L}])/iu;

export function slowAgeingPeople(species) {
    return SLOW_AGEING.test(String(species ?? ''));
}
