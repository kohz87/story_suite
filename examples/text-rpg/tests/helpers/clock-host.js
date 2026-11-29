// A testkit host with the Director's story clock registered beside Text RPG, Astra made: for the lines that count the days a reply moved.
import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { textRpgModule } from '../../src/module.js';
import { BUY, SKILLS } from './host.js';

export async function clockHost(extra = {}) {
    let host = null;
    const sdk = { feature: id => host.sdk.feature(id), settings: id => host.sdk.settings(id), command: (...args) => host.sdk.command(...args), query: (...args) => host.sdk.query(...args) };
    const director = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ modules: [director, textRpgModule(sdk)], settings: { features: { 'text-rpg.on': true } } });
    const made = await host.sdk.command('textRpg.create', { name: 'Astra', stats: BUY, skills: [...SKILLS, { name: 'Swordplay', about: 'blades', stat: 'str', type: 'attack' }], ...extra });
    if (!made.ok) throw new Error(made.message);
    return host;
}
