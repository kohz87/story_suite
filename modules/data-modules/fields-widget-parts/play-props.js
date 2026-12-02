// The props a story-block.fields node gives for play (the You tab, the Story page and the card): `when` (a true/false field: while it is
// false the node draws its `empty` line, or nothing), `empty`, `text` (a chip's words, "{letter}-rank adventurer", with `as: "chip"`),
// `known` (the words after a map's title when only the keys away from 0 are listed) and `noun` (what a map's keys are, "regions").
import { dmOwn } from '../schema.js';

const words = (value, max) => typeof value === 'string' && value.trim() !== '' && [...value].length <= max;

/** What the play props of a fields node say that cannot hold for this module: [{ at, message }]. */
export function playProblems(definition, props) {
    const out = [], bad = (at, message) => out.push({ at, message });
    if (props.when !== undefined && (typeof props.when !== 'string' || !dmOwn(definition.state, props.when) || definition.state[props.when].type !== 'bool')) bad('.when', 'when names a true/false field of this module.');
    if (props.empty !== undefined && !words(props.empty, 120)) bad('.empty', 'empty must be text of at most 120 characters.');
    if (props.known !== undefined && !words(props.known, 60)) bad('.known', 'known must be text of at most 60 characters.');
    if (props.noun !== undefined && !words(props.noun, 24)) bad('.noun', 'noun must be text of at most 24 characters.');
    if (props.as === 'chip') {
        if (!words(props.text, 60)) bad('.text', 'A chip needs text of at most 60 characters.');
        else for (const [, name] of props.text.matchAll(/\{([^{}]+)\}/gu)) if (!dmOwn(definition.state, name)) bad('.text', `text names {${name}}, which is not a field of this module.`);
    } else if (props.text !== undefined) bad('.text', 'text goes with as "chip".');
    return out;
}
