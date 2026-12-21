// The inventory's prompt blocks for the item line's teaching: the description label (one sentence) and the containers, things left at a place
// and keepsakes (one paragraph), things given to you, gear set out at a camp and a new thing's weight (one sentence each). All are added to the item line's grammar in the static prompt, after the scene's item sentences. Pure data.

const block = (id, title, kind, text) => Object.freeze({ id, module: 'inventory', title, kind, text });

export const INVENTORY_PROMPT_BLOCKS = Object.freeze([
    block('inventory.teach.desc', 'Items: description label', 'wording',
        'An item line may end with "| desc: a few words on what the item is", at most 120 characters; write it the first time the story names the item, and leave it out after that.'),
    block('inventory.teach.containers', 'Items: carriers, places and keepsakes', 'wording',
        'An item put in a carried pack, quiver or pouch takes "| in: Pack", and one loaded on a mount or cart takes "| on: Brown mare". "- item Wool blanket | left at: Bluewatch cottage" puts it down at a place, and "+ item Wool blanket | from: Bluewatch cottage" takes it again, only when you are there; things at a place you are not at are out of reach. "- item Yew bow | to: Sai" gives one thing to a person, and "+ item Yew bow | from: Sai" takes it back. Clothes and other things bought or found for someone are items too: "+ item Hooded grey shawl | to: Ys" gives it to Ys: weapons and armour into Ys\'s Equipment, clothes and the rest into Ys\'s bag or Inventory; for {{user}}, "+ item Calfskin boots | equipped". Arrows, bolts and the like are their own item in the quiver: + item Iron arrows | qty: 16 | in: Quiver.'),
    // (owner, 14 Dec: told of both lines, the narrator wrote both and a mule was in the Bag twice; the second block is for a story with Transport off)
    block('inventory.teach.mounts', 'Items: mounts and carts', 'wording',
        'An animal you ride or lead, or a cart, is a mount: write only its + mount line, never a + item line for it too. Stabling it is "~ mount Brown mare | where: stabled at North-Mire stable"; what it carries stays on it.'),
    block('inventory.teach.mount-items', 'Items: mounts and carts, Transport off', 'wording',
        'A new mount or cart is "+ item Brown mare | mount", and stabling it is "- item Brown mare | left at: North-Mire stable"; what it carries stays on it.'),
    // (owner, 3 Dec: the miss scan found things handed over by others, or bought for a companion, were the items most often never added)
    block('inventory.teach.received', 'Items: things given to you', 'wording',
        'When someone hands, lends or sells something to you or your party, or you buy for a companion, write + item for it.'),
    // (owner, 4 Dec: a camp set up in a cave left no base in the Bag: the narrator wrote no left at: line for the gear set out)
    // (owner, 16 Dec: moving out with everything, then leaving the horses and packs at a cave home, wrote no item lines; the last two sentences)
    block('inventory.teach.camp', 'Items: gear set out at a camp', 'wording',
        "When you make camp or settle in somewhere and set gear out there (a tarp, bedroll, pot), write - item X | left at: the place for each thing left set up, and + item X | from: the place when it is packed again. When moving out of a place and taking what was kept there, write + item X | from: the place for each thing while still there. When mounts or gear stay behind at camp or home while the story goes on elsewhere, write - item X | left at: the place for each thing, and for each mount the line that stables it."),
    // (owner, 21 Dec: the bag grew by itself: a food named anew, old clothes left on, a lease's key kept, what stays at a place left for good)
    block('inventory.teach.tidy', 'Items: keeping the list tidy', 'wording',
        'Add to an item already listed rather than naming it anew; keep one entry for each kind of food or fodder, and change its note when it is restocked. What is stored in a house, loft, larder or stable is "| left at: that place", not only a note. When something listed is handed over, used up, spoiled or thrown away, write - item Name | qty: how many; when a lease, quest, sale or journey ends, do the same for the key, pass or paper that was only for it. When a place is left for good, write - item Name | qty: how many | from: the place for what stays behind. "~ item Frieze cloak | equipped: none" takes a worn thing off; "~ item Frieze cloak | equipped: cloak" puts it on. When new clothes or gear replace old ones, take the old ones off or write them gone in the same reply; a companion\'s old ones, write gone.'),
    // (owner, 21 Dec: a camping kit and a bathtub both weighed 1; the line that makes a new item may give its weight, rule mark itemWeight)
    block('inventory.teach.weight', 'Items: weight of something new', 'wording',
        'For something new and not small, add the weight of one: "| weight: 30" for a bathtub, 6 a camping kit; not animals or carts.'),
]);
