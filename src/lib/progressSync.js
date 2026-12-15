// Match LeetCode & TakeUForward (TUF) solved progress against Planli roadmap questions

export function extractLeetCodeSlug(urlOrSlug) {
  const raw = String(urlOrSlug || '').trim().toLowerCase();
  if (!raw) return '';
  const match = raw.match(/leetcode\.com\/problems\/([a-z0-9-]+)/i);
  if (match) return match[1].toLowerCase();
  if (raw.includes('takeuforward.org')) return '';
  return raw.replace(/^\/+|\/+$/g, '');
}

export function extractTufSlug(urlOrSlug) {
  const raw = String(urlOrSlug || '').trim().toLowerCase();
  if (!raw) return '';
  const cleaned = raw.replace(/^https?:\/\/[^/]+/, '').split('?')[0].split('#')[0];
  const segments = cleaned.split('/').filter(Boolean);
  return segments.length ? segments[segments.length - 1] : '';
}

export function normalizeTitle(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/['"`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function slugifyTitle(title) {
  return normalizeTitle(title).replace(/\s+/g, '-');
}

export function normalizeSyncPayload(rawInput) {
  if (!rawInput || typeof rawInput !== 'object') {
    return {
      leetcode: { username: '', slugs: [], titles: [], capturedAt: null },
      tuf: { username: '', slugs: [], titles: [], contentIds: [], taskIds: [], capturedAt: null },
    };
  }

  const lcRaw = rawInput.leetcode || {};
  const tufRaw = rawInput.tuf || {};

  const lcSlugs = new Set(
    [
      ...(Array.isArray(lcRaw.slugs) ? lcRaw.slugs : []),
      ...(Array.isArray(rawInput.leetcodeSlugs) ? rawInput.leetcodeSlugs : []),
    ]
      .map(extractLeetCodeSlug)
      .filter(Boolean),
  );

  const lcTitles = new Set(
    [
      ...(Array.isArray(lcRaw.titles) ? lcRaw.titles : []),
      ...(Array.isArray(rawInput.leetcodeTitles) ? rawInput.leetcodeTitles : []),
    ]
      .map(normalizeTitle)
      .filter(Boolean),
  );

  const tufSlugs = new Set(
    [
      ...(Array.isArray(tufRaw.slugs) ? tufRaw.slugs : []),
      ...(Array.isArray(rawInput.tufSlugs) ? rawInput.tufSlugs : []),
    ]
      .map(extractTufSlug)
      .filter(Boolean),
  );

  const tufTitles = new Set(
    [
      ...(Array.isArray(tufRaw.titles) ? tufRaw.titles : []),
      ...(Array.isArray(rawInput.tufTitles) ? rawInput.tufTitles : []),
    ]
      .map(normalizeTitle)
      .filter(Boolean),
  );

  const tufContentIds = new Set(
    [
      ...(Array.isArray(tufRaw.contentIds) ? tufRaw.contentIds : []),
      ...(Array.isArray(rawInput.tufContentIds) ? rawInput.tufContentIds : []),
    ]
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id) && id > 0),
  );

  const tufTaskIds = new Set(
    [
      ...(Array.isArray(tufRaw.taskIds) ? tufRaw.taskIds : []),
      ...(Array.isArray(rawInput.tufTaskIds) ? rawInput.tufTaskIds : []),
    ]
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id) && id > 0),
  );

  return {
    leetcode: {
      username: String(lcRaw.username || rawInput.leetcodeUsername || '').trim(),
      slugs: Array.from(lcSlugs),
      titles: Array.from(lcTitles),
      capturedAt: lcRaw.capturedAt || null,
    },
    tuf: {
      username: String(tufRaw.username || rawInput.tufUsername || '').trim(),
      slugs: Array.from(tufSlugs),
      titles: Array.from(tufTitles),
      contentIds: Array.from(tufContentIds),
      taskIds: Array.from(tufTaskIds),
      capturedAt: tufRaw.capturedAt || null,
    },
  };
}

export function matchExternalProgress({
  questions = [],
  existingCompletedIds = [],
  payload,
}) {
  const normalized = normalizeSyncPayload(payload);
  const completedSet = new Set((existingCompletedIds || []).map((id) => Number(id)));

  const lcSlugSet = new Set(normalized.leetcode.slugs);
  const lcTitleSet = new Set(normalized.leetcode.titles);
  const tufSlugSet = new Set(normalized.tuf.slugs);
  const tufTitleSet = new Set(normalized.tuf.titles);
  const tufContentIdSet = new Set(normalized.tuf.contentIds);
  const tufTaskIdSet = new Set(normalized.tuf.taskIds);

  const matchedQuestions = [];
  const newlyMatchedQuestions = [];
  let alreadyCompletedCount = 0;

  for (const q of questions) {
    if (!q || typeof q.taskId !== 'number') continue;

    let matchSource = null;
    const qLcSlug = extractLeetCodeSlug(q.leetcodeUrl);
    const qTufSlug = extractTufSlug(q.slug);
    const qTitle = normalizeTitle(q.title);
    const qSlugTitle = slugifyTitle(q.title);
    const qContentId = Number(q.contentId);

    if (tufTaskIdSet.has(q.taskId)) {
      matchSource = 'TUF';
    } else if (qLcSlug && lcSlugSet.has(qLcSlug)) {
      matchSource = 'LeetCode';
    } else if (Number.isFinite(qContentId) && tufContentIdSet.has(qContentId)) {
      matchSource = 'TUF';
    } else if ((qTufSlug && tufSlugSet.has(qTufSlug)) || (qSlugTitle && tufSlugSet.has(qSlugTitle))) {
      matchSource = 'TUF';
    } else if (qTitle && lcTitleSet.has(qTitle)) {
      matchSource = 'LeetCode';
    } else if (qTitle && tufTitleSet.has(qTitle)) {
      matchSource = 'TUF';
    }

    if (!matchSource) continue;

    matchedQuestions.push({ taskId: q.taskId, title: q.title, source: matchSource });
    if (completedSet.has(q.taskId)) {
      alreadyCompletedCount++;
    } else {
      newlyMatchedQuestions.push({ taskId: q.taskId, title: q.title, source: matchSource });
    }
  }

  return {
    leetcodeStoredCount: lcSlugSet.size || lcTitleSet.size,
    tufStoredCount: Math.max(tufSlugSet.size, tufTitleSet.size, tufContentIdSet.size, tufTaskIdSet.size),
    matchedCount: matchedQuestions.length,
    alreadyCompletedCount,
    newlyMatchedCount: newlyMatchedQuestions.length,
    newlyMatchedIds: newlyMatchedQuestions.map((item) => item.taskId),
    newlyMatchedQuestions,
  };
}

export function getSyncedTaskIdSet(plan) {
  const synced = new Set((plan?.syncedTaskIds || []).map((id) => Number(id)).filter(Number.isFinite));
  const completedAt = plan?.completedAt || {};
  for (const [key, val] of Object.entries(completedAt)) {
    if (val === 'synced') {
      const num = Number(key);
      if (Number.isFinite(num)) synced.add(num);
    }
  }
  return synced;
}

export function getSyncedCountForPlan(plan) {
  if (!plan) return 0;
  const completedSet = new Set(plan.completedTaskIds || []);
  let count = 0;
  for (const id of getSyncedTaskIdSet(plan)) {
    if (completedSet.has(id)) count++;
  }
  return count;
}

function cleanExternalHandle(raw, ignoredList = []) {
  const clean = String(raw || '').trim().replace(/^@/, '');
  if (!clean) return '';
  if (ignoredList.some((x) => x.toLowerCase() === clean.toLowerCase())) return '';
  return clean.slice(0, 80);
}

export function mergeExternalHandles(plan, payload) {
  if (!plan || !payload) return { plan, changed: false };
  const prev = plan.externalHandles || {};
  const nextLc =
    cleanExternalHandle(payload?.leetcode?.username || payload?.leetcodeUsername, ['session-user', 'LeetCode Account']) ||
    prev.leetcodeUsername ||
    '';
  const nextTuf =
    cleanExternalHandle(payload?.tuf?.username || payload?.tufUsername, ['TUF Account']) ||
    prev.tufUsername ||
    '';

  const changed =
    nextLc !== (prev.leetcodeUsername || '') ||
    nextTuf !== (prev.tufUsername || '');

  if (!changed) return { plan, changed: false };

  return {
    changed: true,
    plan: {
      ...plan,
      externalHandles: {
        ...prev,
        ...(nextLc ? { leetcodeUsername: nextLc } : {}),
        ...(nextTuf ? { tufUsername: nextTuf } : {}),
        lastCapturedAt: new Date().toISOString(),
      },
    },
  };
}

export function applySyncedIdsToPlan(plan, newlyMatchedIds = [], payload = null) {
  if (!plan) return { plan, addedCount: 0 };
  const existingCompleted = new Set(plan.completedTaskIds || []);
  const nextCompleted = [...(plan.completedTaskIds || [])];
  const nextSynced = new Set(plan.syncedTaskIds || []);
  const nextCompletedAt = { ...(plan.completedAt || {}) };
  let addedCount = 0;

  for (const id of newlyMatchedIds) {
    if (!existingCompleted.has(id)) {
      existingCompleted.add(id);
      nextCompleted.push(id);
      nextSynced.add(id);
      if (!nextCompletedAt[String(id)]) {
        nextCompletedAt[String(id)] = 'synced';
      }
      addedCount++;
    }
  }

  const withHandles = payload ? mergeExternalHandles(plan, payload).plan : plan;
  const nextHandles = withHandles.externalHandles
    ? { ...withHandles.externalHandles, lastSyncedAt: new Date().toISOString() }
    : undefined;

  return {
    addedCount,
    plan: {
      ...withHandles,
      completedTaskIds: nextCompleted,
      syncedTaskIds: Array.from(nextSynced),
      completedAt: nextCompletedAt,
      ...(nextHandles ? { externalHandles: nextHandles } : {}),
    },
  };
}

export function revertSyncedIdsFromPlan(plan) {
  if (!plan) return { plan, removedCount: 0 };
  const syncedSet = getSyncedTaskIdSet(plan);
  if (syncedSet.size === 0) return { plan, removedCount: 0 };

  const prevCompleted = plan.completedTaskIds || [];
  const nextCompleted = prevCompleted.filter((id) => !syncedSet.has(Number(id)));
  const removedCount = prevCompleted.length - nextCompleted.length;

  const nextCompletedAt = { ...(plan.completedAt || {}) };
  for (const id of syncedSet) {
    if (nextCompletedAt[String(id)] === 'synced') {
      delete nextCompletedAt[String(id)];
    }
  }

  return {
    removedCount,
    plan: {
      ...plan,
      completedTaskIds: nextCompleted,
      syncedTaskIds: [],
      completedAt: nextCompletedAt,
    },
  };
}
