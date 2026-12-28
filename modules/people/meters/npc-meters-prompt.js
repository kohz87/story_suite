// The NPC meter prompt line, tail and redaction. A pure part of npc-meters.js (same owner, moved without change);
// npc-meters.js re-exports every public name it exported before. Never imports npc-meters.js.
import { FEATURE_GATE, FEATURE_PRESETS, FEATURE_MOOD_PULL, FEATURE_NOTES, RECENT_MESSAGES, SECRET_TEXT_MAX, TAIL_SECRETS_PER_NPC, isInt, clean, bandWord, readLeaf } from './npc-meters-config.js';
import { meterValue } from './npc-meters-slice.js';
import { ownersOf } from './npc-meters-parts/owners.js';
import { shownEntries, unsaidWhich } from './npc-meters-prompt-parts/shown-names.js';
import { gateCue } from './npc-meters-gate.js';
import { readEvent } from './npc-meters-pacing.js';
import { moodWord, normalizeMood, storedMoodWord } from './npc-mood.js';
import { feelingLine, feelingPart, feelingWord } from './npc-meters-prompt-parts/feeling-words.js';
import { linesMeterText } from './npc-meters-prompt-parts/lines-text.js';
import { notesTail } from '../notes/npc-notes-kinds.js';
import { gateOpen, nextSecret } from './npc-meters-secrets-parts/revealable.js';
import { directedBy, KEEP_BACK, listedSecret, openRows } from './npc-meters-prompt-parts/directed-secrets.js';
import { presentIn } from './npc-meters-secrets-parts/open-list.js';
import { isTerminalNpcDeath } from '../core/terminal-lifecycle.js';
import { trackerOn } from '../../../core/tracker/switch.js';

// Companions shown with their meters though nothing moved lately (each about 20 tokens), at most.
const COMPANIONS_SHOWN = 4;

export function createNpcPrompt({
    call, hooks, storedSettings, tierCaps, tierAllowance, featureOn, defsFrom, setupFor, rungsFor, rulesFor,
}, { sliceOf, presentKeys }) {
    // ---- the prompt (SPEC §5) ----

    /**
     * One line: how to write an npc line and which meters there are, plus each meter's rule while the
     * presets feature is on. Changes only with the settings (and the presets in use).
     */
    function staticText() {
        const settings = storedSettings();
        // Behind the anti-lever feature only: the optional approach label (as the paragraph's `via` sentence).
        const ruled = featureOn(FEATURE_PRESETS) ? settings.custom.filter(def => def.describe) : [];
        const rules = ruled.map(def => `${def.id} ${def.describe}`);
        // F20: a meter the Meter rules already name is also in the list of meters to name; one with no rule stays unnamed (G2: it adds no text).
        return linesMeterText({ via: featureOn(FEATURE_GATE), rules, meters: ruled.map(def => def.id) });
    }

    // How far a locked note is from opening (smaller is nearer): its meter's gap, else a story event's fixed middle.
    const EVENT_DISTANCE = 100;
    function openingDistance(rule, record, byId) {
        const def = typeof rule.meter === 'string' ? byId.get(rule.meter) : null;
        if (def && isInt(rule.at)) {
            const value = meterValue(record, def);
            return Math.max(0, rule.at < 0 ? value - rule.at : rule.at - value);
        }
        return EVENT_DISTANCE;
    }

    // The tail's words for a note: an opened one is the player's to know; a locked one shapes how the NPC acts.
    const KNOWN = 'known to the player now; may come out';
    const HIDDEN = 'hidden: never state or reveal; let it shape how they act';
    // (lean) The wording is said once, on the nearest locked note, and each note then reads "Name (hidden): text".
    const HIDDEN_ONCE = 'Lines marked (hidden) are secrets: never state or reveal them; let them shape how that person acts.';
    // A pack secret whose gate is open (world-events switch): the story may now bring it out. A closed one sends nothing at all.
    const READY_ONCE = 'Lines marked (may come out) are secrets the story has now earned: you may let one come out in this reply, once, only if it fits the scene; never force it.';
    // At most one such line a person (the first open one in the pack's own order; the next shows once it has come out) and two in all
    // (people in key order), so open gates never crowd out the other people's notes and the narrator is not offered a pile of reveals.
    const READY_PER_NPC = 1;
    const READY_IN_ALL = 2;
    // A pack secret not yet told: each present person's next one whose gate is closed (nextSecret), so the narrator never invents another past.
    // One a person and three in all (the closest by trust + affection; the closest one's line is required). Its line, like a (may come out) line, carries the id its `~ reveal` line needs.
    const NOT_TOLD_ONCE = 'Lines marked (not yet told) are a person\'s real past: never contradict them or invent another. Keep it back unless the story truly earns it (a confession, deep trust shown in the scene); then it may come out, once, with its ~ reveal line.';
    const NOT_TOLD_IN_ALL = 3;
    // The form of that line, said once in the tail, before the first line of either kind.
    const REVEAL_FORM = 'A secret that comes out is written: ~ reveal Name | opened: <id> | quote: "short exact quote from this reply".';
    // One short cue, with the notes feature on (whoever is in the scene): the block is written, just before <Blocks>, even when <Blocks> is empty.
    // Sent as a kept line ({ text, keep: true }): the host's tail budget (the run used 550 tokens) drops this module's optional lines first,
    // and its section is last, so as an optional line the cue never reached a prompt. The host counts kept lines in tail order against one
    // shared cap (120 tokens): Story Director's pulse and Initiative lines (counted first) and its pinned hook cues ([Earlier days], [Names]) and
    // Story Block's own cues are never displaced, this section comes after them. The cue comes first, what the cap leaves goes to Pull and Mood; a kept
    // line that no longer fits is an ordinary line (the first of this section's lines dropped). Needs Story Block 2.31.1+ (older hosts drop object lines).
    const CHANGES_CUE = 'Whenever anything changed, write it in the <Changes> block at the very end of the reply; a lie, secret, taste, tie or turning point gets its own line.';
    const HIDDEN_LINE = new RegExp(`^(.+?)(?:, ${HIDDEN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}| \\(hidden\\)| \\(may come out(?:, .+?)?\\)| \\(not yet told, .+?\\)): .*$`, 'gm');

    // Mood and pull for present people (feature mood-pull): "Mood: Mira alarmed, cornered; Tomas wary." and
    // "Pull: Mira wants closure (the stolen letter, 3 days)". At most PULL_PEOPLE people each; sent as kept lines (see tail()). A mood of all zeros says nothing.
    const PULL_PEOPLE = 3;
    // What Pull and Mood may take of the shared kept cap (120) after the pulse (about 24), Initiative (about 19) and the cue (about 30 since the 18 Nov wording; 49 before): about 28 tokens.
    const FELT_KEPT_TOKENS = 28;
    const PULL_WORDS = { belonging: 'belonging', closure: 'closure', awe: 'awe' };
    function moodPullLines(npcs, here) {
        const moods = [];
        const pulls = [];
        for (const key of Object.keys(npcs).sort()) {
            if (!here.has(key)) continue;
            const record = npcs[key];
            const mood = normalizeMood(readLeaf(record.mood));
            if (mood && (mood.v || mood.a || mood.d) && moods.length < PULL_PEOPLE) {
                const control = mood.d <= -2 ? ', cornered' : mood.d >= 2 ? ', in control' : '';
                // The person's current word as the scan stored it (the numbers are often +-1 and sit in one table band); the table word only when none is stored.
                // The numbers add only the strong hint (control at the band edge).
                moods.push(`${record.name} ${storedMoodWord(mood) || moodWord(mood).toLowerCase()}${control}`);
            }
            const pull = readLeaf(record.pull);
            if (pull && PULL_WORDS[pull.kind] && pulls.length < PULL_PEOPLE) {
                const days = isInt(record.day) && isInt(pull.since) ? Math.max(0, record.day - pull.since) : 0;
                pulls.push(`${record.name}: ${PULL_WORDS[pull.kind]} (${clean(pull.cause, 60)}${days > 0 ? `, ${days} ${days === 1 ? 'day' : 'days'}` : ''})`);
            }
        }
        // Kept: the first person's Pull, then Mood, while they fit FELT_KEPT_TOKENS together; every other person, and any line over it, is optional.
        const keptLines = [];
        const rest = [];
        let used = 0;
        for (const [label, list] of [['Pull', pulls], ['Mood', moods]]) {
            if (!list.length) continue;
            const first = `${label}: ${list[0]}.`;
            const size = Math.ceil(first.length / 4);
            if (used + size <= FELT_KEPT_TOKENS) { keptLines.push(first); used += size; } else rest.push(first);
            if (list.length > 1) rest.push(`${label}: ${list.slice(1).join('; ')}.`);
        }
        return { kept: keptLines, rest };
    }

    /**
     * Present NPCs' meters when they moved lately or travel with the reader (band words where a meter has them), and their notes: an
     * opened one as known to the player (a line), a locked one as hidden (optional lines, nearest to opening
     * first, so the host's budget drops the farthest first).
     * A pack's gated secrets: the next closed one as not yet told, an open one as may come out; while the Director asks for secrets (and its notebook's lines), see directed-secrets.js.
     */
    function tail(view) {
        const state = view?.state;
        const { npcs } = sliceOf(state);
        const settings = storedSettings();
        const defs = defsFrom(settings);
        const byId = new Map(defs.map(def => [def.id, def]));
        const length = Number.isInteger(view?.chat?.length) ? view.chat.length : 0;
        const owners = ownersOf(state?.domains?.people?.npcs);
        const here = presentKeys(npcs, owners);
        const shown = shownEntries(npcs, owners, state?.domains?.people);   // (namesakes read as Name "Nickname")
        const moved = [];
        const along = [];   // companions whose meters did not move lately (at most COMPANIONS_SHOWN)
        const notes = [];
        const hidden = [];
        const ready = [];
        const cues = [];
        const notTold = [];
        const directed = directedBy(view);
        // (switch on, the notebook answers) Its lines replace the pack's own not-yet-told ones, and its told made-up secrets are known to the player.
        const book = directed?.book ?? null;
        const keyOf = new Map();   // person id → their key here (book only)
        // Closeness (trust + affection) orders the not-yet-told lines: the person most likely to confide comes first and gets the required line.
        const closeness = record => ['trust', 'affection'].reduce((sum, id) => sum + (byId.has(id) ? Number(meterValue(record, byId.get(id))) || 0 : 0), 0);
        // A told made-up secret, after the person's opened pack notes and within the same cap a person.
        const madeKnown = (record, person, count) => {
            for (const item of book?.known ?? []) {
                const text = item.person === person ? clean(item.text, SECRET_TEXT_MAX) : '';
                const line = `${record.name}, ${KNOWN}: ${text}`;
                if (text && count < TAIL_SECRETS_PER_NPC && !notes.includes(line)) { notes.push(line); count += 1; }
            }
        };
        let order = 0;
        for (const key of Object.keys(npcs).sort()) {
            if (!here.has(key)) continue;
            const record = shown[key];
            const asked = owners.asking(npcs, key);
            // Where the window's reply was (its index, kept beside a record ID).
            const where = isInt(record.turn?.at) ? record.turn.at : record.turn?.reply;
            const recent = isInt(where) && where >= length - RECENT_MESSAGES;
            // Someone travelling with the reader (their dossier's withYou mark) keeps their meters in view, so a long road together is not out of mind.
            const travelling = owners.ownerOf(npcs, key)?.withYou === true;
            // The gate's cue: only while this reply's own story line fired it (the last event is the reply's), one short line, optional.
            const event = recent && featureOn(FEATURE_GATE) ? readEvent(record.lastEvent) : null;
            const fired = event && event.at === record.turn?.reply ? event.events.findLast(item => item.gate) : null;
            if (fired) cues.push(gateCue({ mode: fired.gate.mode, via: fired.via, name: record.name }));
            if (recent || (travelling && along.length < COMPANIONS_SHOWN)) {
                const parts = defs.map(def => {
                    const stage = record.stages?.[def.id];
                    const value = meterValue(record, def);
                    const word = feelingWord(def.id, value) ?? `${def.id} ${bandWord(def.bands, value) || value}`;
                    return stage ? `${word || `${def.id} neutral`} (${stage})` : word;
                });
                const rank = record.rank !== undefined ? rungsFor(settings, setupFor(asked.name, asked.labels)).find(step => step.key === record.rank)?.name : null;
                (recent ? moved : along).push(feelingPart(`${record.name}${rank ? ` (${rank})` : ''}`, parts));
            }
            const person = book ? owners.ownerOf(npcs, key)?.id : null;
            if (person) keyOf.set(person, key);
            const rules = rulesFor(asked.name, asked.labels).filter(rule => rule && typeof rule.id === 'string');
            if (!rules.length) { if (person) madeKnown(record, person, 0); continue; }
            const opened = new Set(Array.isArray(record.unlocked) ? record.unlocked : []);
            const given = call(hooks.secretTexts, [], asked.name, rules.map(rule => rule.id));
            const textOf = new Map((Array.isArray(given) ? given : []).map(item => [item?.id, clean(item?.text, SECRET_TEXT_MAX)]));
            let known = 0;
            let readyHere = 0;
            const gateIn = rules.some(rule => rule.gate && !opened.has(rule.id)) ? call(hooks.gateInputs, {}, asked.name) : {};
            for (const rule of rules) {
                const text = textOf.get(rule.id);
                if (!text) continue;
                if (opened.has(rule.id)) {
                    // (book) A pack secret the reader worded anew is known in their words, as the notebook's requests send it.
                    const own = book && rule.gate ? clean(book.edited?.[rule.id], SECRET_TEXT_MAX) : '';
                    if (known < TAIL_SECRETS_PER_NPC) { notes.push(`${record.name}, ${KNOWN}: ${own || text}`); known += 1; }
                } else if (rule.gate) {
                    if (!directed && readyHere < READY_PER_NPC && ready.length < READY_IN_ALL && gateOpen(rule, record, byId, gateIn)) {
                        ready.push(`${record.name} (may come out, ${rule.packId ?? rule.id}): ${text}`);
                        readyHere += 1;
                    }
                } else {
                    hidden.push({ distance: openingDistance(rule, record, byId), order: order += 1, short: `${record.name} (hidden): ${text}` });
                }
            }
            if (person) madeKnown(record, person, known);
            const next = book ? null : directed ? listedSecret(directed, rules, record, owners.ownerOf(npcs, key)?.id) : nextSecret(rules, record, byId, gateIn);
            if (next && textOf.get(next.id)) notTold.push({ close: closeness(record), order: notTold.length, text: `${record.name} (not yet told, ${next.packId ?? next.id}): ${textOf.get(next.id)}` });
        }
        // (directed) Someone here whose meters never moved has no entry above; their secret is guarded all the same.
        const listed = new Set(directed && !book ? Object.keys(npcs).filter(key => here.has(key)).map(key => owners.ownerOf(npcs, key)?.id) : []);
        for (const { person, name } of directed && !book ? openRows(view).filter(row => !listed.has(row.person)) : []) {
            const next = listedSecret(directed, rulesFor(person, [person]), {}, person);
            const text = next ? clean(call(hooks.secretTexts, [], person, [next.id])?.[0]?.text, SECRET_TEXT_MAX) : '';
            if (text) notTold.push({ close: 0, order: notTold.length, text: `${name} (not yet told, ${next.packId ?? next.id}): ${text}` });
        }
        // (book) The notebook's not-yet-told lines in the same form, for people here only (someone with no meters yet as read below);
        // a made-up one (nb_) only under KEEP_BACK, so no line asks for its `~ reveal`. The asked secret is never in the list (the notebook's to leave out).
        const metered = new Set(book ? Object.keys(npcs).map(key => owners.ownerOf(npcs, key)?.id) : []);   // people with meters (here or not)
        // Someone with no meters is here by the same reading as npc.secrets.open (open-list.js): the scene's list first, the stored flags only with
        // no list; the dead are not. Read once, and only when such a line comes up.
        let unmetered = null;
        const hereUnmetered = (id, dossier) => {
            if (!unmetered) {
                const people = state?.domains?.people;
                let scene = null;
                try { scene = view.query('scene.present', {}) ?? null; } catch { scene = null; }
                unmetered = presentIn((Array.isArray(people?.order) ? people.order : []).map(key => people.npcs?.[key]).filter(npc => npc && typeof npc === 'object' && typeof npc.name === 'string' && npc.name), scene);
            }
            return unmetered.has(id) && !isTerminalNpcDeath(dossier);
        };
        for (const item of book?.notTold ?? []) {
            const at = keyOf.get(item.person);
            const dossier = state?.domains?.people?.npcs?.[item.person];
            const name = at ? shown[at].name : dossier && !metered.has(item.person) && hereUnmetered(item.person, dossier) ? dossier.name : '';
            const text = clean(item.text, SECRET_TEXT_MAX);
            const label = typeof item.label === 'string' ? item.label : '';
            if (!name || !text || !label || (!directed.asked && label.startsWith('nb_'))) continue;
            notTold.push({ close: at ? closeness(shown[at]) : 0, order: notTold.length, text: `${name} (not yet told, ${label}): ${text}` });
        }
        // (book) A told made-up secret of someone here with no meters yet is known all the same: the story makes them up for people met, who often have none.
        for (const person of new Set((book?.known ?? []).map(item => item.person))) {
            const dossier = state?.domains?.people?.npcs?.[person];
            if (dossier && typeof dossier.name === 'string' && !metered.has(person) && hereUnmetered(person, dossier)) madeKnown(dossier, person, 0);
        }
        const lines = [];
        if (moved.length) lines.push(feelingLine(moved));
        hidden.sort((a, b) => a.distance - b.distance || a.order - b.order);
        // The wording rides on the nearest note (the host drops the farthest first, so it stays while any note does).
        const said = (list, once) => list.map((line, i) => (i ? line : `${once}\n${line}`));
        // The closest person's not-yet-told line is REQUIRED (owner 26 Nov: as an optional line it was the first cut in a busy scene, and the narrator invented a past);
        // the others (up to NOT_TOLD_IN_ALL in all) stay optional, before the notes.
        const told = said(notTold.sort((a, b) => b.close - a.close || a.order - b.order).slice(0, directed ? undefined : NOT_TOLD_IN_ALL).map(item => item.text), directed?.asked ? KEEP_BACK : `${NOT_TOLD_ONCE}\n${REVEAL_FORM}`);
        // Order (the host pops optional lines from the end): an earned (may come out) secret before other people's not-yet-told lines, then the hidden notes (review 26 Nov).
        const optional = [
            ...cues,
            ...said(ready, notTold.length ? READY_ONCE : `${READY_ONCE}\n${REVEAL_FORM}`),
            ...told.slice(1),
            ...hidden.map((item, i) => (i ? item.short : `${HIDDEN_ONCE}\n${item.short}`)),
        ];
        // Notes (npc-notes-kinds.js): at most two lines a person and four in all, after the meters and opened notes (optional).
        if (featureOn(FEATURE_NOTES)) {
            const noted = notesTail(shown, { present: Object.keys(npcs).sort().filter(key => here.has(key)) });
            // A secret note line (a lie told) with no locked meter note before it carries the (hidden) wording itself.
            const first = hidden.length ? -1 : noted.findIndex(line => / \(hidden\): /.test(line));
            if (first >= 0) noted[first] = `${HIDDEN_ONCE}\n${noted[first]}`;
            optional.push(...noted);
        }
        // The last required lines (the host writes this section's optional lines after them), in this order: the cue, then Pull, then Mood.
        // The cue goes first so it keeps the shared kept cap exactly as before (it is a reminder of the reply's form: the model drifts into ending
        // on an empty <Blocks> and dropping <Changes>, which loses state). Pull and Mood take what the cap leaves, the first person's only (about 28
        // tokens); the other people's, and a line that does not fit that, are optional lines (after the notes), never required ones.
        // As optional lines of this last-sorted section the host's tail budget cut Pull and Mood from every prompt of run 3. Kept lines share the
        // host's one cap after Story Director's and Story Block's own, which come earlier in tail order and keep theirs; over the cap a line is
        // an ordinary one, so these lines never displace another module's kept or pinned line.
        const felt = featureOn(FEATURE_MOOD_PULL) ? moodPullLines(shown, here) : { kept: [], rest: [] };
        const cue = featureOn(FEATURE_NOTES) && !trackerOn() ? [{ text: CHANGES_CUE, keep: true }] : [];
        optional.push(...felt.rest);
        // The required not-yet-told line comes before the opened notes: the host drops unpinned required lines from the end, so older opened notes go first (review 26 Nov).
        // Companions who did not move lately come after them, so the host's trim drops that line before the not-yet-told line and the notes.
        const company = along.length ? [feelingLine(along, moved.length > 0)] : [];
        const which = unsaidWhich([...lines, ...told.slice(0, 1), ...notes, ...company, ...felt.kept, ...optional], state?.domains?.people, () => call(hooks.sentText, ''));
        return { lines: [...which, ...lines, ...told.slice(0, 1), ...notes, ...company, ...cue, ...felt.kept.map(text => ({ text, keep: true }))], optional };
    }

    /**
     * The same text as a reader sees it in "What's sent each reply": a locked note's line (hidden, may come out, not yet told) becomes
     * "Mira: 1 hidden note", never its text. Everything else is as sent. (Offered to Story Block as the
     * module's `hooks.redactSent`, for the view that draws and copies the sent text; SillyTavern's own prompt view still shows all.)
     */
    function redact(text) {
        // Every locked line of the whole text, wherever it stands; each other line (and every line break) is left as it is.
        return String(text ?? '').replace(HIDDEN_LINE, '$1: 1 hidden note');
    }

    return { staticText, tail, redact };
}
