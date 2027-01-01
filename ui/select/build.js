// Builds the per-tab selector map for the Story Block port from the gathered answers.

import { selectCard } from './card.js';
import { cardsMayShow } from './chat-gate.js';
import { selectNow } from './now.js';
import { selectReplyMenu } from './chat.js';
import { selectBag } from './bag.js';
import { bagView } from './bag-groups.js';
import { newStacksOf } from './bag-new.js';
import { bagTabTree } from './bag-tree-view.js';
import { withWorn } from './bag-worn.js';
import { selectYou } from './you.js';
import { selectPlayTrackers } from './tracker-groups.js';
import { trackersForYou } from './tracker-views.js';
import { IN_YOU_KEY } from '../port/trackers.js';
import { selectPeople } from './people.js';
import { openDeathAsks } from './death-asks.js';
import { selectWorld } from './world.js';
import { withTravel } from './world-travel.js';
import { selectHere } from './here.js';
import { selectJournal } from './journal.js';
import { selectStory } from './story.js';
import { selectGame } from './game.js';
import { checkValuesOf } from './game-check-values.js';
import { listProfiles } from '../../core/model-call.js';
import { selectSettings } from './settings.js';
import { selectProblems, selectSent, selectInspector, selectSavePoints } from './tools.js';
import { promptBlocksView } from './prompt-blocks.js';
import { selectDiagnostics } from './diagnostics.js';
import { budgetBar } from './budget-bar.js';
import { selectReplyFacts } from './diagnostics-reply.js';
import { selectWorldLog } from './world-log.js';
import { selectScene } from './interaction.js';
import { gather, optsOf } from './gather.js';
import { offerRows } from './offers.js';
import { pinnedFeed } from './pinned.js';
import { recordedAt, repairedAt, unrecordedAt } from './unrecorded.js';
import { liveOffer } from '../port/live-offer.js';
import { PREFS_KEY } from '../port/prefs-key.js';
import { pickOf, pickedFocus } from './focus.js';
import { peopleParts } from './people-parts.js';
import { dossierOne } from './dossier-one.js';
import { dossierList } from './dossier-list.js';
import { packPresets } from './people-settings/catalog.js';
import { selectRoster } from './roster.js';
import { liveLorebookRows } from './packs-lorebook.js';
import { arcController } from '../../modules/arc/controller.js';
import { replyCardsOf } from './reply-card.js';
import { selectReplyLog, sinceArgs, replyIndexes } from './reply-log.js';
import { withStartCard } from './start-card.js';
import { startOwn } from './start-own.js';
import { selectStartSetup } from './start-setup.js';
import { selectReplyActions } from './reply-actions.js';
import { selectHistory } from './history.js';

// The two stored values the Calls group shows that the host settings do not hold: the fallback's kinds (Story Block's bucket) and People's output limit.
// Story Director is on while any of its switches is on (the Settings Director card reads it the same way); a host with no feature list counts as on.
const directorOn = sdk => { const own = sdk?.features?.()?.filter?.(f => f?.moduleId === 'story-director'); return !own?.length || own.some(f => f.on === true); };
const callsOf = ctx => { const modules = ctx()?.extensionSettings?.storySuite?.modules; return { kinds: modules?.['story-block']?.assistExtractorKinds, repair: modules?.['story-block']?.assistRepair, maxOutput: modules?.['npc-state-delta']?.scannerMaxOutputTokens }; };

// What the reply cards were read with besides the chat: the switches and the stored settings (a switch or setting change reads them again).
const envOf = sdk => { try { return JSON.stringify([(sdk?.features?.() ?? []).map(f => [f?.id, f?.on === true]), sdk?.settings?.() ?? null, sdk?.settings?.('story-block') ?? null, sdk?.settings?.('npc-state-delta') ?? null]); } catch { return ''; } };
// The cache of the reply cards, emptied when what they were read with changes (so the keys stay short).
const cacheFor = (cache, env) => { if (cache.env !== env) { cache.map.clear(); cache.env = env; } return cache.map; };

const planShownOf = ctx => ctx()?.chatMetadata?.[PREFS_KEY]?.plan === true;
// This chat's Show in You switches for pack trackers ({ module: bool }).
const inYouOf = ctx => { const saved = ctx()?.chatMetadata?.[PREFS_KEY]?.[IN_YOU_KEY]; return saved && typeof saved === 'object' ? saved : {}; };

// The arc planner's waiting plan and state (the page's controller; none without a page).
const arcStatus = () => { try { return arcController().status(); } catch { return null; } };

const openScene = selectScene;

// Who is with young (scene.expecting) for the Bag (its mounts, a list) and the You tab (the reader's character, one row); no key when nobody is.
const withYoung = (read, type) => {
  const rows = (read('scene.expecting', {}) ?? []).filter(row => row?.type === type);
  return rows.length ? { expecting: type === 'you' ? rows[0] : rows } : {};
};

const pluginValuesOf = sdk => Object.fromEntries((sdk?.modules?.() ?? []).filter(m => m.settingsPage).map(m => [m.id, sdk?.settings?.(m.id) ?? null]));
const directorAnswers = (sdk, ctx) => ({ values: Object.fromEntries(['story-director', 'checks', 'npc-state-delta'].map(id => [id, sdk?.settings?.(id) ?? null])), features: sdk?.features?.() ?? [] });
// One engine query for the Packs page; a build without it (or a query that throws) gives an empty page.
const ask = (sdk, name) => { try { return sdk?.query?.(name, {}); } catch { return null; } };

/** Builds the per-tab selector map for the Story Block port: each is `(read) → view-model`, built from sdk queries (UI-PLAN §2). `cards` the cards under replies (port/reply-cards.js). */
export function buildSelectors(ctx = () => null, sdk = null, tools = null, cards = null) {
  // The world view-model without its travel times; `map` = the atlas's answers, left out where only the news is wanted.
  const worldOf = (read, map = {}) => {
    const worldEvents = sdk?.features?.()?.find?.(f => f?.id === 'story-director.world-events')?.on === true;
    return selectWorld({ ...map, worldView: read('director.world', {}), tiers: null, worldEvents, conditionsHere: worldEvents ? read('chronicle.conditionsHere', {}) : null, regionNames: read('chronicle.regionNames', {}) });
  };
  // The reply cards' state parts, kept by each reply's prefix key (ui/select/reply-log.js): an older card is not read again while nothing before it changed.
  const replyCache = { env: null, map: new Map() };
  const problemsNow = () => ({ problems: tools?.problems?.() ?? [], blocked: tools?.blocked?.() ?? null, nameOf: tools?.nameOf });
  // The newest story reply's facts (its change lines; the helpers that ran), for Diagnostics and the Budgets' use.
  const replyNow = read => {
    const newest = tools.replies()?.[0]?.index ?? null;
    const repaired = newest !== null && repairedAt(ctx()?.chat ?? [], newest);
    return selectReplyFacts(read, newest, repaired, tools.problems() ?? []);
  };
  // What the greeting's start line is read with (start-card.js).
  const startChat = () => ({ chat: ctx()?.chat ?? [], view: () => sdk?.view?.(), receipts: sdk?.receipts?.() ?? [] });
  const scene = read => {
    const answers = gather(read);
    const opts = { ...optsOf(read, answers, ctx), offers: offerRows(liveOffer()) };
    const picked = pickedFocus(read, pickOf(ctx)); // the Journal's focus pick, while that quest is open
    const base = picked ? { ...opts, focusPick: picked } : opts;
    return { answers, opts: base };
  };
  return {
    card: read => { const s = scene(read); return selectCard(s.answers, s.opts); },
    now: read => { const s = scene(read); return selectNow(s.answers, { ...s.opts, pinned: pinnedFeed(read) }); },
    // The chat surfaces: one view per story reply (`args.replies`: the indexes drawn, default every reply), the newest reply's action line,
    // the modules' cards and the ✦ sheet. `args.index` asks for that reply's own sheet (its state, not the head's) and nothing else.
    chat: (read, args) => {
      const at = Number.isInteger(args?.index) && args.index >= 0 ? args.index : null;
      const chat = ctx()?.chat ?? [];
      // (no card, action line or ✦ sheet on the welcome page, or in a chat without suite state)
      if (!cardsMayShow({ chatId: String(ctx()?.getCurrentChatId?.() ?? ctx()?.chatId ?? ''), chat, metadata: ctx()?.chatMetadata ?? null })) return { replies: [], head: null, replyMenu: null };
      // (the sheet's reply: the one asked for, else the newest, which is told only what its clock read before it)
      const of = at ?? replyIndexes(chat).at(-1) ?? -1;
      // (only what the sheet and the action line read: the whole scene is the Now view's)
      const answers = {
        'reply.changes': read('reply.changes', { ...(at === null ? {} : { asOf: at, index: at }), ...sinceArgs(read, of) }),
        'inventory.currency': read('inventory.currency', {}), 'time.overdue': read('time.overdue', {}),
      };
      const replyMenu = selectReplyMenu(answers, { repaired: repairedAt(chat, at), recorded: recordedAt(chat, at) });
      if (at !== null) return { replies: [], head: null, replyMenu };
      // (the newest story message: the reader's and system messages after it have no card)
      const index = replyIndexes(chat).at(-1) ?? -1;
      const head = index >= 0 ? { index, actions: selectReplyActions(answers, { offers: offerRows(liveOffer()), unrecorded: unrecordedAt(chat, null) }) } : null;
      // (the modules' cards are the head reply's, left out when no card answers)
      const replyCards = replyCardsOf(cards?.head?.());
      const replies = selectReplyLog(read, { chat, indexes: Array.isArray(args?.replies) ? args.replies : null, persona: String(ctx()?.name1 ?? ''), portrait: optsOf(read, {}, ctx).portrait ?? null, cache: cacheFor(replyCache, envOf(sdk)) });
      return { replies: withStartCard(replies, { read, ...startChat() }), head, replyMenu, ...(replyCards ? { replyCards } : {}) };
    },
    // The Set start window (the greeting's card before the first reply).
    startSetup: read => selectStartSetup(read, { context: ctx(), persona: String(ctx()?.name1 ?? '') }),
    // The You tab: the lasting note, every skill (the condition is the card's), then the trackers whose Show in You is on.
    you: read => {
      // (before the first reply: the note and skills the greeting's start line gives)
      const own = startOwn(read, startChat());
      return { ...withYoung(read, 'you'), ...(own.skills ? { start: own.skills } : {}), ...selectYou({ condition: read('skills.condition', null), skills: read('skills.list', {}), reader: read('skills.reader', {}), you: own.always ? { ...read('scene.you', {}), always: own.always } : read('scene.you', {}) }), persona: String(ctx()?.name1 ?? ''), trackers: trackersForYou(selectPlayTrackers(read, { inYou: inYouOf(ctx) })) };
    },
    // The Bag: the groups for the table, and `items` (the item sheet's rows) for Edit. Gear is the reader's own (`party`).
    bag: read => {
      const view = read('gear.view', {});
      const bags = read('inventory.bagGroups', {});
      const sheet = selectBag({ rpg: true, items: read('inventory.items', {}), counts: read('inventory.counts', {}), gear: view, carriers: view?.carriers, currency: read('inventory.currency', {}), people: read('people.list', {}), pcId: 'party' });
      const givees = sheet?.givees ?? [];
      // (the Edit window's model: who travels with you can be given things; someone merely present, a rival or a foe, is not your company)
      const company = (read('people.travelling', { withAway: true }) ?? []).filter(row => row && typeof row.id === 'string' && row.name).map(({ id, name }) => ({ id: String(id), name: String(name) }));
      // (before the first reply the purse, clothes and things are the ones the greeting's start line gives)
      const own = startOwn(read, startChat());
      const held = read('inventory.bagEdit', { people: company });
      const edit = held && own.coin !== undefined ? { ...held, purse: own.coin } : held;
      const you = read('scene.you', {});
      const wearing = own.outfit ?? [you?.outfit, you?.wearing].filter(Boolean).join(', ');
      const newStacks = newStacksOf(read('reply.changes', {}), bags);
      const reader = String(ctx()?.name1 ?? '');
      // (H22: the tab's table folds carriers and categories inside their owner, as the Edit's preview does; each person's load on a chip)
      const tree = edit ? withWorn(bagTabTree(edit, { reader, newStacks }), wearing, { reader, people: company }) : null;
      // (`outfit`: the words the worn row shows, for the Edit window's Outfit field; null while the look is switched off)
      return { ...withYoung(read, 'mount'), ...(own.items ? { start: own.items } : {}), ...bagView(bags, { newStacks }), items: sheet?.items ?? [], rpg: sheet?.rpg === true, givees, ...(edit ? { edit, reader, tree, loads: read('inventory.loads', {}) ?? [], outfit: you || own.outfit ? wearing : null } : {}) };
    },
    // (the death check's open questions ride along: death-asks.js)
    people: read => { const parts = peopleParts(read); return { ...selectPeople(parts), deathAsks: openDeathAsks(ctx, parts.list) }; },
    // One person's page by store id (`{ personId }`); the library's rows come from `dossierList`, with no per-person query.
    dossier: (read, args) => (args?.personId ? dossierOne(read, String(args.personId)) : null),
    dossierList: read => dossierList(read),
    world: (read, args) => withTravel(read, worldOf(read, { atlasView: read('atlas.view', {}), selected: read('atlas.selected', {}) }), args),
    here: read => selectHere(read, ctx()?.chat ?? []),
    // (the News block is the world's news; the map is not read for it)
    journal: read => ({ ...selectJournal(read, { focusId: pickOf(ctx), history: false }), news: worldOf(read).news }),
    // The Trackers sheet and the World pulse read it; the plan opens from this chat's own pref (the game screen's Story page writes it).
    story: read => selectStory(read, { planShown: planShownOf(ctx), directorOn: directorOn(sdk) }),
    // The game screen: its heading, the phone home, People, Calendar, Story and Pulse and checks; `args.part` asks for one of them, and then only that one's context is read (getters).
    game: (read, args) => selectGame(read, {
      get news() { return worldOf(read).news; },
      get card() { return selectCard({ 'director.time': read('director.time', {}) }, optsOf(read, {}, ctx)); },
      get packs() { return ask(sdk, 'packs.list'); },
      get problems() { return tools?.problems?.()?.length ?? 0; },
      get planShown() { return planShownOf(ctx); },
      get directorOn() { return directorOn(sdk); },
      get arcStatus() { return arcStatus(); },
      get answers() { return directorAnswers(sdk, ctx); },
      get inYou() { return inYouOf(ctx); },
      get checkValues() { return checkValuesOf(id => sdk?.settings?.(id))?.values ?? null; },
    }, args?.part ?? null),
    // The open interaction: `interaction.view`, null when none is open.
    scene: read => openScene(read('interaction.view', {})),
    // The tab strip's flags, read on every port event: an interaction is open and its title. No scene gather, no `npc.cast`.
    flags: read => {
      const view = read('interaction.view', {});
      const scene = openScene(view);
      return { sceneOpen: Boolean(scene), sceneTitle: scene?.title ?? '' };
    },
    // `args.sent: false` leaves the next prompt unbuilt (the Budgets rows' use is then not known), `args.costs: false` the Start page's token figures: both are slow, and most readers want the rows alone.
    settings: (read, args) => selectSettings({
      reply: tools && args?.sent !== false ? replyNow(read) : null,
      host: sdk?.settings?.() ?? {}, defaults: sdk?.settings?.defaults ?? {}, schema: sdk?.settings?.schema ?? {}, features: sdk?.features?.() ?? [], modules: sdk?.modules?.() ?? null, pluginValues: pluginValuesOf(sdk), people: sdk?.settings?.('npc-state-delta') ?? {}, director: sdk?.settings?.('story-director') ?? {}, directorCalls: ask(sdk, 'chronicle.directorCalls')?.count ?? 0, directorPage: directorAnswers(sdk, ctx), money: sdk?.settings?.('story-block') ?? {}, extras: sdk?.settings?.('story-block') ?? {}, profiles: listProfiles(), calls: callsOf(ctx), bag: sdk?.settings?.('story-block') ?? {}, packsAnswers: { list: ask(sdk, 'packs.list'), setup: ask(sdk, 'dataModules.setup'), pairing: ask(sdk, 'packs.pairing'), own: ask(sdk, 'packs.own'), inYou: inYouOf(ctx), lorebook: liveLorebookRows(ask(sdk, 'packs.list')) },
      subtitle: 'this chat', tools: tools ? { sent: args?.sent === false ? null : tools.sent(), ...problemsNow() } : null, staticTokens: args?.costs === false ? null : tools?.staticTokens,
      peoplePresets: packPresets(sdk),
    }),
    // Read again each time the Tools page draws or the Inspector moves (never the overlay's open-time snapshot).
    problems: () => (tools ? selectProblems(problemsNow()) : null),
    sent: () => (tools ? selectSent(tools.sent(), selectProblems(problemsNow())) : null),
    roster: read => selectRoster(read('people.list', {})),
    // Diagnostics and its World log are read again each time they draw.
    diagnostics: read => {
      if (!tools) return null;
      const problems = selectProblems(problemsNow());
      return selectDiagnostics({ problems, sent: selectSent(tools.sent(), problems), reply: replyNow(read), director: { secrets: read('director.ready.status', {}), news: read('director.ready.newsStatus', {}), lives: read('director.lives.status', {}), notebook: read('director.notebookCall.status', {}) } });
    },
    // The bar under Settings and Diagnostics: its own key, so the costly `sent()` is read only while the bar shows.
    budgetBar: read => {
      const limits = { tailBudget: sdk?.settings?.()?.tailBudget, contextShare: sdk?.settings?.()?.contextShare, maxChangeLines: sdk?.settings?.()?.maxChangeLines, peopleBlockBudget: sdk?.settings?.('npc-state-delta')?.injectBudgetTokens };
      return budgetBar({ sent: tools ? selectSent(tools.sent()) : null, reply: tools ? replyNow(read) : null, limits });
    },
    worldlog: read => selectWorldLog({ world: read('director.world', {}), problems: tools ? selectProblems(problemsNow()).items : [], calls: read('chronicle.directorCalls', {})?.count }),
    savepoints: () => (tools ? selectSavePoints(tools.savePoints()) : null),
    history: () => (tools?.history ? selectHistory(tools.history()) : null),
    promptBlocks: () => { const source = sdk?.promptBlocks?.(); return source ? promptBlocksView(source) : null; },
    inspector: (_read, args) => (tools ? selectInspector({ replies: tools.replies(), reply: i => tools.reply(i) }, args?.index) : null),
  };
}
