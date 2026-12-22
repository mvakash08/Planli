import test from 'node:test';
import assert from 'node:assert/strict';
import { serializeBackup, parseAndNormalizeBackup } from '../src/lib/backup.js';
import sendLoginEmailHandler from '../api/send-login-email.js';
import contactHandler from '../api/contact.js';

test('serializeBackup converts Firestore-like timestamps and preserves plan fields', () => {
  const payload = serializeBackup([
    {
      id: 'plan-1',
      name: 'Striver 180',
      sheetType: 'striver180',
      startDate: '2026-11-30',
      availability: { mon: 120, tue: 120, wed: 120, thu: 120, fri: 120, sat: 120, sun: 120 },
      pausedDates: ['2026-12-05'],
      completedTaskIds: [35015022, 't2'],
      revisionTaskIds: [35015023, 't2'],
      completedAt: { '35015022': '2026-11-30' },
      notes: { t1: 'Two pointers' },
      updatedAt: { toDate: () => new Date('2026-11-30T10:00:00.000Z') },
    },
  ]);

  assert.equal(payload.app, 'Planli');
  assert.equal(payload.version, 1);
  assert.equal(payload.plans.length, 1);
  assert.equal(payload.plans[0].updatedAt, '2026-11-30T10:00:00.000Z');
  assert.deepEqual(payload.plans[0].completedTaskIds, [35015022, 't2']);
  assert.deepEqual(payload.plans[0].revisionTaskIds, [35015023, 't2']);
  assert.deepEqual(payload.plans[0].completedAt, { '35015022': '2026-11-30' });
  assert.deepEqual(payload.plans[0].notes, { t1: 'Two pointers' });
});

test('parseAndNormalizeBackup round-trips exported numeric taskIds and sanitizes fields', () => {
  const exported = serializeBackup([
    {
      id: 'bad/id',
      name: '  My A-Z Plan  ',
      sheetType: 'striverA2Z',
      startDate: '2026-11-30',
      availability: { mon: 90, tue: 90, wed: 90, thu: 90, fri: 90, sat: 60, sun: 60 },
      completedTaskIds: [38434216, '38434217', 'a1'],
      revisionTaskIds: [38434216],
      completedAt: { '38434216': '2026-11-30', badKey: 'invalid-date' },
    },
  ]);

  const imported = parseAndNormalizeBackup(JSON.stringify(exported));
  assert.equal(imported.length, 1);
  assert.equal(imported[0].id, 'bad-id');
  assert.equal(imported[0].name, 'My A-Z Plan');
  assert.equal(imported[0].sheetType, 'striverA2Z');
  assert.deepEqual(imported[0].completedTaskIds, [38434216, 38434217, 'a1']);
  assert.deepEqual(imported[0].revisionTaskIds, [38434216]);
  assert.deepEqual(imported[0].completedAt, { '38434216': '2026-11-30' });
  assert.deepEqual(imported[0].pausedDates, []);
  assert.equal(imported[0].availability.mon, 90);
});

test('parseAndNormalizeBackup rejects invalid JSON, empty plans, or missing fields', () => {
  assert.throws(() => parseAndNormalizeBackup('{not-json'), /Invalid JSON/);
  assert.throws(() => parseAndNormalizeBackup(JSON.stringify({ plans: [] })), /no plans/);
  assert.throws(() => parseAndNormalizeBackup(JSON.stringify({ wrong: [] })), /plans array/);
  assert.throws(
    () => parseAndNormalizeBackup(JSON.stringify({ plans: [{ name: 'Bad', availability: {} }] })),
    /completedTaskIds/
  );
});

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
    end() { return this; },
  };
  return res;
}

test('send-login-email skips synthetic @planli.app emails and reports unconfigured gracefully', async () => {
  const res1 = createMockRes();
  await sendLoginEmailHandler({ method: 'POST', body: { email: 'akash@planli.app', name: 'Akash' } }, res1);
  assert.equal(res1.statusCode, 200);
  assert.equal(res1.body.skipped, true);

  const res2 = createMockRes();
  await sendLoginEmailHandler({ method: 'POST', body: { email: 'user@gmail.com', name: 'Akash' } }, res2);
  assert.equal(res2.statusCode, 200);
  assert.equal(res2.body.configured, false);
});

test('contact API validates required fields and handles unconfigured mail relay gracefully', async () => {
  const badRes = createMockRes();
  await contactHandler({ method: 'POST', body: { name: 'Akash', email: '' } }, badRes);
  assert.equal(badRes.statusCode, 400);

  const okRes = createMockRes();
  await contactHandler(
    { method: 'POST', body: { name: 'Tester', email: 'test@example.com', category: 'General', message: 'Great app!' } },
    okRes
  );
  assert.equal(okRes.statusCode, 200);
  assert.equal(okRes.body.configured, false);
});
