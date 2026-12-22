import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStudyStreak, pickRandomQuote, MOTIVATIONAL_QUOTES } from '../src/lib/streak.js';

test('computeStudyStreak lights up today and counts consecutive solved days', () => {
  const result = computeStudyStreak({
    todayStr: '2026-11-30',
    plans: [
      {
        id: 'p1',
        completedTaskIds: [1, 2, 3],
        completedAt: {
          '1': '2026-11-28',
          '2': '2026-11-29',
          '3': '2026-11-30',
        },
      },
    ],
  });

  assert.equal(result.streak, 3);
  assert.equal(result.solvedToday, true);
  assert.equal(result.totalActiveDays, 3);
});

test('computeStudyStreak preserves yesterday streak with solvedToday=false until today is solved', () => {
  const result = computeStudyStreak({
    todayStr: '2026-11-30',
    plans: [
      {
        id: 'p1',
        completedTaskIds: [1, 2],
        completedAt: {
          '1': '2026-11-28',
          '2': '2026-11-29',
        },
      },
    ],
  });

  assert.equal(result.streak, 2);
  assert.equal(result.solvedToday, false);
});

test('computeStudyStreak resets to 0 when both today and yesterday have no solved quests', () => {
  const result = computeStudyStreak({
    todayStr: '2026-11-30',
    plans: [
      {
        id: 'p1',
        completedTaskIds: [1],
        completedAt: { '1': '2026-11-27' },
      },
    ],
  });

  assert.equal(result.streak, 0);
  assert.equal(result.solvedToday, false);
});

test('computeStudyStreak infers scheduled date for legacy/imported tasks lacking completedAt', () => {
  const result = computeStudyStreak({
    todayStr: '2026-11-30',
    plans: [{ id: 'p1', completedTaskIds: [35015022, 35015023] }],
    schedulesByPlanId: {
      p1: {
        days: [
          { date: '2026-11-29', questions: [{ taskId: 35015022 }] },
          { date: '2026-11-30', questions: [{ taskId: 35015023 }] },
        ],
      },
    },
  });

  assert.equal(result.streak, 2);
  assert.equal(result.solvedToday, true);
});

test('pickRandomQuote returns valid quote and avoids repeating excluded index', () => {
  assert.ok(MOTIVATIONAL_QUOTES.length >= 10);
  const q = pickRandomQuote(0);
  assert.notEqual(q.index, 0);
  assert.ok(q.text && q.author);
});
