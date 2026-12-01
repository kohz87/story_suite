// Data modules' prompt blocks: the heading above the pinned modules' lines, and the `! dm` change-line grammar. The per-module lines under the heading are
// generated from each module's own definition, so they are not blocks. The grammar line is code-read (a format block).

const block = (id, title, kind, text) => Object.freeze({ id, module: 'data-modules', title, kind, text });

export const DATA_MODULES_PROMPT_BLOCKS = Object.freeze([
    block('data-modules.heading', 'Data modules: the heading', 'wording',
        'Data modules in this story (write these lines exactly; a refused line changes nothing):'),
    block('data-modules.kind.dm', 'Data module line', 'format',
        '! dm Module — reason | kind: name | label: value (only the lines listed under Data modules; each has its own op)'),
]);
