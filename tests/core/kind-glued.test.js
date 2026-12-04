// Static rule mark kindGlued: a change line whose kind word is glued to the next word ("! beaconDawn Gate — …") is read as "! beacon Dawn Gate — …"
// on a reply made with the mark, live and on Re-read, and the Choices card reads "? choiceLash …" the same way; an older reply keeps the line unused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../testkit/index.js';
import { parseChanges } from '../../core/capture.js';
import { ungluedLine } from '../../core/capture/lines-parts/glued-kind.js';
import { displayLines } from '../../modules/scene/extras.js';
import { allRuleNames } from '../../core/turn/rule-marks.js';

const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const line = raw => parseChanges(raw).lines[0];
const known = word => ['beacon', 'choice', 'item'].includes(word);

test('only a lower-case kind glued to an upper-case word is read apart; anything else stays as written', () => {
    assert.deepEqual(['op', 'kind', 'name', 'text', 'raw'].map(key => ungluedLine(line('! beaconDawn Gate — lit at first light'), known)[key]), ['!', 'beacon', 'Dawn Gate', 'lit at first light', '! beacon Dawn Gate — lit at first light']);
    assert.equal(ungluedLine(line('? choiceLash the rope to the post'), known).name, 'Lash the rope to the post');
    assert.equal(ungluedLine(line('- **itemHemp Rope** | qty: 1'), known).name, 'Hemp Rope', 'markdown is decoration');
    for (const raw of ['! beacondawn Gate — lit', '! Grey Ledger — copied the slates', '! due Baker\'s boy — ran off', '! lanternDawn — lit', '! beacon — lit']) {
        assert.equal(ungluedLine(line(raw), known), null, raw);
    }
});

test('the Choices card reads a glued choice only for a reply with the mark', () => {
    const mes = reply('The rope.', ['? choiceLash the rope to the post', '? choice Wait']);
    const entryOf = word => (word === 'choice' ? { kind: 'choice', display: { perReply: 4 } } : null);
    assert.deepEqual(displayLines(mes, { entryOf, glued: true }).choice.map(item => item.text), ['Lash the rope to the post', 'Wait']);
    assert.deepEqual(displayLines(mes, { entryOf }).choice.map(item => item.text), ['Wait']);
});

async function world(t) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost();
    t.after(() => host.close());
    await host.sdk.registerModule({
        id: 'beacons', name: 'Beacons', version: '2.0.0-alpha.1',
        domains: { beacons: { initial: () => ({ lit: {} }), validate: () => [] } },
        capture: { kinds: { beacon: { grammar: '! beacon Name — what happened' } }, apply(ctx, parsed) {
            ctx.draft('beacons').lit[parsed.name] = parsed.text;
            return { summary: `Beacon: ${parsed.name}`, narrate: false };
        } },
    });
    await host.send('Begin.', 'Opening.');
    return host;
}
const unknown = host => host.turn.problems().filter(problem => problem.code === 'UNKNOWN_KIND').map(problem => problem.line);

test('a marked reply reads the glued line live, and a Re-read, a reload and a swipe back give the same state', async t => {
    const host = await world(t);
    await host.send('Dawn.', reply('The gate fire is lit.', ['! beaconDawn Gate — lit at first light', '! beacondawn Hill — lit', '! Grey Ledger — copied the slates']));
    const at = host.ctx.chat.length - 1;
    assert.ok(host.ctx.chat[at].extra.storySuite.rules.includes('kindGlued'));
    assert.deepEqual(allRuleNames().includes('kindGlued'), true);
    assert.deepEqual(host.head().domains.beacons.lit, { 'Dawn Gate': 'lit at first light' });
    assert.deepEqual(unknown(host), ['! beacondawn Hill — lit', '! Grey Ledger — copied the slates'], 'no kind guessed for an unclear line');
    const live = JSON.stringify(host.head());
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(JSON.stringify(host.head()), live);
    await host.st.loadChat(JSON.parse(JSON.stringify(host.ctx.chat)));
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(JSON.stringify(host.head()), live);
    await host.swipe(reply('Nothing is lit.', []));
    assert.deepEqual(host.head().domains.beacons.lit, {});
    await host.st.swipeTo(at, 0);
    assert.equal(JSON.stringify(host.head()), live);
});

test('an older reply without the mark keeps the glued line unused, live and on Re-read', async t => {
    const host = await world(t), setter = host.store.setRuleMarks;
    host.store.setRuleMarks = () => { throw new Error('old reply'); };
    await host.send('Dawn.', reply('The gate fire is lit.', ['! beaconDawn Gate — lit at first light']));
    host.store.setRuleMarks = setter;
    const at = host.ctx.chat.length - 1;
    assert.deepEqual(host.head().domains.beacons.lit, {});
    assert.deepEqual(unknown(host), ['! beaconDawn Gate — lit at first light']);
    const live = JSON.stringify(host.head());
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(JSON.stringify(host.head()), live);
    assert.deepEqual(host.head().domains.beacons.lit, {});
});
