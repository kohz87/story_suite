// The inventory's money sentences for the static prompt (the coin line and the money line, money-parts/lines.js), as blocks. The code chooses the
// sentence for the chat's currency and fills its [[tokens]]: name (the currency's name), plural, base (the smallest unit's plural), worth (the
// coins and what each is worth), coin (the first larger coin's plural), plural_note (" (plural: X)" or ""), article ("the " or ""), forms
// (" (plural: X, short: Y)" or "", the parts that differ from the name). Pure data.

const block = (id, title, text) => Object.freeze({ id, module: 'inventory', title, kind: 'wording', text });

export const MONEY_PROMPT_BLOCKS = Object.freeze([
    block('inventory.money.coins-worth', 'Money: coins and what each is worth',
        'Money is counted in [[base]]: [[worth]]. A coin line names the coins as the story says them (+ coin 4 [[coin]] 5 [[base]]) or [[base]] (+ coin 35); code adds them up.'),
    block('inventory.money.coins-none', 'Money: counted in the smallest unit',
        'Money is counted in [[base]]. A coin line names [[base]] (+ coin 35).'),
    block('inventory.money.intro', 'Money: the currency\'s name',
        'Money in this story is the [[name]][[plural_note]]. '),
    block('inventory.money.single-unit', 'Money: a single currency with no coins',
        'Money in this story is [[article]][[name]][[forms]]. Name amounts in [[plural]] in narration and in coin lines (+ coin 35); no other coins exist.'),
]);
