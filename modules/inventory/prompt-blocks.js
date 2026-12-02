// The inventory's prompt blocks for the item line's teaching: the description label (one sentence) and the containers, things left at a place
// and keepsakes (one paragraph). Both are added to the item line's grammar in the static prompt, after the scene's item sentences. Pure data.

const block = (id, title, kind, text) => Object.freeze({ id, module: 'inventory', title, kind, text });

export const INVENTORY_PROMPT_BLOCKS = Object.freeze([
    block('inventory.teach.desc', 'Items: description label', 'wording',
        'An item line may end with "| desc: a few words on what the item is", at most 120 characters; write it the first time the story names the item, and leave it out after that.'),
    block('inventory.teach.containers', 'Items: containers, left things and keepsakes', 'wording',
        'An item put in a carried pack, quiver or pouch takes "| in: Pack". "- item Wool blanket | left at: the Stray Oar" puts it down at a place, and "+ item Wool blanket | from: the Stray Oar" picks it up again. "- item Yew bow | to: Sai" gives one thing to a person, who keeps it as a keepsake, and "+ item Yew bow | from: Sai" takes it back.'),
]);
