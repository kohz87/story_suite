// The card chips the pinned chat modules give: a screen that mounts on the card only, drawn as one `story-block.fields` node with
// `as: "chip"` ("{letter}-rank adventurer"), shows its words under the reader's name; none while its `when` field is false.
import { activeDefinition, instanceOf } from '../../adapters.js';
import { FIELDS_WIDGET } from '../../fields-widget.js';

const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);

// The chip nodes of one layout, depth first.
function chipNodes(node, out = []) {
    if (!isRec(node)) return out;
    if (node.type === FIELDS_WIDGET && node.props?.as === 'chip') out.push(node.props);
    for (const child of Array.isArray(node.children) ? node.children : []) chipNodes(child, out);
    return out;
}

// A field's value as words: a choice's shown name when the field names it, else the value itself.
function shown(spec, value) {
    const names = isRec(spec?.names) ? spec.names : null;
    return names && Object.hasOwn(names, String(value)) ? String(names[String(value)]) : String(value ?? '');
}

/** `dataModules.chips` → [{ module, text }] for the pinned chat modules' card chips, in pin order (none without one). */
export function cardChips(state) {
    const out = [];
    for (const id of Object.keys(state?.domains?.dataModules?.active ?? {})) {
        const definition = activeDefinition(state, id);
        if (definition?.scope !== 'chat') continue;
        const fields = instanceOf(state, id, 'chat')?.fields ?? {};
        for (const screen of definition.screens ?? []) {
            if (!Array.isArray(screen?.mounts) || !screen.mounts.includes('card')) continue;
            for (const props of chipNodes(screen.layout?.root)) {
                if (props.module !== id || typeof props.text !== 'string') continue;
                if (props.when !== undefined && fields[props.when] !== true) continue;
                const text = props.text.replace(/\{([^{}]+)\}/gu, (_, name) => shown(definition.state?.[name], fields[name])).trim();
                if (text) out.push({ module: id, text });
            }
        }
    }
    return out;
}
