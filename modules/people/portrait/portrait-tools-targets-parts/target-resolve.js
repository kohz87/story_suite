/* NPC State portrait target resolution: which forms an NPC has and which portrait a form shows. */
import { api } from '../../tools/tools-core.js';
import { portraitSrc } from '../portrait-file.js';

export function npcForms(npc) {
    return (Array.isArray(npc?.appearanceForms) ? npc.appearanceForms : []).map(form => String(form?.name || '').trim()).filter(Boolean);
}

export function targetPortrait(npc, form = '') {
    if (!form) return portraitSrc(npc?.portrait);
    return portraitSrc(api()?.formPortraits?.(npc.id)?.[form]);
}

/** A form as a label says it: "Wolf form"; a form already named so ("Moon form") keeps its name. */
export const formLabel = name => (/\bform$/i.test(name) ? name : `${name} form`);
