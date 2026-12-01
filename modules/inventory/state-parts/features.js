// The optional mechanics the inventory domain owns and the module that rolls the dice.

// The optional mechanics this domain owns (MODULES §F100), declared by the core module. A host without
// the Features API ignores the list and every check below takes them as on.
export const FEATURE = Object.freeze({ encumbrance: 'story-block.encumbrance' });
export const INVENTORY_FEATURES = Object.freeze([
    Object.freeze({
        id: FEATURE.encumbrance, label: 'Encumbered', default: true, presets: false,
        describe: 'What the story gives past your carry limit is kept, and you are encumbered (a check penalty) until something is put down. Your own buys and takes are still refused.',
    }),
]);

/** The module whose fight rolls the dice: the only caller `gear.wear { recorded: true }` accepts. */
export const RPG_MODULE = 'story-block';

/** The RPG's feature id: a module whose feature `replaces` it may ask `gear.wear { recorded: true }` too. */
export const RPG_FEATURE = 'story-block.rpg';
