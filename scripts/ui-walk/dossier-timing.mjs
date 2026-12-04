#!/usr/bin/env node
// Times the dossier selectors on a synthetic owner-sized chat (N people, long texts, large portrait strings), without a browser:
// how many sdk queries each path asks, how long each query name takes, and the median time of the whole path.
// Paths: `map` (every person's view-model in one pass: what the port's `dossier` view did before, and what each open asked for several times), `one` (dossierOne, one person), `list` (dossierList, the library rows).
// Usage: node scripts/ui-walk/dossier-timing.mjs [--people 30] [--runs 7] [--portrait-kb 200] [--json]
// This measures the data side only. The click-to-first-paint measurement in the replica is a separate step (docs/dev/release-walkthrough.md).
import { dossierFor, dossierOne } from '../../ui/select/dossier-one.js';
import { dossierList } from '../../ui/select/dossier-list.js';
import { sharedDossier } from '../../ui/select/dossier-shared.js';

const argOf = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 && process.argv[at + 1] !== undefined ? Number(process.argv[at + 1]) : fallback;
};
const PEOPLE = argOf('people', 30);
const RUNS = argOf('runs', 7);
const PORTRAIT_KB = argOf('portrait-kb', 200);
const JSON_OUT = process.argv.includes('--json');

// Long prose in the texts the dossier shows (about the length a live dossier carries), and a portrait string of the size of a full image.
const PROSE = 'She keeps the lamp lit at the chapel door and writes down every name that comes in after dark, and she will not say why. '.repeat(12);
const PORTRAIT = `data:image/png;base64,${'A'.repeat(PORTRAIT_KB * 1024)}`;

function chat(n) {
  const rows = Array.from({ length: n }, (_, i) => ({
    id: `np_${i}`, name: `Person ${i} Long-Name`, aliases: [`P${i}`], role: 'Dock hand', species: 'Human', gender: i % 2 ? 'Female' : 'Male', age: String(20 + i),
    homeBase: 'Harbour', appearance: PROSE, personality: PROSE, speech: PROSE, background: PROSE,
    mannerisms: ['Folds her hands before answering', 'Checks the door'], behaviorProfile: ['Watches the stairs'],
    memories: Array.from({ length: 12 }, (__, m) => `Memory ${m}: ${PROSE.slice(0, 160)}`),
    keyRelationships: Array.from({ length: 4 }, (__, r) => `Person ${(i + r + 1) % n} — friend | friend to them`),
    mood: 'wary', location: i % 3 ? 'Harbour Road' : 'by the notice board', status: 'Waiting for the clerk', lifeState: 'alive',
    present: i % 4 === 0, followed: i % 5 === 0, lastSeenTurn: n - i, dormant: i % 7 === 6, portrait: PORTRAIT,
    meters: { trust: i % 40, affection: 3, desire: 0, tension: -2 }, relationship: { trust: 1, affection: 1, desire: 1, tension: 1 }, stages: {}, unlocked: ['s1'],
  }));
  return {
    'people.list': rows,
    'people.dossier': ({ id }) => rows.find(row => row.id === id) ?? null,
    'people.travelling': [{ id: 'np_1', name: rows[1].name }],
    'people.ties': [],
    'director.away.view': { people: [] },
    'scene.place': { name: 'Bluewatch' },
    'scene.present': rows.filter(row => row.present).map(row => row.name),
    'npc.meters': ({ name }) => ({ key: String(name).toLocaleLowerCase(), name, meters: {}, stages: {}, unlocked: [], recent: [{ at: 3, date: 'Goldwane 3', mv: { trust: 2 }, held: false }] }),
    'npc.next': () => ({ rank: 'Acquaintance', next: { name: 'Friend', needs: [] }, text: 'Next: Friend' }),
    'npc.cast': ({ departed } = {}) => (departed ? [] : rows.map(row => ({ key: row.id, name: row.name, present: row.present, mood: { word: 'hopeful' }, opened: [], locked: [] }))),
    'journal.witnesses': () => ({ on: false, lines: [] }),
  };
}

// A reader that counts each query name and adds up its time.
function meter(answers) {
  const stats = new Map();
  const read = (name, args) => {
    const started = performance.now();
    const answer = typeof answers[name] === 'function' ? answers[name](args ?? {}) : (answers[name] ?? null);
    const entry = stats.get(name) ?? { calls: 0, ms: 0 };
    entry.calls += 1;
    entry.ms += performance.now() - started;
    stats.set(name, entry);
    return answer;
  };
  return { read, stats };
}

const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function timePath(name, run, answers) {
  const times = [];
  let last = null;
  for (let i = 0; i < RUNS; i += 1) {
    const { read, stats } = meter(answers);
    const started = performance.now();
    run(read);
    times.push(performance.now() - started);
    last = stats;
  }
  const perQuery = [...last.entries()].map(([query, { calls, ms }]) => ({ query, calls, msLastRun: Number(ms.toFixed(2)) })).sort((a, b) => b.msLastRun - a.msLastRun);
  return { path: name, medianMs: Number(median(times).toFixed(2)), queries: perQuery.reduce((sum, row) => sum + row.calls, 0), perQuery };
}

// (the old whole-map pass, kept here so the before and after numbers come from the same code)
const everyone = (read) => { const shared = sharedDossier(read); return shared.parts.list.map(row => dossierFor(read, row, shared)); };
const answers = chat(PEOPLE);
const target = 'np_1';
const results = [
  timePath('map (every person, the old open)', everyone, answers),
  timePath(`one (dossierOne, ${target})`, read => dossierOne(read, target), answers),
  timePath('list (dossierList, library rows)', read => dossierList(read), answers),
];
const report = { people: PEOPLE, runs: RUNS, portraitKb: PORTRAIT_KB, results };

if (JSON_OUT) {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} else {
  process.stdout.write(`Synthetic chat: ${PEOPLE} people, portrait ${PORTRAIT_KB} KB, median of ${RUNS} runs\n`);
  for (const row of results) {
    process.stdout.write(`\n${row.path}: median ${row.medianMs} ms, ${row.queries} queries\n`);
    for (const q of row.perQuery.slice(0, 6)) process.stdout.write(`  ${q.query.padEnd(22)} calls ${String(q.calls).padStart(3)}  ${String(q.msLastRun).padStart(8)} ms (last run)\n`);
  }
}
