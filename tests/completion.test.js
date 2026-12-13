import test from 'node:test';
import assert from 'node:assert/strict';
import { computeRealCompletion } from '../src/lib/realCompletion.js';
import { makeUniformAvailability } from '../src/lib/scheduler.js';

const sampleQuestions = [
  { taskId: 1, sequence: 1, estimatedMinutes: 60 },
  { taskId: 2, sequence: 2, estimatedMinutes: 60 },
  { taskId: 3, sequence: 3, estimatedMinutes: 60 },
  { taskId: 4, sequence: 4, estimatedMinutes: 60 },
];

test('computeRealCompletion reflects pause days consistently', () => {
  const avail = makeUniformAvailability(1); // 60 mins/day -> 1 question/day
  const base = computeRealCompletion({
    questions: sampleQuestions,
    completedTaskIds: [],
    startDate: '2026-12-13',
    availability: avail,
    pausedDates: [],
    todayStr: '2026-12-13',
  });
  assert.equal(base.completionDate, '2026-12-16');

  const paused = computeRealCompletion({
    questions: sampleQuestions,
    completedTaskIds: [],
    startDate: '2026-12-13',
    availability: avail,
    pausedDates: ['2026-12-14'],
    todayStr: '2026-12-13',
  });
  assert.equal(paused.completionDate, '2026-12-17');
});

test('computeRealCompletion excludes completed tasks and respects today solved capacity', () => {
  const avail = makeUniformAvailability(1); // 60 mins/day
  // Task 1 already solved today -> remaining 60m capacity today is 0, so tasks 2,3,4 start tomorrow
  const res = computeRealCompletion({
    questions: sampleQuestions,
    completedTaskIds: [1],
    completedAt: { '1': '2026-12-13' },
    startDate: '2026-12-13',
    availability: avail,
    pausedDates: [],
    todayStr: '2026-12-13',
  });
  assert.equal(res.remainingCount, 3);
  assert.equal(res.completionDate, '2026-12-16');

  // If user solved 2 tasks today (ahead of schedule!), completion moves 1 day earlier
  const ahead = computeRealCompletion({
    questions: sampleQuestions,
    completedTaskIds: [1, 2],
    completedAt: { '1': '2026-12-13', '2': '2026-12-13' },
    startDate: '2026-12-13',
    availability: avail,
    pausedDates: [],
    todayStr: '2026-12-13',
  });
  assert.equal(ahead.remainingCount, 2);
  assert.equal(ahead.completionDate, '2026-12-15');
});
