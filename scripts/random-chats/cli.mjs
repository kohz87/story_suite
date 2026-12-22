// The long run of the random chats, by hand (docs/dev/random-chats.md): plays seeds on the real test host, prints each failure's rule with the
// shortest chat found that still breaks it, and ends with 1 when there was one.
//   node scripts/random-chats/cli.mjs --seeds 1-200 --steps 45 [--jobs 4] [--story] [--no-shrink]
// `--story`: chats of the story's own steps alone, also told again from their texts. `--jobs`: so many processes, the seeds shared out.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { written } from '../../tests/suite/qa/helpers/random/lines.js';
import { runChat } from '../../tests/suite/qa/helpers/random/run.js';
import { shrink } from '../../tests/suite/qa/helpers/random/shrink.js';
import { drawSteps } from '../../tests/suite/qa/helpers/random/steps.js';
import { seedList } from '../../tests/suite/qa/helpers/seed-list.js';

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const seeds = seedList(option('seeds', '1-20')), steps = Number(option('steps', 45)), jobs = Math.min(8, Number(option('jobs', 1))), story = args.includes('--story');

function show(chat) {
    return chat.map(({ lines, ...step }, n) => [`  ${n} ${JSON.stringify(step)}`, ...(lines ?? []).map(line => `      ${written(line)}`)].join('\n')).join('\n');
}

async function play() {
    const sum = { chats: 0, steps: 0, lines: 0, refusedLines: 0, commands: 0, refusedCommands: 0, failures: 0 };
    for (const seed of seeds) {
        const drawn = drawSteps(seed, steps, { story });
        const { failure, stats } = await runChat(drawn, { seed, story });
        sum.chats += 1;
        for (const name of Object.keys(stats)) if (name in sum) sum[name] += stats[name];
        if (!failure) continue;
        sum.failures += 1;
        console.log(`seed ${seed} (--steps ${steps}${story ? ' --story' : ''}), step ${failure.step}: ${failure.rule}: ${failure.message}`);
        if (args.includes('--no-shrink')) continue;
        const check = async chat => (await runChat(chat, { seed, story, reloadEvery: 1 })).failure?.rule ?? null;
        const short = await shrink(drawn.slice(0, failure.step + 1), failure.rule, check);
        const again = (await runChat(short, { seed, story, reloadEvery: 1 })).failure;
        console.log(`${show(short)}\n  → ${again?.message ?? 'does not fail played alone'}\n  ${JSON.stringify(short)}\n`);
    }
    console.log(JSON.stringify(sum));
    return sum.failures;
}

// (each job a process of its own, with its share of the seeds; low priority, so a machine in use stays usable)
function share() {
    const flags = [...(story ? ['--story'] : []), ...(args.includes('--no-shrink') ? ['--no-shrink'] : [])];
    return Promise.all(Array.from({ length: jobs }, (_, job) => new Promise(done => {
        const own = seeds.filter((_seed, at) => at % jobs === job);
        if (!own.length) { done(0); return; }
        const child = spawn('nice', [process.execPath, fileURLToPath(import.meta.url), '--seeds', own.join(','), '--steps', String(steps), ...flags], { stdio: 'inherit' });
        child.on('exit', code => done(code ?? 1));
    }))).then(codes => codes.reduce((sum, code) => sum + code, 0));
}

const failures = await (jobs > 1 ? share() : play());
process.exit(failures ? 1 : 0);
