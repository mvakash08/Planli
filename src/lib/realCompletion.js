// Consistent real completion date calculation for remaining (uncompleted) tasks.
// Ensures Topbar "Finish by", Overview "Target finish", and Adjust Plan Preview "NEW FINISH"
// always compute and display the exact same real completion date.

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function addDaysStr(dateStr, n) {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function wdKey(dateStr) {
  return DAY_KEYS[new Date(`${dateStr}T12:00:00`).getDay()];
}

export function computeRealCompletion({
  questions = [],
  completedTaskIds = [],
  completedAt = {},
  staticSchedule = null,
  startDate,
  availability = {},
  pausedDates = [],
  todayStr,
}) {
  const completedSet = new Set(completedTaskIds || []);
  const pending = questions
    .filter(q => !completedSet.has(q.taskId))
    .slice()
    .sort((a, b) => a.sequence - b.sequence);

  const effectiveStart = startDate && startDate > todayStr ? startDate : todayStr;
  const paused = new Set(pausedDates || []);

  if (pending.length === 0) {
    // Everything is complete: return last completed date or effectiveStart
    const dates = Object.values(completedAt || {}).filter(d => typeof d === 'string').sort();
    return {
      completionDate: dates.at(-1) || effectiveStart,
      remainingMinutes: 0,
      remainingCount: 0,
      daysNeeded: 0,
      effectiveStart,
    };
  }

  // Minutes already solved today so ticking today's tasks doesn't pull tomorrow's tasks into today
  let todaySolvedMinutes = 0;
  if (effectiveStart === todayStr) {
    const todayScheduledIds = new Set(
      (staticSchedule?.days?.find(d => d.date === todayStr)?.questions || []).map(q => q.taskId)
    );
    for (const q of questions) {
      if (!completedSet.has(q.taskId)) continue;
      const recordedDate = completedAt?.[String(q.taskId)];
      if (recordedDate === todayStr || (!recordedDate && todayScheduledIds.has(q.taskId))) {
        todaySolvedMinutes += Number(q.estimatedMinutes) || 0;
      }
    }
  }

  let cursor = 0;
  let date = effectiveStart;
  let lastTaskDate = effectiveStart;
  let safety = 0;

  while (cursor < pending.length && safety < 5000) {
    safety++;
    let capacity = paused.has(date)
      ? 0
      : Math.max(0, Math.round(Number(availability?.[wdKey(date)] || 0)));

    if (date === todayStr && todaySolvedMinutes > 0) {
      capacity = Math.max(0, capacity - todaySolvedMinutes);
    }

    if (capacity > 0) {
      let used = 0;
      let countToday = 0;
      while (cursor < pending.length) {
        const q = pending[cursor];
        if (countToday > 0 && used + q.estimatedMinutes > capacity) break;
        used += q.estimatedMinutes;
        countToday++;
        cursor++;
        lastTaskDate = date;
        if (used >= capacity) break;
      }
    }
    date = addDaysStr(date, 1);
  }

  const daysNeeded = Math.max(
    1,
    Math.round((new Date(`${lastTaskDate}T12:00:00`) - new Date(`${effectiveStart}T12:00:00`)) / 86400000) + 1
  );

  return {
    completionDate: lastTaskDate,
    remainingMinutes: pending.reduce((sum, q) => sum + (Number(q.estimatedMinutes) || 0), 0),
    remainingCount: pending.length,
    daysNeeded,
    effectiveStart,
  };
}
