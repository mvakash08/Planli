const STORAGE_KEY = 'planliSyncData';
const TUF_NET_KEY = 'planliTufNetCache';
const TUF_API_BASE = 'https://backend-go.takeuforward.org/api';

const PLANLI_TAB_PATTERNS = [
  'http://localhost/*',
  'http://127.0.0.1/*',
  'https://planli-study.web.app/*',
  'https://planli-39e77.web.app/*',
  'https://planli-web.vercel.app/*',
];

const activeLoginWatchers = new Map();

// Inject content scripts immediately into any already-open Planli / TUF tabs when extension installs or reloads
chrome.runtime.onInstalled.addListener(async () => {
  try {
    const planliTabs = await chrome.tabs.query({ url: PLANLI_TAB_PATTERNS });
    for (const tab of planliTabs) {
      chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content-planli.js'] }).catch(() => {});
    }
    const tufTabs = await chrome.tabs.query({ url: ['https://takeuforward.org/*', 'https://*.takeuforward.org/*'] });
    for (const tab of tufTabs) {
      chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content-tuf-main.js'], world: 'MAIN' }).catch(() => {});
      chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content-tuf-bridge.js'] }).catch(() => {});
    }
  } catch {}
});

function emitEvent(tabId, requestId, event) {
  if (tabId) {
    chrome.tabs.sendMessage(tabId, { type: 'PLANLI_EXTRACT_EVENT', requestId, event }).catch(() => {});
  }
  chrome.runtime.sendMessage({ type: 'PLANLI_EXTRACT_EVENT', requestId, event }).catch(() => {});
  if (event?.status === 'done' && !tabId) {
    chrome.tabs.query({ url: PLANLI_TAB_PATTERNS }, (tabs) => {
      for (const t of tabs || []) {
        chrome.tabs.sendMessage(t.id, { type: 'PLANLI_EXTRACT_EVENT', requestId, event }).catch(() => {});
      }
    });
  }
}

async function getStoredData() {
  const res = await chrome.storage.local.get([STORAGE_KEY]);
  return (
    res?.[STORAGE_KEY] || {
      leetcode: { username: '', slugs: [], titles: [], capturedAt: null },
      tuf: { username: '', slugs: [], titles: [], contentIds: [], taskIds: [], capturedAt: null },
    }
  );
}

async function saveStoredData(next) {
  await chrome.storage.local.set({ [STORAGE_KEY]: next });
}

function clearLoginWatcher(key) {
  const existing = activeLoginWatchers.get(key);
  if (existing) {
    if (existing.onUpdated) chrome.tabs.onUpdated.removeListener(existing.onUpdated);
    if (existing.interval) clearInterval(existing.interval);
    if (existing.timeout) clearTimeout(existing.timeout);
    activeLoginWatchers.delete(key);
  }
}

function waitForTabComplete(tabId, timeoutMs = 20000) {
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        chrome.tabs.onUpdated.removeListener(onUpdated);
        resolve(false);
      }
    }, timeoutMs);

    function onUpdated(updatedId, info) {
      if (updatedId === tabId && info.status === 'complete' && !done) {
        done = true;
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(onUpdated);
        resolve(true);
      }
    }

    chrome.tabs.get(tabId, (tab) => {
      if (chrome.runtime.lastError || !tab) {
        if (!done) {
          done = true;
          clearTimeout(timer);
          chrome.tabs.onUpdated.removeListener(onUpdated);
          resolve(false);
        }
        return;
      }
      if (tab.status === 'complete') {
        done = true;
        clearTimeout(timer);
        resolve(true);
      } else {
        chrome.tabs.onUpdated.addListener(onUpdated);
      }
    });
  });
}

function focusPlanliTab(tabId) {
  if (!tabId) return;
  chrome.tabs.update(tabId, { active: true }).catch(() => {});
}

// ── LEETCODE ───────────────────────────────────────────────────────────────────

async function checkLeetCodeSession() {
  try {
    const res = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{ userStatus { username isSignedIn } }' }),
    });
    if (!res.ok) return { isSignedIn: false, username: '' };
    const json = await res.json();
    const st = json?.data?.userStatus;
    return {
      isSignedIn: Boolean(st?.isSignedIn),
      username: st?.username || '',
    };
  } catch {
    return { isSignedIn: false, username: '' };
  }
}

async function fetchLeetCodeSessionProblems(usernameHint = '') {
  const allRes = await fetch('https://leetcode.com/api/problems/all/', { credentials: 'include' });
  if (!allRes.ok) throw new Error('Could not fetch solved LeetCode problems.');
  const allData = await allRes.json();
  const solvedPairs = (allData?.stat_status_pairs || []).filter((pair) => pair.status === 'ac');
  const slugs = [];
  const titles = [];
  for (const pair of solvedPairs) {
    const slug = pair?.stat?.question__title_slug;
    const title = pair?.stat?.question__title;
    if (slug) slugs.push(slug.toLowerCase());
    if (title) titles.push(title);
  }
  return {
    username: usernameHint || allData?.user_name || 'LeetCode Account',
    slugs: Array.from(new Set(slugs)),
    titles: Array.from(new Set(titles)),
  };
}

async function fetchLeetCodePublicUsername(username) {
  const res = await fetch('https://leetcode.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: `query recentAcSubmissions($username: String!, $limit: Int!) {
        matchedUser(username: $username) { username }
        recentAcSubmissionList(username: $username, limit: $limit) {
          title
          titleSlug
        }
      }`,
      variables: { username, limit: 100 },
    }),
  });
  if (!res.ok) throw new Error('LeetCode lookup request failed.');
  const json = await res.json();
  if (!json?.data?.matchedUser) {
    throw new Error(`LeetCode user "${username}" was not found.`);
  }
  const items = json?.data?.recentAcSubmissionList || [];
  return {
    username: json.data.matchedUser.username,
    slugs: Array.from(new Set(items.map((i) => i.titleSlug?.toLowerCase()).filter(Boolean))),
    titles: Array.from(new Set(items.map((i) => i.title).filter(Boolean))),
  };
}

async function runLeetCodeExtract({ username = '', tabId, requestId }) {
  const cleanUsername = String(username || '').trim();
  emitEvent(tabId, requestId, {
    platform: 'leetcode',
    status: 'progress',
    pct: 15,
    message: 'Checking LeetCode sign-in session…',
  });

  const session = await checkLeetCodeSession();

  if (session.isSignedIn && (!cleanUsername || cleanUsername.toLowerCase() === session.username.toLowerCase())) {
    emitEvent(tabId, requestId, {
      platform: 'leetcode',
      status: 'progress',
      pct: 55,
      message: `Signed in as @${session.username}. Extracting full solved history…`,
    });
    const extracted = await fetchLeetCodeSessionProblems(session.username);
    emitEvent(tabId, requestId, {
      platform: 'leetcode',
      status: 'progress',
      pct: 90,
      message: `Storing ${extracted.slugs.length} solved problems…`,
    });
    const stored = await getStoredData();
    stored.leetcode = {
      username: extracted.username,
      slugs: extracted.slugs,
      titles: extracted.titles,
      capturedAt: new Date().toISOString(),
    };
    await saveStoredData(stored);
    emitEvent(tabId, requestId, {
      platform: 'leetcode',
      status: 'done',
      pct: 100,
      capturedCount: extracted.slugs.length,
      username: extracted.username,
      payload: stored,
      message: `Done! 100% captured (${extracted.slugs.length} solved on @${extracted.username}).`,
    });
    return;
  }

  if (session.isSignedIn && cleanUsername && cleanUsername.toLowerCase() !== session.username.toLowerCase()) {
    emitEvent(tabId, requestId, {
      platform: 'leetcode',
      status: 'progress',
      pct: 50,
      message: `Fetching public solved submissions for @${cleanUsername}…`,
    });
    const extracted = await fetchLeetCodePublicUsername(cleanUsername);
    const stored = await getStoredData();
    stored.leetcode = {
      username: extracted.username,
      slugs: extracted.slugs,
      titles: extracted.titles,
      capturedAt: new Date().toISOString(),
    };
    await saveStoredData(stored);
    emitEvent(tabId, requestId, {
      platform: 'leetcode',
      status: 'done',
      pct: 100,
      capturedCount: extracted.slugs.length,
      username: extracted.username,
      payload: stored,
      message: `Done! 100% captured (${extracted.slugs.length} recent AC for @${extracted.username}).`,
    });
    return;
  }

  const loginUrl = 'https://leetcode.com/accounts/login/';
  emitEvent(tabId, requestId, {
    platform: 'leetcode',
    status: 'needs_login',
    pct: 25,
    loginUrl,
    message: 'Not signed in on LeetCode — opening login page… Sign in there to auto-return.',
  });
  await new Promise((r) => setTimeout(r, 650));
  const loginTab = await chrome.tabs.create({ url: loginUrl, active: true });

  const watcherKey = `lc:${tabId || 'popup'}`;
  clearLoginWatcher(watcherKey);

  let checking = false;
  const checkAndComplete = async () => {
    if (checking) return;
    checking = true;
    try {
      const recheck = await checkLeetCodeSession();
      if (!recheck.isSignedIn) return;
      clearLoginWatcher(watcherKey);

      emitEvent(tabId, requestId, {
        platform: 'leetcode',
        status: 'progress',
        pct: 65,
        message: `Logged in as @${recheck.username}! Capturing full account progress…`,
      });
      const extracted = await fetchLeetCodeSessionProblems(recheck.username);
      const stored = await getStoredData();
      stored.leetcode = {
        username: extracted.username,
        slugs: extracted.slugs,
        titles: extracted.titles,
        capturedAt: new Date().toISOString(),
      };
      await saveStoredData(stored);
      focusPlanliTab(tabId);
      emitEvent(tabId, requestId, {
        platform: 'leetcode',
        status: 'done',
        pct: 100,
        capturedCount: extracted.slugs.length,
        username: extracted.username,
        payload: stored,
        message: `Done! 100% captured (${extracted.slugs.length} solved on @${extracted.username}).`,
      });
    } catch (err) {
      emitEvent(tabId, requestId, {
        platform: 'leetcode',
        status: 'error',
        pct: 0,
        message: err.message || 'Auto-capture after login failed. Click Retry.',
      });
    } finally {
      checking = false;
    }
  };

  const interval = setInterval(checkAndComplete, 2500);
  const timeout = setTimeout(() => clearLoginWatcher(watcherKey), 240000);
  const onUpdated = (updatedTabId, changeInfo, updatedTab) => {
    if (updatedTabId !== loginTab.id || changeInfo.status !== 'complete') return;
    if (!updatedTab?.url || updatedTab.url.includes('/accounts/login')) return;
    checkAndComplete();
  };
  activeLoginWatchers.set(watcherKey, { onUpdated, interval, timeout });
  chrome.tabs.onUpdated.addListener(onUpdated);
}

// ── TAKEUFORWARD (TUF) ─────────────────────────────────────────────────────────
// backend-go.takeuforward.org rejects chrome-extension:// Origin with 403 CORS,
// so TUF auth/progress requests MUST execute inside a takeuforward.org tab context
// where Chrome sends Origin: https://takeuforward.org and TUF's auth cookies.

function defaultTufUrlForSheet(sheetType) {
  if (sheetType === 'striver180') {
    return 'https://takeuforward.org/prep-hub/strivers-180-master-dsa-patterns';
  }
  return 'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet';
}

async function ensureTufTab(sheetType) {
  const existing = await chrome.tabs.query({
    url: ['https://takeuforward.org/*', 'https://*.takeuforward.org/*'],
  });
  const usable = existing.find((t) => /^https:\/\/(www\.)?takeuforward\.org\//.test(t.url || ''));
  if (usable) {
    if (usable.status !== 'complete') await waitForTabComplete(usable.id, 15000);
    return usable;
  }
  const created = await chrome.tabs.create({ url: defaultTufUrlForSheet(sheetType), active: false });
  await waitForTabComplete(created.id, 20000);
  return created;
}

// Runs inside takeuforward.org tab (so Origin is https://takeuforward.org)
async function tufPageCheckAndExtract(publicUsername = '') {
  const API = 'https://backend-go.takeuforward.org/api';

  async function apiGet(path, allowRefresh = true) {
    let res = await fetch(`${API}${path}`, { credentials: 'include' });
    if (res.status === 401 && allowRefresh) {
      const ref = await fetch(`${API}/v1/auth/session/refresh`, {
        method: 'POST',
        credentials: 'include',
      }).catch(() => null);
      if (ref && ref.ok) {
        res = await fetch(`${API}${path}`, { credentials: 'include' });
      }
    }
    const json = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, json };
  }

  function collectIds(root, out) {
    if (!root || typeof root !== 'object') return;
    const seen = new Set();
    function walk(node, depth = 0) {
      if (!node || typeof node !== 'object' || depth > 10 || seen.has(node)) return;
      seen.add(node);
      if (Array.isArray(node)) {
        for (const el of node) walk(el, depth + 1);
        return;
      }
      if (Array.isArray(node.solved_problem_ids)) {
        for (const id of node.solved_problem_ids) {
          const n = Number(id);
          if (Number.isFinite(n) && n > 0) out.contentIds.add(n);
        }
      }
      if (node.global_progress && typeof node.global_progress === 'object' && !Array.isArray(node.global_progress)) {
        for (const [k, v] of Object.entries(node.global_progress)) {
          const n = Number(k);
          if (Number(v) > 0 && Number.isFinite(n) && n > 0) out.contentIds.add(n);
        }
      }
      if (node.completed === true || node.isCompleted === true || node.is_completed === true || node.solved === true || node.is_solved === true) {
        const cId = Number(node.contentId || node.content_id || node.problem_id || node.problemId);
        if (Number.isFinite(cId) && cId > 0) out.contentIds.add(cId);
        if (node.slug) out.slugs.add(String(node.slug).toLowerCase());
        if (node.title) out.titles.add(String(node.title).trim());
      }
      for (const v of Object.values(node)) {
        if (v && typeof v === 'object') walk(v, depth + 1);
      }
    }
    walk(root);
  }

  // 1. Check /v1/auth/me (note: HTTP 200 even logged out -> must check data.logged_in!)
  const me = await apiGet('/v1/auth/me');
  const meData = me?.json?.data || {};
  const userObj = meData.user || meData;
  const isLoggedIn = Boolean(
    me.ok &&
      (meData.logged_in === true ||
        meData.is_logged_in === true ||
        userObj.id ||
        userObj.user_id ||
        userObj.email),
  );
  const detectedUsername =
    userObj.username || userObj.name || userObj.email || meData.username || 'TUF Account';

  const out = {
    contentIds: new Set(),
    taskIds: new Set(),
    slugs: new Set(),
    titles: new Set(),
  };

  if (isLoggedIn) {
    const paths = [
      '/v1/progress/global',
      '/v1/progress/subject/strivers-a2z-dsa-sheet',
      '/v1/progress/subject/strivers-180-master-dsa-patterns',
      '/v1/progress/subject/strivers-sde-sheet',
      '/v1/progress/subject/sde',
      '/v1/shared/profile/sheet-progress/',
    ];
    const settled = await Promise.allSettled(paths.map((p) => apiGet(p)));
    for (const r of settled) {
      if (r.status === 'fulfilled' && r.value?.ok && r.value.json) {
        collectIds(r.value.json, out);
      }
    }
    return {
      isLoggedIn: true,
      username: detectedUsername,
      contentIds: Array.from(out.contentIds),
      taskIds: Array.from(out.taskIds),
      slugs: Array.from(out.slugs),
      titles: Array.from(out.titles),
    };
  }

  // 2. If logged out and user passed a public TUF username, try public endpoint cleanly
  const cleanPublic = String(publicUsername || '').trim().replace(/^@/, '');
  if (cleanPublic) {
    const pub = await apiGet(`/v1/shared/profile/sheet-progress/${encodeURIComponent(cleanPublic)}`, false);
    if (pub.ok && pub.json?.success !== false && pub.json) {
      collectIds(pub.json, out);
      if (out.contentIds.size > 0 || out.slugs.size > 0 || out.titles.size > 0) {
        return {
          isLoggedIn: true,
          username: cleanPublic,
          contentIds: Array.from(out.contentIds),
          taskIds: Array.from(out.taskIds),
          slugs: Array.from(out.slugs),
          titles: Array.from(out.titles),
        };
      }
    }
  }

  return {
    isLoggedIn: false,
    username: '',
    contentIds: [],
    taskIds: [],
    slugs: [],
    titles: [],
  };
}

async function probeTufViaTab(tufTabId, usernameHint = '') {
  const execRes = await chrome.scripting.executeScript({
    target: { tabId: tufTabId },
    func: tufPageCheckAndExtract,
    args: [usernameHint],
  });
  const pageData = execRes?.[0]?.result || {
    isLoggedIn: false,
    username: '',
    contentIds: [],
    taskIds: [],
    slugs: [],
    titles: [],
  };

  const netRes = await chrome.storage.local.get([TUF_NET_KEY]);
  const netData = netRes?.[TUF_NET_KEY];

  const contentIds = Array.from(new Set([...(pageData.contentIds || []), ...(netData?.contentIds || [])]));
  const taskIds = Array.from(new Set([...(pageData.taskIds || []), ...(netData?.taskIds || [])]));
  const slugs = Array.from(new Set([...(pageData.slugs || []), ...(netData?.slugs || [])]));
  const titles = Array.from(new Set([...(pageData.titles || []), ...(netData?.titles || [])]));
  const totalUnique = Math.max(contentIds.length, taskIds.length, slugs.length, titles.length);

  return {
    isLoggedIn: pageData.isLoggedIn,
    username: pageData.username || netData?.username || usernameHint || 'TUF Account',
    contentIds,
    taskIds,
    slugs,
    titles,
    totalUnique,
  };
}

async function runTufExtract({ username = '', sheetType = 'striver180', tabId, requestId }) {
  const cleanUsername = String(username || '').trim();

  emitEvent(tabId, requestId, {
    platform: 'tuf',
    status: 'progress',
    pct: 15,
    message: 'Checking TakeUForward (TUF) account session…',
  });

  let tufTab = await ensureTufTab(sheetType);

  emitEvent(tabId, requestId, {
    platform: 'tuf',
    status: 'progress',
    pct: 40,
    message: 'Verifying TUF login & progress…',
  });

  const probe = await probeTufViaTab(tufTab.id, cleanUsername);

  if (probe.isLoggedIn) {
    const stored = await getStoredData();
    stored.tuf = {
      username: probe.username,
      slugs: probe.slugs,
      titles: probe.titles,
      contentIds: probe.contentIds,
      taskIds: probe.taskIds,
      capturedAt: new Date().toISOString(),
    };
    await saveStoredData(stored);

    emitEvent(tabId, requestId, {
      platform: 'tuf',
      status: probe.totalUnique > 0 ? 'done' : 'error',
      pct: probe.totalUnique > 0 ? 100 : 0,
      capturedCount: probe.totalUnique,
      username: stored.tuf.username,
      payload: stored,
      message:
        probe.totalUnique > 0
          ? `Done! 100% captured (${probe.totalUnique} solved items from TUF).`
          : `Signed into TUF (${probe.username}), but 0 solved items were found yet.`,
    });
    return;
  }

  // Not signed in -> notify user cleanly first, then open TUF tab, watch session, and auto-return to Planli!
  emitEvent(tabId, requestId, {
    platform: 'tuf',
    status: 'needs_login',
    pct: 25,
    loginUrl: tufTab.url || defaultTufUrlForSheet(sheetType),
    message: 'Not signed in on TUF — opening TakeUForward… Sign in there to auto-return.',
  });
  await new Promise((r) => setTimeout(r, 650));
  await chrome.tabs.update(tufTab.id, { active: true });

  const watcherKey = `tuf:${tabId || 'popup'}`;
  clearLoginWatcher(watcherKey);

  let checking = false;
  const checkAndComplete = async () => {
    if (checking) return;
    checking = true;
    try {
      const targetTab = await chrome.tabs.get(tufTab.id).catch(() => null);
      if (!targetTab || !/^https:\/\/(www\.)?takeuforward\.org\//.test(targetTab.url || '')) return;
      if (targetTab.status !== 'complete') return;

      const recheck = await probeTufViaTab(tufTab.id, cleanUsername);
      if (!recheck.isLoggedIn) return;

      clearLoginWatcher(watcherKey);
      emitEvent(tabId, requestId, {
        platform: 'tuf',
        status: 'progress',
        pct: 75,
        message: `Logged into TUF as ${recheck.username}! Capturing solved problems…`,
      });

      const stored = await getStoredData();
      stored.tuf = {
        username: recheck.username,
        slugs: recheck.slugs,
        titles: recheck.titles,
        contentIds: recheck.contentIds,
        taskIds: recheck.taskIds,
        capturedAt: new Date().toISOString(),
      };
      await saveStoredData(stored);

      focusPlanliTab(tabId);
      emitEvent(tabId, requestId, {
        platform: 'tuf',
        status: recheck.totalUnique > 0 ? 'done' : 'error',
        pct: recheck.totalUnique > 0 ? 100 : 0,
        capturedCount: recheck.totalUnique,
        username: stored.tuf.username,
        payload: stored,
        message:
          recheck.totalUnique > 0
            ? `Done! 100% captured (${recheck.totalUnique} solved items from TUF).`
            : `Signed into TUF (${recheck.username}), but 0 solved items were found yet.`,
      });
    } catch {
      // Ignore transient navigation errors while Google OAuth redirects inside TUF tab
    } finally {
      checking = false;
    }
  };

  const interval = setInterval(checkAndComplete, 2000);
  const timeout = setTimeout(() => clearLoginWatcher(watcherKey), 240000);
  const onUpdated = (updatedId, changeInfo) => {
    if (updatedId === tufTab.id && changeInfo.status === 'complete') {
      checkAndComplete();
    }
  };
  activeLoginWatchers.set(watcherKey, { onUpdated, interval, timeout });
  chrome.tabs.onUpdated.addListener(onUpdated);
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'PLANLI_RUN_EXTRACT') {
    const sourceTabId = sender?.tab?.id || null;
    const requestId = msg.requestId || `req_${Date.now()}`;
    const runner = msg.platform === 'tuf' ? runTufExtract : runLeetCodeExtract;

    runner({
      username: msg.username || '',
      sheetType: msg.sheetType || 'striver180',
      tabId: sourceTabId,
      requestId,
    }).catch((err) => {
      emitEvent(sourceTabId, requestId, {
        platform: msg.platform,
        status: 'error',
        pct: 0,
        message: err?.message || 'Extraction failed.',
      });
    });

    sendResponse({ accepted: true, requestId });
    return false;
  }
  return false;
});
