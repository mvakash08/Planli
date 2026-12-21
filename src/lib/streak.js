// Daily streak calculation & curated motivational quotes

export const MOTIVATIONAL_QUOTES = [
  { text: 'Consistency beats intensity. One solved problem today compounds into mastery.', author: 'Planli Daily' },
  { text: 'Small daily improvements over time lead to stunning results.', author: 'Robin Sharma' },
  { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },
  { text: 'Amateurs sit and wait for inspiration; the rest of us just get up and go to work.', author: 'Stephen King' },
  { text: 'First, solve the problem. Then, write the code.', author: 'John Johnson' },
  { text: 'Every hard problem you struggle through rewires your brain for the next one.', author: 'DSA Mindset' },
  { text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln' },
  { text: 'Don’t break the chain. Even twenty focused minutes keeps the momentum alive.', author: 'Study Principle' },
  { text: 'Simplicity is prerequisite for reliability.', author: 'Edsger W. Dijkstra' },
  { text: 'Success is the sum of small efforts, repeated day in and day out.', author: 'Robert Collier' },
  { text: 'Focus on the pattern, not just the solution—patterns unlock dozens of problems.', author: 'Interview Prep' },
  { text: 'The best time to plant a tree was 20 years ago. The second best time is today.', author: 'Chinese Proverb' },
  { text: 'Make it work, make it right, make it fast.', author: 'Kent Beck' },
  { text: 'Your future self is built by the checkboxes you earn today.', author: 'Planli Daily' },
  { text: 'Struggle is not a sign of failure; it is the exact moment growth happens.', author: 'Growth Rule' },
  { text: 'Clarity comes from engagement, not thought. Start the first question.', author: 'Marie Forleo' },
];

export function pickRandomQuote(excludeIndex = -1) {
  let idx = Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length);
  if (MOTIVATIONAL_QUOTES.length > 1 && idx === excludeIndex) {
    idx = (idx + 1) % MOTIVATIONAL_QUOTES.length;
  }
  return { ...MOTIVATIONAL_QUOTES[idx], index: idx };
}

function shiftDateStr(dateStr, deltaDays) {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Computes continuous daily solving streak across plans.
 * A day counts as active if at least 1 completed task is recorded on that date
 * (via plan.completedAt[taskId], or inferred from scheduled day <= todayStr for legacy/imported tasks).
 */
export function computeStudyStreak({ plans = [], schedulesByPlanId = {}, todayStr }) {
  const solvedDates = new Set();

  for (const plan of plans) {
    const completedSet = new Set(plan.completedTaskIds || []);
    if (completedSet.size === 0) continue;

    const completedAt = plan.completedAt || {};
    const schedule = schedulesByPlanId[plan.id];
    const scheduledDateByTask = new Map();
    if (schedule?.days) {
      for (const day of schedule.days) {
        for (const q of day.questions || []) {
          scheduledDateByTask.set(q.taskId, day.date);
        }
      }
    }

    for (const taskId of completedSet) {
      const explicitDate = completedAt[String(taskId)];
      if (explicitDate && explicitDate <= todayStr) {
        solvedDates.add(explicitDate);
      } else {
        const fallbackDate = scheduledDateByTask.get(taskId);
        if (fallbackDate && fallbackDate <= todayStr) {
          solvedDates.add(fallbackDate);
        }
      }
    }
  }

  const solvedToday = solvedDates.has(todayStr);
  const yesterdayStr = shiftDateStr(todayStr, -1);

  let streak = 0;
  let cursor = solvedToday ? todayStr : (solvedDates.has(yesterdayStr) ? yesterdayStr : null);

  while (cursor && solvedDates.has(cursor)) {
    streak++;
    cursor = shiftDateStr(cursor, -1);
  }

  return {
    streak,
    solvedToday,
    totalActiveDays: solvedDates.size,
  };
}
