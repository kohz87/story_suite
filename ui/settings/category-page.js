// Frames one Settings category's page: the ‹ Settings back, the name with how many settings it holds, its boxes (two columns on desktop) and what comes after them.
import { h } from '../kit/dom.js';

const plural = n => `${n} setting${n === 1 ? '' : 's'}`;

/**
 * `category` = { id, name, count? }; `ctx` = { back?() for ‹ Settings }; `content` = the category's own nodes (its boxes and cards), `tail` = what follows them
 * (the reset button). Returns one `section` node with class `setw2`.
 */
export function renderCategoryPage(category, ctx = {}, content = [], tail = []) {
  const back = ctx.back
    ? h('button', { type: 'button', class: 'back sback', dataset: { back: 'settings' }, onClick: () => ctx.back() }, '‹ Settings')
    : null;
  const boxes = [content].flat().filter(Boolean);
  return h('section', { class: 'setw2', dataset: { category: category.id } },
    back,
    h('div', { class: 'cath' }, h('h2', category.id === 'prompts' ? `Settings › ${category.name}` : category.name), category.count ? h('small', { class: 'cnt' }, plural(category.count)) : null),
    h('div', { class: 'gcols gmason' }, boxes.length ? boxes : h('p', { class: 'fine' }, 'Nothing to set here yet.')),
    tail,
  );
}
