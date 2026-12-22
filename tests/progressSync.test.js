import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  extractLeetCodeSlug,
  extractTufSlug,
  matchExternalProgress,
  normalizeSyncPayload,
  slugifyTitle,
} from '../src/lib/progressSync.js';

const striver180 = JSON.parse(
  fs.readFileSync(new URL('../src/data/striver180.json', import.meta.url), 'utf8'),
);

test('extractLeetCodeSlug, extractTufSlug, and slugifyTitle normalize identifiers cleanly', () => {
  assert.equal(
    extractLeetCodeSlug('https://leetcode.com/problems/majority-element/description/'),
    'majority-element',
  );
  assert.equal(extractLeetCodeSlug('Two-Sum'), 'two-sum');
  assert.equal(extractLeetCodeSlug('https://takeuforward.org/data-structure/two-sum/'), '');
  assert.equal(
    extractTufSlug('https://takeuforward.org/data-structure/majority-element-i/'),
    'majority-element-i',
  );
  assert.equal(slugifyTitle("Kadane's Algorithm (Max Subarray)"), 'kadanes-algorithm');
});

test('matchExternalProgress matches LeetCode slugs, TUF taskIds/slugs and excludes already completed tasks', () => {
  const firstQ = striver180.questions[0];
  const secondQ = striver180.questions[1];
  const thirdQ = striver180.questions[2];

  const payload = normalizeSyncPayload({
    leetcode: {
      username: 'akash',
      slugs: ['majority-element'],
      titles: [],
    },
    tuf: {
      username: 'TUF',
      slugs: [secondQ.slug],
      titles: [],
      contentIds: [],
      taskIds: [thirdQ.taskId],
    },
  });

  const result = matchExternalProgress({
    questions: striver180.questions,
    existingCompletedIds: [firstQ.taskId],
    payload,
  });

  assert.equal(result.matchedCount >= 3, true);
  assert.equal(result.alreadyCompletedCount, 1);
  assert.equal(result.newlyMatchedIds.includes(firstQ.taskId), false);
  assert.equal(result.newlyMatchedIds.includes(secondQ.taskId), true);
  assert.equal(result.newlyMatchedIds.includes(thirdQ.taskId), true);
});

import {
  applySyncedIdsToPlan,
  getSyncedCountForPlan,
  revertSyncedIdsFromPlan,
} from '../src/lib/progressSync.js';

test('applySyncedIdsToPlan and revertSyncedIdsFromPlan restore exact pre-sync progress without removing manual tasks', () => {
  const initialPlan = {
    id: 'p1',
    name: 'Striver 180',
    completedTaskIds: [35015022],
    completedAt: { '35015022': '2026-12-10' },
  };

  // Applying synced IDs preserves manual task 35015022 & date, adds 35015023 & 35015024
  const { plan: afterSync, addedCount } = applySyncedIdsToPlan(initialPlan, [35015022, 35015023, 35015024]);
  assert.equal(addedCount, 2);
  assert.deepEqual(afterSync.completedTaskIds, [35015022, 35015023, 35015024]);
  assert.deepEqual(afterSync.syncedTaskIds, [35015023, 35015024]);
  assert.equal(afterSync.completedAt['35015022'], '2026-12-10');
  assert.equal(afterSync.completedAt['35015023'], 'synced');
  assert.equal(getSyncedCountForPlan(afterSync), 2);

  // User manually completes another problem after sync
  afterSync.completedTaskIds.push(35015025);
  afterSync.completedAt['35015025'] = '2026-12-15';

  // Unsync removes ONLY synced tasks, leaving both manual pre-sync and manual post-sync items intact
  const { plan: afterUnsync, removedCount } = revertSyncedIdsFromPlan(afterSync);
  assert.equal(removedCount, 2);
  assert.deepEqual(afterUnsync.completedTaskIds, [35015022, 35015025]);
  assert.deepEqual(afterUnsync.syncedTaskIds, []);
  assert.equal(afterUnsync.completedAt['35015022'], '2026-12-10');
  assert.equal(afterUnsync.completedAt['35015025'], '2026-12-15');
  assert.equal(afterUnsync.completedAt['35015023'], undefined);
  assert.equal(getSyncedCountForPlan(afterUnsync), 0);
});

import leetcodeProgressHandler from '../api/leetcode-progress.js';

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: '',
    setHeader(name, val) {
      headers[name] = val;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = JSON.stringify(payload);
      return this;
    },
    end(chunk = '') {
      if (chunk) this.body += chunk;
      return this;
    },
    parsed() {
      return this.body ? JSON.parse(this.body) : null;
    },
  };
}

test('leetcode-progress API handles OPTIONS and rejects invalid usernames cleanly', async () => {
  const optRes = createMockRes();
  await leetcodeProgressHandler({ method: 'OPTIONS', headers: {} }, optRes);
  assert.equal(optRes.statusCode, 200);

  const badRes = createMockRes();
  await leetcodeProgressHandler(
    { method: 'POST', headers: {}, body: { username: 'bad user!@#' } },
    badRes,
  );
  assert.equal(badRes.statusCode, 400);
  assert.equal(badRes.parsed().success, false);
});

import { mergeExternalHandles } from '../src/lib/progressSync.js';

test('mergeExternalHandles and applySyncedIdsToPlan record LeetCode & TUF handles without overwriting existing ones', () => {
  const basePlan = { id: 'p1', name: 'Striver 180', completedTaskIds: [], completedAt: {} };
  const firstCapture = mergeExternalHandles(basePlan, {
    leetcode: { username: '@M_VenkataAkash' },
    tuf: { username: 'TUF Account' }, // generic placeholder ignored
  });
  assert.equal(firstCapture.changed, true);
  assert.equal(firstCapture.plan.externalHandles.leetcodeUsername, 'M_VenkataAkash');
  assert.equal(firstCapture.plan.externalHandles.tufUsername, undefined);

  const synced = applySyncedIdsToPlan(firstCapture.plan, [35015022], {
    leetcode: { username: 'session-user' }, // placeholder does not wipe out M_VenkataAkash
    tuf: { username: 'akash_tuf' },
  });
  assert.equal(synced.plan.externalHandles.leetcodeUsername, 'M_VenkataAkash');
  assert.equal(synced.plan.externalHandles.tufUsername, 'akash_tuf');
  assert.ok(synced.plan.externalHandles.lastSyncedAt);
});
