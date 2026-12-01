// The Prompts and card category's body: the editable prompt blocks and the play card's fields (the section from prompt-blocks/), drawn each time the page is.
import { createPromptBlocksSection } from './prompt-blocks/section.js';

/** `ctx` = the overlay's { onAction, view(name), repaint() }. Returns `() => nodes` (none while the host has no prompts to show). */
export function createPromptsCard(ctx) {
  const section = createPromptBlocksSection(ctx);
  return () => [section()].filter(Boolean);
}
