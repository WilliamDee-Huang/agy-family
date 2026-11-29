// Public reference API rates in USD per 1,000,000 tokens.
// Used solely to normalize different model tiers (e.g. Opus/Neon vs Flash) onto a fair comparable scale.

export const BUILTIN_RATES = Object.freeze([
  Object.freeze({ id: 'claude-opus-4-6', pattern: /opus/i, label: 'Claude Opus', input: 5.0, output: 25.0, cacheRead: 0.5, cacheWrite: 6.25 }),
  Object.freeze({ id: 'claude-sonnet-4-6', pattern: /sonnet/i, label: 'Claude Sonnet', input: 3.0, output: 15.0, cacheRead: 0.3, cacheWrite: 3.75 }),
  Object.freeze({ id: 'claude-haiku-4-5', pattern: /haiku/i, label: 'Claude Haiku', input: 1.0, output: 5.0, cacheRead: 0.1, cacheWrite: 1.25 }),
  Object.freeze({ id: 'gemini-4-neon', pattern: /neon/i, label: 'Gemini 4 Neon', input: 3.0, output: 15.0, cacheRead: 0.15, cacheWrite: 3.0 }),
  Object.freeze({ id: 'gemini-4-carbon', pattern: /carbon/i, label: 'Gemini 4 Carbon', input: 2.0, output: 10.0, cacheRead: 0.1, cacheWrite: 2.0 }),
  Object.freeze({ id: 'gemini-4-argon', pattern: /argon/i, label: 'Gemini 4 Argon', input: 2.0, output: 10.0, cacheRead: 0.1, cacheWrite: 2.0 }),
  Object.freeze({ id: 'gemini-4-hydrogen', pattern: /hydrogen/i, label: 'Gemini 4 Hydrogen', input: 1.5, output: 7.5, cacheRead: 0.075, cacheWrite: 1.5 }),
  Object.freeze({ id: 'gemini-3.8-flash', pattern: /3\.8.*flash/i, label: 'Gemini 3.8 Flash', input: 0.75, output: 3.75, cacheRead: 0.075, cacheWrite: 0.75 }),
  Object.freeze({ id: 'gemini-2.5-pro', pattern: /pro/i, label: 'Gemini Pro', input: 1.25, output: 10.0, cacheRead: 0.125, cacheWrite: 1.25 }),
  Object.freeze({ id: 'gemini-2.5-flash', pattern: /flash/i, label: 'Gemini Flash', input: 0.3, output: 2.5, cacheRead: 0.03, cacheWrite: 0.3 }),
]);

export function lookupRates(modelName) {
  const raw = String(modelName || '').trim();
  if (!raw) return null;
  for (const rate of BUILTIN_RATES) {
    if (rate.pattern.test(raw)) return rate;
  }
  return null;
}

export function estimateUsageUsd({ model, input = 0, output = 0, cacheRead = 0, cacheWrite = 0 }) {
  const rates = lookupRates(model);
  if (!rates) return 0;
  const usd =
    (Math.max(0, Number(input) || 0) * rates.input +
      Math.max(0, Number(output) || 0) * rates.output +
      Math.max(0, Number(cacheRead) || 0) * rates.cacheRead +
      Math.max(0, Number(cacheWrite) || 0) * rates.cacheWrite) /
    1_000_000;
  return Math.round(usd * 10_000) / 10_000;
}
