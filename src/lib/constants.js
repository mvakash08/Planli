import striver180Data from '../data/striver180.json';
import striverA2ZData from '../data/striverA2Z.json';
import { makeUniformAvailability } from './scheduler';

export const SHEETS = {
  striver180: {
    id: 'striver180',
    name: 'Striver 180',
    fullName: "Striver's 180 – Master DSA Patterns",
    shortBadge: 'Striver 180',
    tag: '179 Questions',
    badgeColor: 'blue',
    data: striver180Data,
    questions: striver180Data.questions,
  },
  striverA2Z: {
    id: 'striverA2Z',
    name: 'Striver A-Z',
    fullName: "Striver's A-Z DSA Course",
    shortBadge: 'Striver A-Z',
    tag: '496 Topics',
    badgeColor: 'green',
    data: striverA2ZData,
    questions: striverA2ZData.questions,
  },
};

export function getSheetForPlan(plan) {
  const key = plan?.sheetType || 'striver180';
  return SHEETS[key] || SHEETS.striver180;
}

export const WEEK = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
];

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const fmtDate = value =>
  value
    ? new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';

export const fmtShortDate = value =>
  value
    ? new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      })
    : '—';

export const fmtDayBadge = value => {
  if (!value) return { dow: '—', dm: '—' };
  const d = new Date(`${value}T12:00:00`);
  return {
    dow: d.toLocaleDateString('en-IN', { weekday: 'short' }),
    dm: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
  };
};

export const fmtHours = mins => {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};

export const fmtTimer = totalSeconds => {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const fmtTimerHMS = totalSeconds => {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const uid = () => crypto.randomUUID();

export function createPlan(name = 'Striver 180', startDate = today(), hours = 2.2, sheetType = 'striver180') {
  return {
    id: uid(),
    name,
    sheetType,
    startDate,
    availability: makeUniformAvailability(hours),
    pausedDates: [],
    completedTaskIds: [],
    notes: {},
    revisionTaskIds: [],
    actualMinutes: {},
    companyCompletedIds: [],
    companyRevisionIds: [],
    companyNotes: {},
    createdAt: new Date().toISOString(),
    scheduleVersion: 1,
  };
}

/**
 * Static schedule built against ALL questions so dates never shift
 * when individual questions are checked/unchecked.
 */
export function buildStaticSchedule({ questions, startDate, availability, pausedDates = [] }) {
  const paused = new Set(pausedDates);
  const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

  const dKey = d =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addD = (str, n) => {
    const d = new Date(`${str}T12:00:00`);
    d.setDate(d.getDate() + n);
    return dKey(d);
  };
  const wdKey = str => DAY_KEYS[new Date(`${str}T12:00:00`).getDay()];
  const cap = dateStr => {
    if (paused.has(dateStr)) return 0;
    return Math.max(0, Math.round(Number(availability?.[wdKey(dateStr)] || 0)));
  };

  const allSorted = questions.slice().sort((a, b) => a.sequence - b.sequence);
  const calendarDays = [];
  let cursor = 0;
  let date = startDate;
  let safety = 0;

  while (cursor < allSorted.length && safety < 5000) {
    safety++;
    const capacity = cap(date);
    const assigned = [];
    let used = 0;

    if (capacity > 0) {
      while (cursor < allSorted.length) {
        const q = allSorted[cursor];
        if (assigned.length > 0 && used + q.estimatedMinutes > capacity) break;
        assigned.push(q);
        used += q.estimatedMinutes;
        cursor++;
        if (used >= capacity) break;
      }
    }

    calendarDays.push({
      date,
      weekday: wdKey(date),
      capacityMinutes: capacity,
      estimatedMinutes: used,
      questions: assigned,
      isPaused: paused.has(date),
      isRestDay: capacity === 0 && !paused.has(date),
    });
    date = addD(date, 1);
  }

  const sprints = [];
  for (let i = 0; i < calendarDays.length; i += 7) {
    const sprintDays = calendarDays.slice(i, i + 7);
    sprints.push({
      sprintNumber: sprints.length + 1,
      startDate: sprintDays[0]?.date,
      endDate: sprintDays[sprintDays.length - 1]?.date,
      estimatedMinutes: sprintDays.reduce((n, d) => n + d.estimatedMinutes, 0),
      questionCount: sprintDays.reduce((n, d) => n + d.questions.length, 0),
      days: sprintDays,
    });
  }

  const taskDays = calendarDays.filter(d => d.questions.length > 0);
  return {
    days: calendarDays,
    taskDays,
    sprints,
    totalEstimatedMinutes: allSorted.reduce((n, q) => n + q.estimatedMinutes, 0),
    completionDate: taskDays.at(-1)?.date ?? startDate,
    calendarDays: calendarDays.length,
  };
}

export function findCurrentSprintIndex(sprints) {
  const todayStr = today();
  for (let i = 0; i < sprints.length; i++) {
    const s = sprints[i];
    if (s.startDate <= todayStr && s.endDate >= todayStr) return i;
    if (s.startDate > todayStr) return i;
  }
  return Math.max(0, sprints.length - 1);
}

/**
 * Computes consecutive active days from the static schedule up to today
 * where at least one task was completed.
 */
export function computeStreak(staticSchedule, completedTaskIds = []) {
  if (!staticSchedule?.days?.length || !completedTaskIds.length) return 0;
  const doneSet = new Set(completedTaskIds);
  const todayStr = today();
  const eligible = staticSchedule.days.filter(d => d.date <= todayStr && d.questions.length > 0).reverse();
  let streak = 0;
  for (const day of eligible) {
    const hasDone = day.questions.some(q => doneSet.has(q.taskId));
    if (hasDone) {
      streak++;
    } else if (day.date === todayStr) {
      // Allow today to still be in progress without breaking yesterday's streak
      continue;
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Computes up to 6 evenly spaced cumulative completion points for the Study Journey chart.
 */
export function computeJourneyPoints(staticSchedule, completedTaskIds = []) {
  if (!staticSchedule?.taskDays?.length) return [];
  const doneSet = new Set(completedTaskIds);
  const days = staticSchedule.taskDays;
  const step = Math.max(1, Math.floor((days.length - 1) / 5));
  const indices = [];
  for (let i = 0; i < days.length; i += step) indices.push(i);
  if (indices.at(-1) !== days.length - 1) indices.push(days.length - 1);

  return indices.slice(-6).map(idx => {
    const slice = days.slice(0, idx + 1);
    const planned = slice.reduce((s, d) => s + d.questions.length, 0);
    const done = slice.reduce((s, d) => s + d.questions.filter(q => doneSet.has(q.taskId)).length, 0);
    return {
      date: days[idx].date,
      label: fmtShortDate(days[idx].date),
      planned,
      done,
    };
  });
}

/**
 * Total study time: prefers logged timer minutes where available, falling back
 * to estimatedMinutes for completed tasks without timer records.
 */
export function computeStudyMinutes(questions = [], completedTaskIds = [], actualMinutes = {}) {
  const doneSet = new Set(completedTaskIds);
  let total = 0;
  for (const q of questions) {
    const logged = Number(actualMinutes?.[q.taskId] || 0);
    if (logged > 0) {
      total += logged;
    } else if (doneSet.has(q.taskId)) {
      total += q.estimatedMinutes || 0;
    }
  }
  return Math.round(total);
}
