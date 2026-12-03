/* NPC State's dossier editor in the edit window, laid out as the owner's approved mock (3 Dec, "Edit Ys, calmer"): a list of sections with a
   one-line summary each, one section open at a time (beside the list on a wide window, in its place on a phone), only the fields that hold
   something shown and the empty ones behind "+ Add" chips. The editor's own controls are moved, never copied or rebuilt, so its Save reads them by
   their ids as before. The old SillyTavern popup (.ppl-editor-popup) is left as it was. */
import { EDITOR_SECTIONS, sectionSummary } from './editor-sections-map.js';
import { injectEditorSectionStyles } from './editor-sections-style.js';

const HOST = '.ppl-editor-host';
const WIDE = 600;   // (the edit window's body is about 712 px wide on a desktop: the list sits beside the section from 600 px)
const el = (tag, cls, text) => { const node = document.createElement(tag); if (cls) node.className = cls; if (text !== undefined) node.textContent = text; return node; };
const valueOf = node => (node ? (node.type === 'checkbox' ? '' : String(node.value ?? '').trim()) : '');
const NO_FORM = '__none__';

// A label's own words go (its text and its <small> help); the short label goes first. A tick keeps its box first and gets the label after it.
function relabel(box, item) {
    if (box.tagName !== 'LABEL') return;
    for (const node of [...box.childNodes]) if (node.nodeType === 3 || node.tagName === 'SMALL') node.remove();
    if (item.kind === 'toggle') {
        box.append(el('span', 'pes-l', item.label), ...(item.hint ? [el('small', 'pes-h', item.hint)] : []));
        return;
    }
    if (item.label) box.prepend(el('span', 'pes-l', item.label));
}

function emptyField(control, content) {
    if (control.matches('[data-delta-current-form]')) return !valueOf(content.querySelector('[data-delta-appearance-forms]')) && (control.value || NO_FORM) === NO_FORM;
    return !valueOf(control);
}

// One section's pane: its fields (moved in, or kept inside a moved group), the chips for the empty ones, and ‹ back for a phone.
function fillPane(pane, section, content, root) {
    const fields = pane.querySelector('.pes-fields');
    const add = pane.querySelector('.pes-add');
    for (const item of section.items) {
        const nodes = item.all ? [...content.querySelectorAll(item.sel)] : [content.querySelector(item.sel)].filter(Boolean);
        for (const node of nodes) {
            if (node.dataset.pesPlaced) continue;
            node.dataset.pesPlaced = '1';
            if (item.kind === 'block') {
                if (item.summary) { const summary = node.querySelector('summary'); if (summary) summary.textContent = item.summary; }
                if (!node.closest('.pes')) fields.append(node);
                node.classList.add('pes-wide');
                continue;
            }
            const box = node.closest('label') ?? node;
            relabel(box, item);
            if (item.hint && 'placeholder' in node && node.tagName !== 'SELECT') node.placeholder = item.hint;
            if (item.wide) box.classList.add('pes-wide');
            // (the Looks fields stay inside NPC State's appearance group, which reads them there; the group itself is moved)
            if (!box.closest('.pes') && !box.closest('.delta-editor-appearance-forms')) fields.append(box);
            if (item.kind === 'field' && !item.sel.includes('unclassified') && emptyField(node, content)) {
                box.hidden = true;
                const chip = el('button', 'pes-chip', `+ ${item.label || node.dataset.deltaCustomField || 'field'}`);
                chip.type = 'button';
                chip.addEventListener('click', () => {
                    box.hidden = false;
                    chip.remove();
                    if (node.matches('[data-delta-appearance-forms]')) { const form = content.querySelector('[data-delta-current-form]')?.closest('label'); if (form) form.hidden = false; }
                    node.focus?.();
                    add.hidden = !add.querySelector('.pes-chip');
                });
                add.append(chip);
            }
        }
    }
    add.hidden = !add.querySelector('.pes-chip');
    root.dataset.built = '1';
}

function summarize(root, content) {
    const v = sel => valueOf(content.querySelector(sel));
    const on = sel => content.querySelector(sel)?.checked === true;
    for (const button of root.querySelectorAll('.pes-nav button')) button.querySelector('small').textContent = sectionSummary(button.dataset.key, v, on);
}

function open(root, key) {
    if (key) root.dataset.open = key; else delete root.dataset.open;
    for (const pane of root.querySelectorAll('.pes-pane')) pane.toggleAttribute('data-on', pane.dataset.key === (key || ''));
    for (const button of root.querySelectorAll('.pes-nav button')) button.classList.toggle('on', button.dataset.key === key);
}

function build(content) {
    if (content.querySelector(':scope > .pes')) return content.querySelector(':scope > .pes');
    injectEditorSectionStyles();
    const root = el('div', 'pes');
    const life = content.querySelector('.ppl-editor-lifecycle');
    const state = el('div', 'pes-state');
    state.append(el('span', 'pes-pill', life?.querySelector('span')?.textContent || 'Alive'), el('span', 'pes-why', life?.querySelector('small')?.textContent || ''));
    const nav = el('nav', 'pes-nav');
    const panes = el('div', 'pes-panes');
    for (const section of EDITOR_SECTIONS) {
        const button = el('button');
        button.type = 'button';
        button.dataset.key = section.key;
        button.append(el('b', null, section.title), el('small'));
        button.addEventListener('click', () => open(root, section.key));
        nav.append(button);
        const pane = el('section', 'pes-pane');
        pane.dataset.key = section.key;
        const back = el('button', 'pes-back', `‹ ${section.title}`);
        back.type = 'button';
        back.addEventListener('click', () => open(root, ''));
        const add = el('div', 'pes-add');
        add.append(el('span', null, 'Add:'));
        pane.append(back, el('h3', null, section.title), el('div', 'pes-fields'), add);
        panes.append(pane);
    }
    const body = el('div', 'pes-body');
    body.append(nav, panes);
    root.append(state, body);
    content.prepend(root);
    place(content, root);
    root.addEventListener('input', () => summarize(root, content));
    root.addEventListener('change', () => summarize(root, content));
    open(root, root.clientWidth >= WIDE || content.clientWidth >= WIDE ? 'who' : '');
    return root;
}

// Every section's controls into its pane (again when a part arrives late: the appearance group comes a frame after the editor); what is left of
// the old layout is hidden, and any control no section names goes to More, so nothing the Save reads is lost from view.
function place(content, root) {
    for (const section of EDITOR_SECTIONS) {
        const pane = root.querySelector(`.pes-pane[data-key="${section.key}"]`);
        if (section.key === 'looks') {
            const group = content.querySelector('.delta-editor-appearance-forms');
            if (group && !group.closest('.pes')) pane.querySelector('.pes-fields').append(group);
        }
        fillPane(pane, section, content, root);
    }
    const more = root.querySelector('.pes-pane[data-key="more"] .pes-fields');
    for (const node of [...content.children]) {
        if (node === root) continue;
        if (node.querySelector?.('input, textarea, select') && !node.matches('.ppl-editor-grid, .ppl-editor-lifecycle')) more.append(node);
        else node.hidden = true;
    }
    for (const grid of content.querySelectorAll(':scope > .ppl-editor-grid')) {
        for (const left of [...grid.children]) if (left.querySelector('input, textarea, select')) more.append(left);
    }
    summarize(root, content);
}

function onMounted(event) {
    const content = event.target?.closest?.('#people_editor_content') ?? event.target?.querySelector?.('#people_editor_content');
    if (!content?.closest(HOST)) return;
    const root = build(content);
    // (NPC State's appearance group is added on the next frame: watch for it, and place it when it comes)
    const watch = new MutationObserver(() => { if (content.querySelector(':scope > .delta-editor-appearance-forms')) place(content, root); });
    watch.observe(content, { childList: true });
    setTimeout(() => watch.disconnect(), 5000);
}

function start() {
    if (typeof document === 'undefined' || globalThis.__pplEditorSections) return;
    globalThis.__pplEditorSections = true;
    document.addEventListener('people:editor-mounted', onMounted);
}

start();
