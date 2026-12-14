// Story Director's cast prompt blocks: the head of the "[People here]" line (the world's own people at the scene's place). The tag is code-read, so it is a
// format block; the sentence after it is wording. The people, their look and speech are written by the cast's own line (note-parts/here.js), not here.

const block = (id, title, kind, text) => Object.freeze({ id, module: 'story-director', title, kind, text });

export const CAST_PROMPT_BLOCKS = Object.freeze([
    block('story-director.cast.here-tag', 'People here: the tag (read by code)', 'format', '[People here]'),
    block('story-director.cast.here-head', 'People here: the instruction', 'wording',
        "The world's own people at this place or nearby, not necessarily in the scene. When the story needs someone of their role, use that person by this name rather than making up someone new; the narration uses a name only after someone in the story says it, and when someone in the story names one of them, they say this name, never a new one:"),
]);
