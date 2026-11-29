import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import workerEntry, { createD1Adapter } from '../packages/worker/src/index.mjs';

// Realistic Cloudflare D1 binding shim backed by node:sqlite
function createMockD1Binding() {
  const sqlite = new DatabaseSync(':memory:');
  return {
    close: () => sqlite.close(),
    prepare(sql) {
      let bound = [];
      const stmt = {
        bind(...params) {
          bound = params;
          return stmt;
        },
        async all() {
          const ps = sqlite.prepare(sql);
          const results = bound.length > 0 ? ps.all(...bound) : ps.all();
          return { results, success: true };
        },
        async first() {
          const ps = sqlite.prepare(sql);
          return (bound.length > 0 ? ps.get(...bound) : ps.get()) ?? null;
        },
        async run() {
          const ps = sqlite.prepare(sql);
          const info = bound.length > 0 ? ps.run(...bound) : ps.run();
          return { success: true, meta: { changes: info.changes } };
        },
      };
      return stmt;
    },
  };
}

test('Cloudflare Worker D1 adapter runs full schema, member creation, sync, and board queries identically', async () => {
  const mockD1 = createMockD1Binding();
  try {
    const env = {
      DB: mockD1,
      AGY_FAMILY_ADMIN_KEY: 'worker-admin-secret',
      BOARD_TITLE: 'Worker Test Family',
    };

    const healthRes = await workerEntry.fetch(new Request('https://demo.workers.dev/health'), env);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.runtime, 'cloudflare-workers');

    const createRes = await workerEntry.fetch(
      new Request('https://demo.workers.dev/api/admin/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'worker-admin-secret' },
        body: JSON.stringify({ name: 'WorkerMember', color: '#34d399', dailyCapUsd: 12 }),
      }),
      env,
    );
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.ok(created.inviteUri.startsWith('agyfam://join?d='));

    const syncRes = await workerEntry.fetch(
      new Request('https://demo.workers.dev/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${created.token}` },
        body: JSON.stringify({
          deviceId: 'cf_dev_1',
          client: { kind: 'extension', version: '0.1.0' },
          buckets: [
            {
              hourMs: Math.floor(Date.now() / 3_600_000) * 3_600_000,
              source: 'desktop',
              model: 'Claude Sonnet 4.6',
              inputTokens: 500_000,
              outputTokens: 50_000,
              cacheReadTokens: 0,
              steps: 4,
            },
          ],
        }),
      }),
      env,
    );
    const synced = await syncRes.json();
    assert.equal(synced.ok, true);
    assert.equal(synced.member.dailyUsedUsd, 2.25);

    const boardRes = await workerEntry.fetch(new Request('https://demo.workers.dev/api/board?period=today'), env);
    const board = await boardRes.json();
    assert.equal(board.boardTitle, 'Worker Test Family');
    assert.equal(board.summary.totalUsd, 2.25);
    assert.equal(board.members.length, 1);

    assert.throws(() => createD1Adapter(null));
  } finally {
    mockD1.close();
  }
});
