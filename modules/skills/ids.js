// The id pattern of a reader's skill, and the size limits of a skill's words and of the reader's list of skills. Pure.

/** A reader's skill id: `sk_` and eight base-36 characters. */
export const SKILL_ID = /^sk_[0-9a-z]{8}$/;

/** The most skills the reader can keep. */
export const MAX_SKILLS = 40;

/** The longest skill name, in characters. */
export const MAX_NAME = 40;

/** The longest short description of a skill, in characters. */
export const MAX_DESC = 120;
