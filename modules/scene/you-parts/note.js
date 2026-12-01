// The one-line ask while {{user}}'s Outfit or Condition is still empty. Pure.

/**
 * The one-line ask while Outfit or Condition is still empty (and the feature is on): write the empty parts on this reply, from what the
 * narrator already knows. The Rank is asked only when a pack gives a rank word (`rankLabel`) and it is empty. What is worn
 * is the gear's, so the ask is for the Outfit (clothes that are not gear). '' once both are set, so
 * the tail is then the same as without the note. It only asks for empty parts: nothing the reader set is ever overwritten.
 */
export function youNote(you, rankLabel = '') {
    const empty = part => !(typeof you?.[part] === 'string' && you[part]);
    // (an outfit the story wrote and a wearing the reader set both count)
    const wanted = [empty('outfit') && empty('wearing') ? 'outfit' : null, empty('condition') ? 'condition' : null].filter(Boolean);
    if (!wanted.length) return '';
    if (rankLabel && empty('rank')) wanted.unshift('rank');
    return `Your look is not set yet: on this reply write ~ you ${wanted.map(part => `${part}: …`).join(' | ')} for {{user}}, from the persona and what they carry.`;
}
