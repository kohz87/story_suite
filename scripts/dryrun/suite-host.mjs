// The suite host the way the page has it: the testkit's host with Story Director and NPC State, but NPC State
// gets a runtime (chat key, loaded state, install, save), as the page's Delta has. The package's own
// suiteHost hands Delta an empty stub, so its timeline part sees "no open chat" and holds every Re-read and prompt back.
// As the page: NPC State reads lines (its start-up passes linesMode true), the Checks and Skills modules sit beside Story Director, and
// the runtime's people are the chat's own (`people.npcs` at the head, what the page's runtime mirrors), so a note or an alias found there
// is found here too.
import { suiteAt } from './suite-at.mjs';

const headPeople = headOf => { try { return headOf()?.domains?.people?.npcs ?? {}; } catch { return {}; } };

function deltaRuntime(chatKeyOf, headOf) {
  const live = { state: { npcs: [] } };
  return {
    isEnabled: () => true,
    getNpc: id => { const npc = headPeople(headOf)[id]; return npc ? structuredClone(npc) : null; },
    chatKey: () => chatKeyOf(),
    dossierRevision: () => `${chatKeyOf()}|1`,
    dossiersReady: () => true,
    getState: () => live.state,
    timelineStarted: () => true,
    timelineReady: () => true,
    stateReady: () => true,
    stateLoading: () => false,
    stateFailed: () => false,
    ensureFresh: () => Promise.resolve(),
    installState: async next => { live.state = structuredClone(next); },
    writeTimeline: async block => { live.state = { ...live.state, timeline: structuredClone(block) }; },
    scanActive: () => false,
    scanIdle: () => Promise.resolve(true),
  };
}

export async function pageSuiteHost(loaded, { seed = 1, settings = null, nsdNpcs = null } = {}) {
  const restoreCrypto = (await suiteAt(loaded, 'tests/v2/qa/helpers/seeded.js')).seedCrypto(seed);
  let sdk = null;
  let host = null;
  const runtime = deltaRuntime(() => String(host?.ctx?.chatId ?? ''), () => host?.store?.head?.());
  const npcs = () => nsdNpcs ?? Object.values(headPeople(() => host?.store?.head?.())).map(({ id, name, aliases, present }) => ({ id, name, aliases, present }));
  const sd = loaded.SD.createModule({ host: { settings: id => sdk?.settings(id) ?? null, substitute: text => sdk?.substitute(text) } });
  const adapter = loaded.NSD.createPeopleAdapter({
    suiteApi: { npcs }, delta: () => runtime, host: () => globalThis.StoryBlock, doc: null, timers: {}, logger: { warn() {} }, linesMode: () => true,
  });
  const probe = await loaded.createHost({ settings: settings ?? {} });
  // (the shipped Ersveil world and game, as the suite tests install them: tests/suite/break/helpers/suite.js)
  for (const text of loaded.pairTexts) {
    const done = await probe.packs.packs.install(text, { origin: 'pack.json' });
    if (!done.ok) throw new Error('pack install failed: ' + JSON.stringify(done.errors));
  }
  const storySuite = structuredClone(probe.ctx.extensionSettings.storySuite);
  probe.close();
  // (a checkout from before the Checks and Skills modules has neither: they are left out there)
  const optional = async (rel, name) => { try { return (await loaded.at(rel))[name] ?? null; } catch { return null; } };
  const own = [await optional('modules/checks/module.js', 'checksModule'), await optional('modules/skills/module.js', 'skillsModule')].filter(Boolean);
  host = await loaded.createHost({ settings: storySuite, modules: [sd, ...own] });
  sdk = host.sdk;
  const standIn = sdk;
  const savedSB = globalThis.StoryBlock;
  globalThis.StoryBlock = { apiVersion: 2, ready: Promise.resolve(standIn), sdk: standIn };
  adapter.start();
  if (!(await adapter.settled())) throw new Error('NPC State did not register with the host');
  const close = host.close;
  host.close = () => {
    adapter.stop?.();
    close();
    if (savedSB === undefined) delete globalThis.StoryBlock; else globalThis.StoryBlock = savedSB;
    restoreCrypto();
  };
  host.q = (name, args) => sdk.query(name, args);
  host.cmd = (type, payload = {}, opts) => sdk.command(type, payload, opts);
  host.reply = (text, lines = []) => (lines.length ? `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);
  return host;
}
