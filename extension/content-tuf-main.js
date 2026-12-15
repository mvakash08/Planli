// Runs in MAIN world on takeuforward.org to passively capture solved progress JSON returned by TUF APIs
(() => {
  if (window.__planliTufMainPatched) return;
  window.__planliTufMainPatched = true;

  function collectSolvedFromJson(root) {
    const slugs = new Set();
    const titles = new Set();
    const contentIds = new Set();
    const taskIds = new Set();
    let username = '';

    const visited = new Set();

    function scan(node, depth = 0) {
      if (!node || typeof node !== 'object' || depth > 12 || visited.has(node)) return;
      visited.add(node);

      if (Array.isArray(node)) {
        for (const item of node) scan(item, depth + 1);
        return;
      }

      if (!username && typeof node.username === 'string' && node.username.length < 64) {
        username = node.username;
      } else if (!username && typeof node.name === 'string' && typeof node.email === 'string') {
        username = node.name;
      }

      // TUF v1/progress/subject & v2/syllabus responses use solved_problem_ids: [22, 29, ...]
      const cIdArrayKeys = ['solved_problem_ids', 'solvedProblemIds', 'problem_ids'];
      for (const k of cIdArrayKeys) {
        if (Array.isArray(node[k])) {
          for (const v of node[k]) {
            const num = Number(v);
            if (Number.isFinite(num) && num > 0) contentIds.add(num);
          }
        }
      }

      // TUF v1/progress/global uses global_progress: { "29": 1, ... }
      if (node.global_progress && typeof node.global_progress === 'object' && !Array.isArray(node.global_progress)) {
        for (const [k, val] of Object.entries(node.global_progress)) {
          const num = Number(k);
          if (Number(val) > 0 && Number.isFinite(num) && num > 0) contentIds.add(num);
        }
      }

      const idArrayKeys = ['completedTaskIds', 'completedIds', 'solvedIds', 'completedQuestions', 'completedProblemIds'];
      for (const k of idArrayKeys) {
        if (Array.isArray(node[k])) {
          for (const v of node[k]) {
            const num = Number(v);
            if (Number.isFinite(num) && num > 0) taskIds.add(num);
            else if (typeof v === 'string' && v.length > 1) slugs.add(v.toLowerCase());
          }
        }
      }

      const statusStr = typeof node.status === 'string' ? node.status.toLowerCase() : '';
      const isMarkedSolved =
        node.completed === true ||
        node.isCompleted === true ||
        node.is_completed === true ||
        node.solved === true ||
        node.isSolved === true ||
        node.is_solved === true ||
        node.checked === true ||
        statusStr === 'completed' ||
        statusStr === 'solved' ||
        statusStr === 'done' ||
        node.status === 1;

      if (isMarkedSolved) {
        const title = node.title || node.question_title || node.problem_name || node.name;
        if (typeof title === 'string' && title.trim().length > 1 && title.length < 180) {
          titles.add(title.trim());
        }
        const slug = node.slug || node.question_slug || node.titleSlug;
        if (typeof slug === 'string' && slug.trim()) {
          slugs.add(slug.trim().toLowerCase());
        }
        const lcUrl = node.leetcodeUrl || node.lc_link || node.leetcode_link || node.problem_link;
        if (typeof lcUrl === 'string') {
          const m = lcUrl.match(/leetcode\.com\/problems\/([a-z0-9-]+)/i);
          if (m) slugs.add(m[1].toLowerCase());
        }
        const cId = Number(node.contentId || node.content_id || node.problem_id || node.problemId);
        if (Number.isFinite(cId) && cId > 0) contentIds.add(cId);
        const tId = Number(node.taskId || node.task_id);
        if (Number.isFinite(tId) && tId > 0) taskIds.add(tId);
      }

      for (const value of Object.values(node)) {
        if (value && typeof value === 'object') scan(value, depth + 1);
      }
    }

    scan(root);
    return {
      username,
      slugs: Array.from(slugs),
      titles: Array.from(titles),
      contentIds: Array.from(contentIds),
      taskIds: Array.from(taskIds),
    };
  }

  function emitIfNonEmpty(jsonData) {
    try {
      const extracted = collectSolvedFromJson(jsonData);
      const count =
        extracted.slugs.length +
        extracted.titles.length +
        extracted.contentIds.length +
        extracted.taskIds.length;
      if (count > 0 || extracted.username) {
        window.postMessage(
          { source: 'planli-tuf-main', type: 'PLANLI_TUF_NET_CAPTURED', payload: extracted },
          '*',
        );
      }
    } catch {}
  }

  const origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = async function (...args) {
      const res = await origFetch.apply(this, args);
      try {
        const ct = res.headers?.get?.('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          res.clone().json().then(emitIfNonEmpty).catch(() => {});
        }
      } catch {}
      return res;
    };
  }

  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener('load', () => {
      try {
        const ct = this.getResponseHeader('content-type') || '';
        if (this.status >= 200 && this.status < 300 && ct.includes('application/json') && this.responseText) {
          emitIfNonEmpty(JSON.parse(this.responseText));
        }
      } catch {}
    });
    return origSend.apply(this, args);
  };
})();
