// Reads skills a reader brings in: the .json file Export wrote, or pasted text in the line form (name — Rank n/100 — cost — description; the
// practice and the cost may be left out). → { skills: [{ name, rank, progress, cost, description }], problems: [text] }. A line that does not read is
// left out with a note; the rest is kept. Pure.

import { MAX_DESC, MAX_NAME } from './ids.js';
import { NEXT } from './progress.js';
import { RANK_NAMES, rankIndexOf } from './ranks.js';
import { costOf } from './strain.js';

const SPLIT = /\s+[—–]\s+|\s+-\s+/u;
const RANK = /^([A-Za-z]+)(?:\s+(\d+)\s*\/\s*100)?$/u;

/** One entry as the engine wants it, or the reason it is left out: → { skill } | { problem }. */
function entryOf(raw) {
    const name = String(raw?.name ?? '').trim().replace(/\s+/gu, ' ');
    if (!name || name.length > MAX_NAME) return { problem: `A skill needs a name of 1 to ${MAX_NAME} characters: "${name.slice(0, 30)}" is left out.` };
    const rank = rankIndexOf(raw.rank ?? 'Novice');
    if (rank === null) return { problem: `${name}: "${raw.rank}" is not a rank (${RANK_NAMES.join(', ')}); left out.` };
    const progress = raw.progress === undefined || raw.progress === null ? 0 : Number(raw.progress);
    if (!Number.isSafeInteger(progress) || progress < 0 || progress >= NEXT) return { problem: `${name}: practice is a whole number from 0 to ${NEXT - 1}; left out.` };
    const cost = raw.cost === undefined || raw.cost === null ? 'free' : costOf(raw.cost);
    if (cost === null) return { problem: `${name}: the strain cost is free, straining or very straining; left out.` };
    return { skill: { name, rank: RANK_NAMES[rank], progress: rank === RANK_NAMES.length - 1 ? 0 : progress, cost, description: String(raw.description ?? '').trim().slice(0, MAX_DESC) } };
}

/** One line of text as a raw entry, or null when it has no rank part. */
function rawOfLine(line) {
    const [name, rankPart = 'Novice', ...rest] = line.split(SPLIT).map(part => part.trim());
    const match = RANK.exec(rankPart);
    if (!match) return { name, rank: rankPart };
    const raw = { name, rank: match[1], progress: match[2] === undefined ? 0 : Number(match[2]) };
    if (rest.length && costOf(rest[0]) !== null) raw.cost = rest.shift();
    raw.description = rest.join(' — ');
    return raw;
}

/** Reads `text`: the file's JSON (an object with `skills`, or a list) or the line form. */
export function parseSkills(text) {
    const source = String(text ?? '').trim();
    let raws;
    if (/^[{[]/u.test(source)) {
        let data;
        try { data = JSON.parse(source); } catch { return { skills: [], problems: ['That file is not a skills file (it does not read as JSON).'] }; }
        raws = Array.isArray(data) ? data : data?.skills;
        if (!Array.isArray(raws)) return { skills: [], problems: ['That file has no skills in it.'] };
    } else {
        raws = source.split(/\r?\n/u).map(line => line.trim()).filter(Boolean).map(rawOfLine);
    }
    const skills = [];
    const problems = [];
    for (const raw of raws) {
        const { skill, problem } = entryOf(raw);
        if (problem) problems.push(problem);
        else if (skills.some(known => known.name.toLowerCase() === skill.name.toLowerCase())) problems.push(`${skill.name} is there twice; the first is kept.`);
        else skills.push(skill);
    }
    if (!skills.length && !problems.length) problems.push('There are no skills in that.');
    return { skills, problems };
}
