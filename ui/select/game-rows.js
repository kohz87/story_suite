// Turns the Director settings rows (ui/select/director-rows.js, as selectDirector draws them) into the game screen's rows, in the mock's order and words.
import { selectDirector } from './settings-director.js';

const rowsByKey = answers => new Map(selectDirector(answers).rows.map(row => [row.key, row]));

/**
 * `spec` = [[row key, { label?, hint?, unit?, type?, words? }]]: each row the Director section has, relabelled; a row whose feature is off is not there.
 * A choice row keeps the label as its value (the write takes the label), `words` giving the mock's word for each label.
 */
export function gameRows(answers, spec) {
  const found = rowsByKey(answers);
  return spec.flatMap(([key, look = {}]) => {
    const row = found.get(key);
    if (!row) return [];
    const { words, ...own } = look;
    const choices = row.type === 'seg' ? (row.options ?? []).map(option => [option, words?.[option] ?? option]) : undefined;
    return [{ key: row.key, type: row.type, value: row.value, default: row.default, label: row.label, hint: row.hint, unit: row.unit, ...(choices ? { choices } : {}), ...own }];
  });
}
