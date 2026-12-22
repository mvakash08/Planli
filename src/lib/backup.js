// Pure backup serialization, validation, and normalization helpers for Planli

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function normalizeTimestamp(value) {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value.toDate === 'function') return value.toDate().toISOString();
  if (typeof value.seconds === 'number') return new Date(value.seconds * 1000).toISOString();
  return new Date().toISOString();
}

function normalizeTaskIdList(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      if (!seen.has(raw)) {
        seen.add(raw);
        out.push(raw);
      }
    } else if (typeof raw === 'string' && raw.trim() !== '') {
      const trimmed = raw.trim();
      const asNum = /^\d+$/.test(trimmed) ? Number(trimmed) : trimmed;
      if (!seen.has(asNum)) {
        seen.add(asNum);
        out.push(asNum);
      }
    }
  }
  return out;
}

function normalizeCompletedAt(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return {};
  const out = {};
  for (const [k, v] of Object.entries(map)) {
    if (typeof v === 'string' && (/^\d{4}-\d{2}-\d{2}$/.test(v) || v === 'synced')) {
      out[k] = v;
    }
  }
  return out;
}

function defaultDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function serializeBackup(plans) {
  const cleanPlans = (plans || []).map(p => ({
    id: String(p.id || crypto.randomUUID()),
    name: String(p.name || 'Study Plan'),
    sheetType: p.sheetType === 'striverA2Z' ? 'striverA2Z' : 'striver180',
    startDate: typeof p.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate)
      ? p.startDate
      : defaultDateStr(),
    availability: p.availability || {},
    pausedDates: Array.isArray(p.pausedDates) ? p.pausedDates : [],
    completedTaskIds: normalizeTaskIdList(p.completedTaskIds),
    syncedTaskIds: normalizeTaskIdList(p.syncedTaskIds),
    revisionTaskIds: normalizeTaskIdList(p.revisionTaskIds),
    completedAt: normalizeCompletedAt(p.completedAt),
    notes: p.notes && typeof p.notes === 'object' ? p.notes : {},
    actualMinutes: p.actualMinutes && typeof p.actualMinutes === 'object' ? p.actualMinutes : {},
    ...(p.externalHandles && typeof p.externalHandles === 'object' ? { externalHandles: p.externalHandles } : {}),
    scheduleVersion: Number.isFinite(Number(p.scheduleVersion)) ? Number(p.scheduleVersion) : 1,
    createdAt: normalizeTimestamp(p.createdAt),
    updatedAt: normalizeTimestamp(p.updatedAt),
  }));

  return {
    app: 'Planli',
    version: 1,
    exportedAt: new Date().toISOString(),
    plans: cleanPlans,
  };
}

export function parseAndNormalizeBackup(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON file. Please select a valid Planli backup (.json).');
  }

  const rawPlans = Array.isArray(parsed) ? parsed : parsed?.plans;
  if (!Array.isArray(rawPlans)) {
    throw new Error('This file does not contain a Planli plans array.');
  }
  if (rawPlans.length === 0) {
    throw new Error('This backup file has no plans to import.');
  }

  return rawPlans.map((p, index) => {
    if (!p || typeof p !== 'object') {
      throw new Error(`Plan #${index + 1} is not a valid object.`);
    }
    const name = typeof p.name === 'string' ? p.name.trim() : '';
    if (!name) {
      throw new Error(`Plan #${index + 1} is missing a valid name.`);
    }
    if (!p.availability || typeof p.availability !== 'object' || Array.isArray(p.availability)) {
      throw new Error(`Plan "${name}" is missing weekly availability settings.`);
    }
    if (!Array.isArray(p.completedTaskIds)) {
      throw new Error(`Plan "${name}" is missing a valid completedTaskIds list.`);
    }

    const cleanAvailability = {};
    for (const day of DAY_KEYS) {
      const n = Number(p.availability[day] ?? 0);
      cleanAvailability[day] = Number.isFinite(n) && n >= 0 ? Math.min(960, Math.round(n)) : 0;
    }

    // Firestore document IDs cannot contain forward slashes
    const rawId = typeof p.id === 'string' ? p.id.trim().replace(/\//g, '-') : '';

    return {
      id: rawId || crypto.randomUUID(),
      name,
      sheetType: p.sheetType === 'striverA2Z' ? 'striverA2Z' : 'striver180',
      startDate: typeof p.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate)
        ? p.startDate
        : defaultDateStr(),
      availability: cleanAvailability,
      pausedDates: Array.isArray(p.pausedDates)
        ? p.pausedDates.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
        : [],
      completedTaskIds: normalizeTaskIdList(p.completedTaskIds),
      syncedTaskIds: normalizeTaskIdList(p.syncedTaskIds),
      revisionTaskIds: normalizeTaskIdList(p.revisionTaskIds),
      completedAt: normalizeCompletedAt(p.completedAt),
      notes: p.notes && typeof p.notes === 'object' && !Array.isArray(p.notes) ? p.notes : {},
      actualMinutes: p.actualMinutes && typeof p.actualMinutes === 'object' && !Array.isArray(p.actualMinutes)
        ? p.actualMinutes
        : {},
      ...(p.externalHandles && typeof p.externalHandles === 'object' && !Array.isArray(p.externalHandles)
        ? { externalHandles: p.externalHandles }
        : {}),
      scheduleVersion: Number.isFinite(Number(p.scheduleVersion)) ? Number(p.scheduleVersion) : 1,
      createdAt: normalizeTimestamp(p.createdAt),
    };
  });
}
