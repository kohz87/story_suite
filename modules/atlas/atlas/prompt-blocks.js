// Story Director's atlas prompt blocks: the route line (places, legs, landmarks) and the trip line, as read-only format blocks.
// The atlas has no wording of its own in the static prompt (its part is the kinds' grammar only).

const block = (id, title, kind, text) => Object.freeze({ id, module: 'story-director', title, kind, text });

export const ATLAS_PROMPT_BLOCKS = Object.freeze([
    block('story-director.kind.route', 'Route and landmark lines', 'format',
        '+ route Place — Other Place | hours: 2 (or days: 1.5) | kind: road|river|trail|sea | way: north (where Other Place lies from Place; only when the story says the way) (- route Place — Other Place when it is gone); + landmark Name | region: where | kind: town|ruin|cave|… | at: 12 km east of Place (only when the story says how far and which way) | plane: underground (only off the surface)'),
    block('story-director.kind.trip', 'Trip line', 'format',
        '~ trip Place | by: riding|foot|wagon|boat|ship | via: Stop, Stop (the party sets out by the known routes; ~ trip stop; ~ trip delay: 1 day | because: lame horse)'),
]);
