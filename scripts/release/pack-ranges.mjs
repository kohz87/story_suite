// The bundled example packs' `requires.suite` ranges: a release bump writes `^<major>.<minor>` of the new version into each, and the release gate
// fails while one does not admit the suite version. A pack's own `version` is its content's and is never touched.
import fs from 'node:fs';
import path from 'node:path';
import { satisfies } from '../../packs/version.js';

const PACKS = 'examples/packs';
const SUITE = /("suite"\s*:\s*")([^"]*)(")/g;

/** The bundled packs' pack.json files present in `root` (paths from `root`, sorted). */
export function bundledPacks(root) {
  const dir = path.join(root, PACKS);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => `${PACKS}/${entry.name}/pack.json`)
    .filter(file => fs.existsSync(path.join(root, file))).sort();
}

/** One sentence per bundled pack whose `requires.suite` is missing or does not admit `version`. */
export function packRangeProblems(root, version) {
  return bundledPacks(root).flatMap(file => {
    const range = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')).requires?.suite;
    if (typeof range !== 'string') return [`${file} has no requires.suite`];
    return satisfies(version, range) ? [] : [`${file} requires.suite is ${range}, which does not admit the suite version ${version}`];
  });
}

/**
 * The rewrites that set every bundled pack's `requires.suite` to `^<major>.<minor>` of `version`: [{ file (absolute), text }]. Only that value's
 * text changes (the file's own indent and order stay); throws, with nothing written, when a pack has no single requires.suite to rewrite.
 */
export function planPackRanges(root, version) {
  const [major, minor] = version.split('.');
  const range = `^${major}.${minor}`;
  return bundledPacks(root).map(file => {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    const data = JSON.parse(text);
    const matches = text.match(SUITE) ?? [];
    if (typeof data.requires?.suite !== 'string' || matches.length !== 1) throw new Error(`release: ${file} has no single requires.suite to update`);
    const next = text.replace(SUITE, (_all, head, _old, tail) => `${head}${range}${tail}`);
    if (JSON.parse(next).requires?.suite !== range) throw new Error(`release: ${file} has no single requires.suite to update`);
    return { file: path.join(root, file), text: next };
  });
}
