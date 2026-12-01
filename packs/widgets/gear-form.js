// The hand-set gear form: the fields and the commands of "+ Add item" and of the Edit of a piece the reader added, as plain data
// so both are tested without a page (as hero-edit.js does for the hero). The fields are those of `ss.editable` kind `fields`; the plans are its
// `plan(changed, all)`.
//
// Two groups: "Item" (Name, Count, Kind, Note) and, only while Kind is Equipment, "Gear" (Slot, Rarity, Equip on / Equipped by).
// The starting kit (`kit`: the chat has no message from the reader yet) offers Rarity; after it Rarity is Common (disabled) in Add. The commands enforce the same rules (inventory.js `handEdit`, `inventory.add`): this form only asks.
// Public face: re-exports its parts.

export { FORM_KINDS, NAME_MAX } from './gear-form-parts/shared-limits.js';
export { addFields, addPlan } from './gear-form-parts/add.js';
export { editFields, editPlan } from './gear-form-parts/edit.js';
