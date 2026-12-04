// The Rank of {{user}}'s look: the label a pack gives. Pure.

// The Rank's label the first enabled pack that declares one gives ('' when no pack does: this story has no Rank).
export function rankLabelIn(query) {
    try {
        const found = query('packs.youRank', {});
        return typeof found?.label === 'string' ? found.label : '';
    } catch { return ''; }
}
