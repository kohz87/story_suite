// Builds the per-tab selector map for the Story Block port from the gathered answers.

import { selectCard } from './card.js';
import { selectNow } from './now.js';
import { selectReplyMenu } from './chat.js';
import { screenOf, selectParty } from './party.js';
import { selectBag } from './bag.js';
import { bagView } from './bag-groups.js';
import { newStacksOf } from './bag-new.js';
import { selectYou } from './you.js';
import { freeWords } from './you-words.js';
import { selectPeople } from './people.js';
import { selectWorld } from './world.js';
import { withTravel } from './world-travel.js';
import { selectHere } from './here.js';
import { selectJournal } from './journal.js';
import { selectStory } from './story.js';
import { selectGame } from './game.js';
import { checkValuesOf } from './game-check-values.js';
import { listProfiles } from '../../core/model-call.js';
import { awayShown } from './party-away.js';
import { selectSettings } from './settings.js';
import { selectProblems, selectSent, selectInspector, selectSavePoints } from './tools.js';
import { promptBlocksView } from './prompt-blocks.js';
import { selectDiagnostics } from './diagnostics.js';
import { selectReplyFacts } from './diagnostics-reply.js';
import { selectWorldLog } from './world-log.js';
import { selectScene, selectFightScene, fightNeeds as needsOf, FIGHT_KIND } from './interaction.js';
import { selectHold } from './hold.js';
import { gather, optsOf, gearOf, partyPortraits } from './gather.js';
import { partyKeepsakes } from './party-keepsakes.js';
import { partyRenamed } from './party-renamed.js';
import { offerRows } from './offers.js';
import { pinnedFeed } from './pinned.js';
import { PARTY_ACTIVE } from './party-max.js';
import { recordedAt, repairedAt, unrecordedAt } from './unrecorded.js';
import { liveOffer } from '../port/live-offer.js';
import { PREFS_KEY } from '../port/prefs-key.js';
import { pickOf, pickedFocus } from './focus.js';
import { peopleParts, dossierMap } from './people-parts.js';
import { createWizardWorld } from '../wizard/world.js';
import { packPresets } from './people-settings/catalog.js';
import { selectRoster } from './roster.js';
import { liveLorebookRows } from './packs-lorebook.js';
import { arcController } from '../../modules/arc/controller.js';
import { replyCardsOf } from './reply-card.js';
import { selectReplyLog, sinceArgs, replyIndexes } from './reply-log.js';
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

// The arc planner's waiting plan and state (the page's controller; none without a page).
const arcStatus = () => { try { return arcController().status(); } catch { return null; } };

const openScene = answer => { const view = selectScene(answer); return view && view.kindId !== FIGHT_KIND ? view : null; };

const pluginValuesOf = sdk => Object.fromEntries((sdk?.modules?.() ?? []).filter(m => m.settingsPage).map(m => [m.id, sdk?.settings?.(m.id) ?? null]));
const directorAnswers = (sdk, ctx) => ({ sceneShown: ctx()?.chatMetadata?.[PREFS_KEY]?.scene === true, values: Object.fromEntries(['story-director', 'checks', 'npc-state-delta'].map(id => [id, sdk?.settings?.(id) ?? null])), features: sdk?.features?.() ?? [] });
// One engine query for the Packs page; a build without it (or a query that throws) gives an empty page.
const ask = (sdk, name) => { try { return sdk?.query?.(name, {}); } catch { return null; } };
// The RPG answers `rpg.sheet` only while it is on: any row is a Character (the pre-roll steps aside for it).

/** Builds the per-tab selector map for the Story Block port: each is `(read) → view-model`, built from sdk queries (UI-PLAN §2). `hold` is the waiting fight's handle (port/hold.js); `cards` the cards under replies (port/reply-cards.js). */
export function buildSelectors(ctx = () => null, sdk = null, tools = null, hold = null, cards = null) {
  // The open fight, or the waiting one (the pause before the reader's message goes out: its offer); an open fight the waiting message goes with is `held` (its Send and Discard answer the pause).
  const fightOf = read => {
    const open = selectFightScene(read('interaction.view', {})), info = hold?.view?.() ?? null;
    if (open) { const place = read('scene.place', {})?.name ?? null, shown = place ? { ...open, place } : open; return info?.choice === 'board' ? { ...shown, held: true } : shown; } // (the header reads "Fight · place")
    return selectHold(info, { sheet: read('rpg.sheet', {}), place: read('scene.place', {})?.name ?? null });
  };
  const wizard = createWizardWorld({ sdk, ctx });
  // The world view-model without its travel times; `map` = the atlas's answers, left out where only the news is wanted.
  const worldOf = (read, map = {}) => {
    const worldEvents = sdk?.features?.()?.find?.(f => f?.id === 'story-director.world-events')?.on === true;
    return selectWorld({ ...map, worldView: read('director.world', {}), tiers: null, worldEvents, conditionsHere: worldEvents ? read('chronicle.conditionsHere', {}) : null, regionNames: read('chronicle.regionNames', {}) });
  };
  // The reply cards' state parts, kept by each reply's prefix key (ui/select/reply-log.js): an older card is not read again while nothing before it changed.
  const replyCache = { env: null, map: new Map() };
  const problemsNow = () => ({ problems: tools?.problems?.() ?? [], blocked: tools?.blocked?.() ?? null, nameOf: tools?.nameOf });
  const scene = read => {
    const answers = gather(read);
    const opts = { ...optsOf(read, answers, ctx), offers: offerRows(liveOffer()) };
    const fight = fightOf(read); // the open or waiting fight, if one is: the inline chip and the Now card read it
    const picked = pickedFocus(read, pickOf(ctx)); // the Journal's focus pick, while that quest is open
    const base = picked ? { ...opts, focusPick: picked } : opts;
    return { answers, opts: fight ? { ...base, fightOpen: true, fight: needsOf(fight) } : base };
  };
  return {
    card: read => { const s = scene(read); return selectCard(s.answers, s.opts); },
    now: read => { const s = scene(read); return selectNow(s.answers, { ...s.opts, pinned: pinnedFeed(read) }); },
    // The chat surfaces: one view per story reply (`args.replies`: the indexes drawn, default every reply), the newest reply's action line,
    // the modules' cards and the ✦ sheet. `args.index` asks for that reply's own sheet (its state, not the head's) and nothing else.
    chat: (read, args) => {
      const at = Number.isInteger(args?.index) && args.index >= 0 ? args.index : null;
      const chat = ctx()?.chat ?? [];
      // (the sheet's reply: the one asked for, else the newest, which is told only what its clock read before it)
      const of = at ?? replyIndexes(chat).at(-1) ?? -1;
      const s = scene((name, a) => read(name, name !== 'reply.changes' ? a : { ...(at === null ? a : { asOf: at, index: at }), ...sinceArgs(read, of) }));
      const replyMenu = selectReplyMenu(s.answers, { ...s.opts, repaired: repairedAt(chat, at), recorded: recordedAt(chat, at) });
      if (at !== null) return { replies: [], head: null, replyMenu };
      // (the newest story message: the reader's and system messages after it have no card)
      const index = replyIndexes(chat).at(-1) ?? -1;
      const head = index >= 0 ? { index, actions: selectReplyActions(s.answers, { fightOpen: s.opts.fightOpen, offers: s.opts.offers, unrecorded: unrecordedAt(chat, null) }) } : null;
      // (the modules' cards are the head reply's, left out when no card answers)
      const replyCards = replyCardsOf(cards?.head?.());
      return { replies: selectReplyLog(read, { chat, indexes: Array.isArray(args?.replies) ? args.replies : null, persona: String(ctx()?.name1 ?? ''), portrait: s.opts.portrait ?? null, cache: cacheFor(replyCache, envOf(sdk)) }), head, replyMenu, ...(replyCards ? { replyCards } : {}) };
    },
    party: read => {
      const actors = read('party.actors', {});
      const screen = screenOf(read('party.newCharacter', {}));
      const vm = selectParty({ actors, pc: read('party.pc', {}), levels: read('party.levels', {}), gear: gearOf(read, actors), sheet: awayShown(read('rpg.sheet', {}), sdk?.settings?.('story-block')), portraits: partyPortraits(read, ctx, actors), keepsakes: partyKeepsakes(read, actors, read('party.pc', {})?.id), newCharacter: screen, labels: read('gear.statLabels', {}), renamed: partyRenamed(read, actors) });
      // (the RPG on and no You: the tab offers New character, ui/wizard; the old Party tab's rule)
      // (a plug-in sheet's own empty party, `party.newCharacter` naming its screen, offers it too: the roster is empty, so the view-model above is null)
      return wizard.needsYou() || screen ? { pcId: null, max: PARTY_ACTIVE, canInvite: false, members: [], characters: wizard.characters(), ...vm, newCharacter: true, ...(screen ? { newCharacterScreen: screen } : {}) } : vm;
    },
    // The You tab: the condition (wounds and Strain lead; the tags' other states and worn-down gear are the scene's condition words, ui/select/you-words.js), then every skill.
    you: read => {
      const you = read('scene.you', {});
      const words = freeWords(you, read('skills.condition', {})?.lead);
      return selectYou({ condition: read('skills.condition', words), sentence: you?.condition ?? '', skills: read('skills.list', {}), reader: read('skills.reader', {}), words });
    },
    // The Bag: the groups for the table, and `items` (the item sheet's rows) for Edit.
    bag: read => {
      const actors = read('party.actors', {});
      const pc = read('party.pc', {});
      // gear.view is the party's with no main character too: only its carriers (which mount is with the party) are taken then.
      const view = read('gear.view', pc?.id ? { id: pc.id } : {});
      const bags = read('inventory.bagGroups', {});
      const sheet = selectBag({ rpg: Array.isArray(actors) && actors.length > 0, items: read('inventory.items', {}), counts: read('inventory.counts', {}), gear: pc?.id ? view : null, carriers: view?.carriers, currency: read('inventory.currency', {}), people: read('people.list', {}), pcId: pc?.id ?? null });
      return { ...bagView(bags, { newStacks: newStacksOf(read('reply.changes', {}), bags) }), items: sheet?.items ?? [], rpg: sheet?.rpg === true, givees: sheet?.givees ?? [] };
    },
    people: read => selectPeople(peopleParts(read)),
    dossier: read => dossierMap(read),
    world: (read, args) => withTravel(read, worldOf(read, { atlasView: read('atlas.view', {}), selected: read('atlas.selected', {}) }), args),
    here: read => selectHere(read, ctx()?.chat ?? []),
    // (the News block is the world's news; the map is not read for it)
    journal: read => ({ ...selectJournal(read, { focusId: pickOf(ctx), history: false }), news: worldOf(read).news }),
    // The Trackers sheet and the World pulse read it; the plan opens from this chat's own pref (the game screen's Story page writes it).
    story: read => selectStory(read, { planShown: planShownOf(ctx), directorOn: directorOn(sdk) }),
    // The game screen: its heading, the phone home, People, Calendar, Story and Pulse and checks.
    game: read => { const s = scene(read); return selectGame(read, {
      card: selectCard(s.answers, s.opts), packs: ask(sdk, 'packs.list'), problems: tools?.problems?.()?.length ?? 0,
      planShown: planShownOf(ctx), directorOn: directorOn(sdk), arcStatus: arcStatus(), answers: directorAnswers(sdk, ctx),
      checkValues: checkValuesOf(id => sdk?.settings?.(id))?.values ?? null,
    }); },
    // The open interaction: `interaction.view`, null when none is open. A fight is shown on the Fight tab, not here.
    scene: read => openScene(read('interaction.view', {})),
    // The open fight: the same answer, drawn by the fight renderer on the activity host (the kind's own view is the FIGHT_SHAPE), or the waiting fight's offer; null when neither.
    fight: fightOf,
    // The tab strip's flags, read on every port event: the RPG is on (the party answers, as the card's `rpg`), a fight is open or waiting, an interaction is open and its title. No scene gather, no `npc.cast`.
    flags: read => {
      const view = read('interaction.view', {});
      const scene = openScene(view);
      const actors = read('party.actors', {});
      // (a plug-in sheet's `party.newCharacter` naming its screen shows the tab too: its party is empty until the reader's character exists)
      return { rpg: (Array.isArray(actors) && actors.length > 0) || wizard.needsYou() || Boolean(screenOf(read('party.newCharacter', {}))), fightOpen: Boolean(fightOf((name, args) => (name === 'interaction.view' ? view : read(name, args)))), sceneOpen: Boolean(scene), sceneTitle: scene?.title ?? '' };
    },
    settings: () => selectSettings({
      host: sdk?.settings?.() ?? {}, defaults: sdk?.settings?.defaults ?? {}, schema: sdk?.settings?.schema ?? {}, features: sdk?.features?.() ?? [], modules: sdk?.modules?.() ?? null, pluginValues: pluginValuesOf(sdk), people: sdk?.settings?.('npc-state-delta') ?? {}, director: sdk?.settings?.('story-director') ?? {}, directorCalls: ask(sdk, 'chronicle.directorCalls')?.count ?? 0, directorPage: directorAnswers(sdk, ctx), money: sdk?.settings?.('story-block') ?? {}, extras: sdk?.settings?.('story-block') ?? {}, profiles: listProfiles(), calls: callsOf(ctx), rpg: sdk?.settings?.('story-block') ?? {}, packsAnswers: { list: ask(sdk, 'packs.list'), setup: ask(sdk, 'dataModules.setup'), pairing: ask(sdk, 'packs.pairing'), own: ask(sdk, 'packs.own'), lorebook: liveLorebookRows(ask(sdk, 'packs.list')) },
      subtitle: 'this chat', tools: tools ? { sent: tools.sent(), ...problemsNow() } : null, staticTokens: tools?.staticTokens,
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
      const newest = tools.replies()?.[0]?.index ?? null;
      const repaired = newest !== null && repairedAt(ctx()?.chat ?? [], newest);
      return selectDiagnostics({ problems, sent: selectSent(tools.sent(), problems), reply: selectReplyFacts(read, newest, repaired, tools.problems() ?? []) });
    },
    worldlog: read => selectWorldLog({ world: read('director.world', {}), problems: tools ? selectProblems(problemsNow()).items : [], calls: read('chronicle.directorCalls', {})?.count }),
    savepoints: () => (tools ? selectSavePoints(tools.savePoints()) : null),
    history: () => (tools?.history ? selectHistory(tools.history()) : null),
    promptBlocks: () => { const source = sdk?.promptBlocks?.(); return source ? promptBlocksView(source) : null; },
    inspector: (_read, args) => (tools ? selectInspector({ replies: tools.replies(), reply: i => tools.reply(i) }, args?.index) : null),
  };
}
