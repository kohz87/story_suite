// The Models page's commands for the port: storing a role's connection, the Calls group's settings and the one tiny test call.

import { ROLE_SETTING } from '../../core/model-call/connection-for.js';
import { normalizeScannerMaxOutputTokens } from '../../modules/people/calls/scanner-routing-parts/shared-limits.js';
import { KIND_CHOICES } from '../../modules/assist/safety.js';

const FALLBACK = 'story-block.extractor';

// (a thinking model needs room and time to think first: with 8 tokens it "ended after thinking without content")
const TEST_MS = 30000;
const roleOf = key => String(key ?? '').split('.')[1];

/**
 * `settings.set` with key `models.<role>` stores the role's profile name (Story has none); `settings.action` with key `models.test` and
 * `value` = the role makes one tiny call on that role's connection → { ok: true, seconds } or { ok: false, message }.
 * `settings.set` with key `calls.queue`, `calls.keepBlocks`, `calls.kinds` (the chip labels), `calls.repair`, `calls.tracker`, `calls.trackerItems`, `calls.fallback` or `calls.maxOutput` (NPC State's `scannerMaxOutputTokens`: 0, or 128 to 15000, cut as the engine cuts it) stores that Calls row. Any other command is not the Models page's: returns null. Stores go through `writes` (the host's settings and features stores; the public sdk has no setter).
 */
export async function modelsCommand(sdk, type, payload, now = Date.now, writes = null) {
  const key = String(payload?.key ?? '');
  if (type === 'settings.set' && key.startsWith('models.')) {
    const role = roleOf(key);
    if (!Object.hasOwn(ROLE_SETTING, role)) return { ok: false, code: 'FAILED', message: 'That connection cannot be changed here.' };
    const stored = writes?.settings?.set?.(null, ROLE_SETTING[role], payload.value);
    return stored === undefined ? { ok: false, code: 'FAILED', message: 'That connection was not saved.' } : { ok: true, value: stored };
  }
  if (type === 'settings.set' && key.startsWith('calls.')) {
    const value = payload.value;
    const stored = key === 'calls.queue' ? writes?.settings?.set?.(null, 'callQueue', value === true)
      : key === 'calls.kinds' && Array.isArray(value) ? writes?.settings?.set?.('story-block', 'assistExtractorKinds', KIND_CHOICES.filter(k => value.includes(k.label)).map(k => k.value).join(', '))
      : key === 'calls.keepBlocks' ? writes?.settings?.set?.(null, 'keepRecentBlocks', value === true)
      : key === 'calls.tracker' ? writes?.settings?.set?.(null, 'trackerOn', value === true)
      : key === 'calls.trackerItems' ? writes?.settings?.set?.(null, 'trackerItems', value === true)
      : key === 'calls.repair' ? writes?.settings?.set?.('story-block', 'assistRepair', value === true)
      : key === 'calls.maxOutput' ? (Number.isFinite(Number(value)) && value !== '' && value !== null ? writes?.settings?.set?.('npc-state-delta', 'scannerMaxOutputTokens', normalizeScannerMaxOutputTokens(value)) : undefined)
      : key === 'calls.fallback' ? writes?.features?.set?.(FALLBACK, value === true)
      : undefined;
    return stored === undefined ? { ok: false, code: 'FAILED', message: 'That setting was not saved.' } : { ok: true, value: stored };
  }
  if (type === 'settings.action' && key === 'models.test') {
    const role = String(payload?.value ?? '');
    if (typeof sdk?.callModel !== 'function') return { ok: false, message: 'The engine cannot make a call.' };
    const started = now();
    const answer = await sdk.callModel({ role, prompt: 'Reply with the single word: ok', maxTokens: 2048, module: 'models-test', timeoutMs: TEST_MS });
    return answer?.ok ? { ok: true, seconds: Math.max(0.1, Math.round((now() - started) / 100) / 10) } : { ok: false, message: String(answer?.message || 'no answer came back') };
  }
  return null;
}
