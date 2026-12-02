// Builds the Scene sheet (date, time, place, weather, who is here) as one hand correction, and opens it in the shared edit window.
import { h } from '../kit/dom.js';
import { openEditWindow } from '../kit/edit-window.js';
import { editField, editInput } from '../kit/edit-field.js';
import { can } from '../runtime/can.js';

const FIELDS = ['date', 'time', 'place', 'weather'];

/** The date line as the sheet shows it: "Goldwane 13, Fourthday". */
export function dateLine(scene = {}) {
  return [scene.date, scene.weekday].filter(Boolean).join(', ');
}

/** Returns only what changed: text fields as written, and `who: { add, remove }` for the people list. */
export function scenePatch(scene = {}, values = {}, here = []) {
  const patch = {};
  const was = { date: dateLine(scene), time: scene.time ?? '', place: scene.place ?? '', weather: scene.weather ?? '' };
  for (const key of FIELDS) {
    const next = (values[key] ?? '').trim();
    if (key in values && next !== was[key]) patch[key] = next;
  }
  if (Array.isArray(values.who)) {
    const add = values.who.filter(n => !here.includes(n));
    const remove = here.filter(n => !values.who.includes(n));
    if (add.length || remove.length) patch.who = { add, remove };
  }
  return patch;
}

/** Builds the form's fields; `here` is the list of names. → the fields' root with `patch()` (the changed fields, for the edit window's Save). */
export function sceneSheet(scene = {}, here = []) {
  const inputs = {
    date: editInput({ value: dateLine(scene) }),
    time: editInput({ value: scene.time ?? '' }),
    place: editInput({ value: scene.place ?? '' }),
    weather: editInput({ value: scene.weather ?? '' }),
  };
  let who = [...here];
  const list = h('span', { class: 'who' });
  const adder = h('input', { type: 'text', class: 'who-in', placeholder: 'Name', hidden: true, 'aria-label': 'Add a person' });
  const addBtn = h('button', { type: 'button', class: 'add' }, '+ Add');

  function draw() {
    list.replaceChildren(
      ...who.map(name => h('span', { dataset: { who: name } }, name,
        h('button', { type: 'button', 'aria-label': `Remove ${name}`, onClick: () => { who = who.filter(n => n !== name); draw(); } }, '×'))),
      adder,
      addBtn,
    );
  }
  function commitAdd() {
    const name = (adder.value ?? '').trim();
    adder.value = '';
    adder.setAttribute('hidden', '');
    if (name && !who.includes(name)) who.push(name);
    draw();
  }
  addBtn.addEventListener('click', () => {
    if (adder.hasAttribute('hidden')) { adder.removeAttribute('hidden'); adder.focus?.(); } else commitAdd();
  });
  adder.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault?.(); commitAdd(); } });
  draw();

  const collect = () => ({ ...Object.fromEntries(FIELDS.map(k => [k, inputs[k].value])), who });
  const root = h(
    'div',
    { class: 'scsheet' },
    h('div', { class: 'row2' }, editField('Date', inputs.date), editField('Time', inputs.time)),
    editField('Place', inputs.place),
    editField('Weather', inputs.weather),
    editField('Who is here', list),
    h('p', { class: 'ew-hint' }, 'A correction by hand applies from this reply on and shows in This reply as yours.'),
  );
  root.patch = () => scenePatch(scene, collect(), here);
  return root;
}

/** Opens the Scene editor in the edit window; Save sends `scene.correct` with the changed fields (nothing when unchanged) through ctx.command or ctx.port. */
export function openSceneSheet(ctx = {}, scene = {}, here = []) {
  const send = ctx.command ?? (ctx.port ? ctx.port.command.bind(ctx.port) : () => {});
  const form = sceneSheet(scene, here);
  return openEditWindow(ctx, {
    id: 'scene-sheet',
    title: 'Scene',
    content: form,
    save: can(ctx, 'scene.correct') ? 'Save' : null,
    onSave: async () => {
      const patch = form.patch();
      if (Object.keys(patch).length) await send('scene.correct', patch);
      ctx.refresh?.();
      return true;
    },
  });
}
