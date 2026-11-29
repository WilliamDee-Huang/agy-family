// Cloudflare Workers + D1 entrypoint for agy-family.
// Zero npm runtime dependencies — runs on Cloudflare's free tier.

import { createApp } from '../../server-core/src/index.mjs';

export function createD1Adapter(d1) {
  if (!d1 || typeof d1.prepare !== 'function') {
    throw new Error('Cloudflare D1 binding "DB" is missing. Check wrangler.toml.');
  }
  return {
    async all(sql, params = []) {
      const stmt = params.length > 0 ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      const res = await stmt.all();
      return Array.isArray(res?.results) ? res.results : [];
    },
    async get(sql, params = []) {
      const stmt = params.length > 0 ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      const row = await stmt.first();
      return row ?? null;
    },
    async run(sql, params = []) {
      const stmt = params.length > 0 ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      return stmt.run();
    },
  };
}

export default {
  async fetch(request, env) {
    const db = createD1Adapter(env.DB);
    const envDefaults = {};
    if (env.BOARD_TITLE) envDefaults.boardTitle = env.BOARD_TITLE;
    if (env.BOARD_VIEW_KEY) envDefaults.boardViewKey = env.BOARD_VIEW_KEY;
    if (env.DEFAULT_DAILY_CAP_USD) envDefaults.defaultDailyCapUsd = Number(env.DEFAULT_DAILY_CAP_USD);
    if (env.DEFAULT_WEEKLY_CAP_USD) envDefaults.defaultWeeklyCapUsd = Number(env.DEFAULT_WEEKLY_CAP_USD);
    if (env.DEFAULT_CYCLE_CAP_USD) envDefaults.defaultCycleCapUsd = Number(env.DEFAULT_CYCLE_CAP_USD);

    const app = createApp({
      db,
      adminKey: String(env.AGY_FAMILY_ADMIN_KEY || '').trim(),
      publicBaseUrl: String(env.PUBLIC_BASE_URL || '').trim(),
      envDefaults,
      runtime: 'cloudflare-workers',
      autoMigrate: true,
    });
    return app(request);
  },
};
