import companyIndex from '../data/companyIndex.json';

const companyMap = new Map(companyIndex.companies.map(c => [c.id, c]));

const LOADERS = {
  google: () => import('../data/companies/google.json'),
  accenture: () => import('../data/companies/accenture.json'),
  deloitte: () => import('../data/companies/deloitte.json'),
  infosys: () => import('../data/companies/infosys.json'),
  capgemini: () => import('../data/companies/capgemini.json'),
  tcs: () => import('../data/companies/tcs.json'),
};

const cache = new Map();

export function getAllCompanySummaries() {
  return companyIndex.companies;
}

export function getCompanyMeta(id) {
  return companyMap.get(id) || null;
}

export function getCompaniesForQuestion(taskId, leetcodeUrl) {
  const ids = new Set();
  if (taskId != null && companyIndex.byTaskId[String(taskId)]) {
    for (const cid of companyIndex.byTaskId[String(taskId)]) ids.add(cid);
  }
  if (leetcodeUrl) {
    const m = leetcodeUrl.match(/leetcode\.com\/problems\/([a-z0-9-]+)/i);
    const slug = m ? m[1].toLowerCase() : null;
    if (slug && companyIndex.byLeetCodeSlug[slug]) {
      for (const cid of companyIndex.byLeetCodeSlug[slug]) ids.add(cid);
    }
  }
  return [...ids].map(id => companyMap.get(id)).filter(Boolean);
}

export async function loadCompanyQuestions(companyId) {
  if (cache.has(companyId)) return cache.get(companyId);
  const loader = LOADERS[companyId];
  if (!loader) throw new Error(`Unknown company dataset: ${companyId}`);
  const mod = await loader();
  const payload = mod.default || mod;
  cache.set(companyId, payload);
  return payload;
}

/**
 * Finds the first available PDF solution/details entry for a sheet question
 * by searching cached or lazy-loaded company datasets matching its tags.
 */
export async function findPdfDetailsForQuestion(taskId, leetcodeUrl) {
  const companies = getCompaniesForQuestion(taskId, leetcodeUrl);
  if (!companies.length) return null;

  const slugMatch = leetcodeUrl?.match(/leetcode\.com\/problems\/([a-z0-9-]+)/i);
  const slug = slugMatch ? slugMatch[1].toLowerCase() : null;

  const mergedSolutions = {};
  let best = null;
  const matchedCompanies = [];

  for (const meta of companies) {
    try {
      const data = await loadCompanyQuestions(meta.id);
      const found = data.questions.find(
        q =>
          (taskId != null && q.matchedTaskIds?.includes(taskId)) ||
          (slug && q.leetcodeSlug === slug)
      );
      if (found) {
        matchedCompanies.push(meta);
        if (!best) best = { ...found };
        for (const [lang, code] of Object.entries(found.solutions || {})) {
          if (code && !mergedSolutions[lang]) mergedSolutions[lang] = code;
        }
        if (!best.description && found.description) best.description = found.description;
        if (!best.explanation && found.explanation) best.explanation = found.explanation;
        if (!best.timeComplexity && found.timeComplexity) best.timeComplexity = found.timeComplexity;
        if (!best.spaceComplexity && found.spaceComplexity) best.spaceComplexity = found.spaceComplexity;
      }
    } catch {
      // Skip individual load failure gracefully
    }
  }

  if (!best) return null;
  return {
    ...best,
    solutions: mergedSolutions,
    codeIsImage: Object.keys(mergedSolutions).length === 0 && best.codeIsImage,
    companies: matchedCompanies,
  };
}
