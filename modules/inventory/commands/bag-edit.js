// The Bag Edit window's Save (H10): `inventory.bagEdit` applies one whole Save as one reader edit: the categories, then the containers and
// carriers made, then the table's new rows, the keepsakes taken back (H20) and the table's edits (H17), the carriers' numbers (H22), the moves,
// then the containers removed and the table's deleted rows, then the limits and caps (H22) and the bases ("My base"), then the purse (H25: wallet.set's own handler,
// run for the reader in this Save, with its words and what the narrator is told). Any refusal ends the Save with nothing changed. Replay is
// guarded (bag-edit-guard.js), unless each line stands alone (bag-edit-lines.js).

import { byReader } from '../edit-parts/carry.js';
import { stackIn } from '../stacks.js';
import { parseBagEdit } from '../bag-edit-payload.js';
import { recordBagEditGuard } from '../bag-edit-guard.js';
import { addCategory, renameCategory, orderCategories, setCategory } from '../bag-categories-edit.js';
import { renameContainer, removeContainer } from '../bag-containers-edit.js';
import { addCarrier, setCarry, setLimit, setCap } from '../bag-carriers-edit.js';
import { setBase } from '../bag-bases-edit.js';
import { joinAlike, moveItem } from '../bag-moves.js';
import { addTableRow } from '../bag-table-add.js';
import { editTableRow } from '../bag-table-row-edit.js';
import { deleteTableRow } from '../bag-table-row-delete.js';
import { isPiece, morePieces } from '../bag-table-pieces.js';
import { keepsakePeople } from '../keepsake-people.js';
import { takeBackRow } from '../bag-take-back.js';
import { bringDefs, linesStandAlone, markLines } from '../bag-edit-lines.js';
import { setTheirPurse } from '../companion-purse.js';
import { TOLD, createWalletCommands } from './wallet.js';

const NEW = 'new:';

/** The Save's `inventory.bagEdit` command table entry; `env` as createInventoryCommands gives it (for making a container's item). */
export function createBagEditCommands(env) {
    const setPurse = createWalletCommands(env, null)['wallet.set'];
    return {
        'inventory.bagEdit'(ctx, payload = {}) {
            byReader(ctx);
            const inv = ctx.draft('inventory');
            const edit = parseBagEdit(ctx, payload);
            const refs = new Map();
            // A `new:` reference is a thing this Save made; any other value is the ID as stored.
            const idOf = (value, what) => {
                if (typeof value !== 'string' || !value.startsWith(NEW)) return value;
                return refs.get(value) ?? ctx.fail('INVALID', `${what} is not made in this Save.`);
            };
            const people = keepsakePeople({ domains: { people: ctx.read('people') } });
            const before = ctx.read('inventory');
            const alone = linesStandAlone(before, edit);
            if (!alone) recordBagEditGuard(ctx, inv, edit, people);
            for (const row of edit.categories.add) refs.set(NEW + row.ref, addCategory(ctx, inv, row.name));
            for (const row of edit.categories.rename) renameCategory(ctx, inv, idOf(row.id, 'A category'), row.name);
            if (edit.categories.order.length) orderCategories(ctx, inv, edit.categories.order.map(id => idOf(id, 'A category')));
            for (const row of edit.containers.add) refs.set(NEW + row.ref, addCarrier(ctx, inv, env, row));
            const made = new Set();
            // (the gear the Save wants more pieces of, by stack: made once it is where it goes)
            const pieces = new Map();
            for (const row of edit.table.add) {
                const id = addTableRow(ctx, inv, env, row, made);
                refs.set(NEW + row.ref, id);
                if (row.qty > 1 && isPiece(inv, stackIn(ctx, inv, id))) pieces.set(id, row.qty);
            }
            for (const row of edit.takeBack) {
                const stack = takeBackRow(ctx, inv, env, row);
                if (stack) refs.set(NEW + row.ref, stack);
            }
            for (const row of edit.table.edit) {
                const id = editTableRow(ctx, inv, idOf(row.stack, 'An item'), row);
                if (row.qty > 1 && isPiece(inv, stackIn(ctx, inv, id))) pieces.set(id, row.qty);
            }
            for (const row of edit.carriers.set) setCarry(ctx, inv, idOf(row.stack, 'A carrier'), row.carry, row.mount === true);
            for (const row of edit.categories.set) {
                const stack = stackIn(ctx, inv, idOf(row.stack, 'An item'));
                setCategory(ctx, inv, stack.def, idOf(row.group, 'A category'));
            }
            // (a container this Save removes takes nothing in it: no move may put anything into it)
            const removed = [...edit.containers.remove, ...edit.table.delete].map(id => idOf(id, 'A container'));
            for (const move of edit.moves) {
                if (move.container && removed.includes(idOf(move.container, 'A container'))) ctx.fail('REFUSED', 'A container removed in this Save cannot take anything.');
            }
            for (const row of edit.containers.rename) renameContainer(ctx, inv, idOf(row.stack, 'A container'), row.name);
            // (what was picked up or put down: joined to one like it once everything is where it goes and what goes is gone)
            const apart = [];
            for (const move of edit.moves) {
                const where = { ...move, container: move.container === undefined ? undefined : idOf(move.container, 'A container') };
                const id = idOf(move.stack, 'An item');
                const left = inv.stacks[id]?.place !== undefined;
                moveItem(ctx, inv, id, where);
                if (left || move.to === 'left') apart.push(id);
            }
            for (const [id, qty] of pieces) morePieces(ctx, inv, id, qty);
            for (const id of edit.containers.remove) removeContainer(ctx, inv, idOf(id, 'A container'));
            for (const id of edit.table.delete) deleteTableRow(ctx, inv, idOf(id, 'An item'));
            for (const id of apart) joinAlike(ctx, inv, id);
            if (alone) markLines(ctx, before, inv, edit);
            else bringDefs(ctx, before, inv);
            for (const row of edit.limits) setLimit(ctx, inv, row.owner, row.value);
            for (const row of edit.caps) setCap(ctx, inv, row.place, row.value);
            for (const row of edit.bases) setBase(ctx, inv, row.place, row.on);
            const purse = edit.purse ? setPurse(ctx, { amount: edit.purse.amount, ...(edit.purse.starting ? { starting: true } : {}) }) : null;
            const theirs = edit.purses.map(row => setTheirPurse(ctx, row.person, row.amount));
            const changed = edit.categories.add.length + edit.categories.rename.length + edit.categories.set.length
                + edit.containers.add.length + edit.containers.rename.length + edit.containers.remove.length + edit.moves.length
                + edit.table.add.length + edit.table.edit.length + edit.table.delete.length + edit.takeBack.length
                + edit.carriers.set.length + edit.limits.length + edit.caps.length + edit.bases.length;
            if (purse && !changed && !theirs.length) return purse;
            return {
                summary: [changed ? 'You reorganise the Bag.' : theirs.length ? '' : 'Nothing in the Bag changes.', purse?.summary, ...theirs].filter(Boolean).join(' '),
                data: { edit: true, changed, told: [TOLD.editKit, purse?.data.told ?? (theirs.length ? TOLD.editPurse : '')].filter(Boolean).join(' '), ...(purse ? { from: purse.data.from, to: purse.data.to } : {}) },
                narrate: true,
            };
        },
    };
}
