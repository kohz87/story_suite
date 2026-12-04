// Refuses the replica URLs and output folders the mock-match pass must never touch: the owner's port 8000 and the live folder.
import path from 'node:path';

export const REPLICA_PORTS = [8001, 8002];
// The live SillyTavern extensions folder (the owner's game, the sshfs mount) and the main checkout. Nothing is written under it.
export const LIVE_ROOTS = ['/home/raven/live_sillytavern_repo', '/home/raven/story_suite/suite'];

/** Checks the replica URL is a local replica on port 8001 or 8002. */
export function checkReplicaUrl(url) {
  let parsed;
  try { parsed = new URL(url); } catch { return { ok: false, error: `not a URL: ${url}` }; }
  if (parsed.protocol !== 'http:') return { ok: false, error: `the replica URL must be http, not ${parsed.protocol}` };
  if (!['127.0.0.1', 'localhost'].includes(parsed.hostname)) return { ok: false, error: `the replica must be on this machine, not ${parsed.hostname}` };
  const port = Number(parsed.port);
  if (!REPLICA_PORTS.includes(port)) return { ok: false, error: `port ${parsed.port || '(none)'} is not a replica port; use 8001 or 8002 (8000 is the owner's)` };
  return { ok: true, origin: parsed.origin };
}

/** Checks the output folder is not the live folder or anything inside it. */
export function checkOutFolder(out, liveRoots = LIVE_ROOTS) {
  const abs = path.resolve(out);
  const hit = liveRoots.find(root => abs === root || abs.startsWith(root + path.sep));
  if (hit) return { ok: false, error: `${abs} is inside the live folder ${hit}; write the shots elsewhere` };
  return { ok: true, path: abs };
}
