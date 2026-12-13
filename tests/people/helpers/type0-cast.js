// The whole cast of examples/packs/arsveil-type0 as NPC State holds them after a first meeting (the pack entry through applyCastEntry), for the portrait prompt tests.
import fs from 'node:fs';
import { applyCastEntry, normalizeCast } from '../../../modules/people/dossier/cast-dossier.js';
import { createNpcRecord, normalizeNpcRecord } from '../../../modules/people/core/core.js';

const PACK = 'arsveil-type0';
const pack = JSON.parse(fs.readFileSync(new URL(`../../../examples/packs/${PACK}/pack.json`, import.meta.url), 'utf8'));

export const CAST = normalizeCast(pack.content.cast.map(entry => ({ key: `${PACK}:${entry.id}`, pack: PACK, id: entry.id, name: entry.name, aliases: entry.aliases, met: { on: '', where: '' }, entry })))
    .map(person => normalizeNpcRecord(applyCastEntry(createNpcRecord(person.name, []), person, {})));
export const castMember = name => CAST.find(person => person.name === name);
