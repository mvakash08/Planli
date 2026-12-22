import React, { useMemo, useState } from 'react';
import {
  LayersIcon,
  MailIcon,
  MoonIcon,
  RefreshIcon,
  ShieldIcon,
  SlidersIcon,
  StreakFlameIcon,
  SunIcon,
} from './Icons.jsx';
import { LiquidProgressCircle, TiltCard } from './LiquidProgress.jsx';

const DEMO_TASKS = [
  { id: 't1', title: 'Set Matrix Zeroes', topic: 'Arrays', mins: 30, diff: 'Medium' },
  { id: 't2', title: "Kadane's Algorithm", topic: 'Arrays', mins: 25, diff: 'Medium' },
  { id: 't3', title: 'Merge Overlapping Intervals', topic: 'Sorting', mins: 35, diff: 'Medium' },
  { id: 't4', title: 'Search in Rotated Sorted Array', topic: 'Binary Search', mins: 30, diff: 'Medium' },
];

const TOUR_STEPS = [
  {
    id: 'pick',
    stepLabel: '01',
    title: 'Pick a sheet & set daily hours',
    headline: 'Choose Striver SDE (180) or A-Z Sheet with your real schedule.',
    description:
      'Dial in how many hours you can actually code each day. Planli builds a balanced day-by-day sprint roadmap with exact completion dates instead of vague wishes.',
    badge: 'Adaptive Scheduler',
    metrics: [
      { label: 'Sheets built in', value: 'Striver 180 & A-Z' },
      { label: 'Daily precision', value: '15-min steps' },
    ],
  },
  {
    id: 'streak',
    stepLabel: '02',
    title: 'Solve & ignite your streak',
    headline: 'Tick off problems as you solve them and watch progress fill.',
    description:
      'Every completed problem fills your liquid completion orb and keeps your daily study streak burning. Missed a day? Pause or reschedule without losing momentum.',
    badge: 'Daily Momentum',
    metrics: [
      { label: 'Visual feedback', value: 'Liquid Orbs + Flame' },
      { label: 'Schedule recovery', value: '1-click Adjust & Pause' },
    ],
  },
  {
    id: 'revise',
    stepLabel: '03',
    title: 'Spaced revision & notes',
    headline: 'Keep notes per question and revisit weak patterns automatically.',
    description:
      'Mark tough problems for revision, store quick approach hints beside each task, and keep your dedicated Revision Queue ready before interviews.',
    badge: 'Retention Engine',
    metrics: [
      { label: 'Revision queue', value: 'Dedicated tab' },
      { label: 'Notes per task', value: 'Cloud-synced' },
    ],
  },
  {
    id: 'sync',
    stepLabel: '04',
    title: 'Verify email & sync everywhere',
    headline: 'Pick up the exact same roadmap from laptop or phone.',
    description:
      'Create a verified account with 6-digit Email OTP or Google Sign-In. Export or restore portable JSON backups anytime from your profile menu.',
    badge: 'OTP-Verified Sync',
    metrics: [
      { label: 'Sign-up security', value: '6-digit Email OTP' },
      { label: 'Portability', value: 'JSON Backup Ready' },
    ],
  },
];

function getSheetCount(sheets, id, fallback) {
  if (!sheets) return fallback;
  const entry = sheets[id];
  if (!entry) return fallback;
  if (Array.isArray(entry.questions)) return entry.questions.length;
  if (Array.isArray(entry.problems)) return entry.problems.length;
  if (Array.isArray(entry.tasks)) return entry.tasks.length;
  return fallback;
}

export function LandingPage({
  sheets,
  theme,
  onToggleTheme,
  onOpenAuth,
  onOpenContact,
  onOpenPrivacy,
}) {
  const [selectedSheet, setSelectedSheet] = useState('striver180');
  const [dailyHours, setDailyHours] = useState(2);
  const [completedDemoIds, setCompletedDemoIds] = useState(['t1', 't2']);
  const [activeTourIndex, setActiveTourIndex] = useState(0);

  const striver180Count = useMemo(() => getSheetCount(sheets, 'striver180', 179), [sheets]);
  const striverAZCount = useMemo(() => getSheetCount(sheets, 'striverA2Z', 455), [sheets]);

  const projection = useMemo(() => {
    const totalProblems = selectedSheet === 'striver180' ? striver180Count : striverAZCount;
    const avgMinutesPerProblem = selectedSheet === 'striver180' ? 38 : 35;
    const dailyMinutes = Math.max(30, Math.round(dailyHours * 60));
    const totalDays = Math.max(14, Math.ceil((totalProblems * avgMinutesPerProblem) / dailyMinutes));
    const totalWeeks = Math.ceil(totalDays / 7);
    const problemsPerDay = (dailyMinutes / avgMinutesPerProblem).toFixed(1);
    const finishDate = new Date();
    finishDate.setDate(finishDate.getDate() + totalDays);
    const finishLabel = finishDate.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return { totalProblems, totalDays, totalWeeks, problemsPerDay, finishLabel };
  }, [selectedSheet, dailyHours, striver180Count, striverAZCount]);

  const demoPercent = Math.round((completedDemoIds.length / DEMO_TASKS.length) * 100);
  const streakActive = completedDemoIds.length > 0;
  const activeStep = TOUR_STEPS[activeTourIndex];

  function toggleDemoTask(id) {
    setCompletedDemoIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleStartAuth(mode = 'register', sheetOverride = selectedSheet) {
    if (onOpenAuth) {
      onOpenAuth({
        mode,
        presetSheet: sheetOverride,
        presetHours: dailyHours,
      });
    }
  }

  return (
    <div className="landing-page">
      <div className="landing-ambient-glow" aria-hidden="true" />

      <header className="landing-nav">
        <div className="landing-nav-inner">
          <a href="#top" className="landing-brand" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <span className="brand-mark">P</span>
            <div>
              <b>Planli</b>
              <small>DSA ROADMAP OS</small>
            </div>
          </a>

          <nav className="landing-nav-links" aria-label="Landing sections">
            <a href="#interactive-demo">Live Demo</a>
            <a href="#sheets">DSA Sheets</a>
            <a href="#tour">Product Tour</a>
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={onToggleTheme}
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              aria-label="Toggle color theme"
            >
              {theme === 'light' ? <MoonIcon /> : <SunIcon />}
            </button>
            <button
              type="button"
              className="landing-btn-ghost"
              onClick={() => handleStartAuth('login')}
            >
              Sign in
            </button>
            <button
              type="button"
              className="landing-btn-primary"
              onClick={() => handleStartAuth('register')}
            >
              Start Free
            </button>
          </div>
        </div>
      </header>

      <main className="landing-main" id="top">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <div className="landing-eyebrow">
              <span className="landing-eyebrow-dot" />
              <span>Interactive Study Planner · No Login Required to Explore</span>
            </div>
            <h1>
              Turn Striver&apos;s DSA sheets into a{' '}
              <span className="landing-gradient-text">finishable daily plan.</span>
            </h1>
            <p className="landing-subtitle">
              Test your daily pace right now, tick sample problems, and inspect how Planli maps
              your sprint dates, revision queue, and daily study streak before creating an account.
            </p>

            <div className="landing-hero-ctas">
              <button
                type="button"
                className="landing-btn-primary lg"
                onClick={() => handleStartAuth('register')}
              >
                Lock in my {projection.finishLabel} plan
              </button>
              <a href="#interactive-demo" className="landing-btn-outline lg">
                Try live simulator
              </a>
            </div>

            <div className="landing-trust-strip">
              <div>
                <strong>{striver180Count} &amp; {striverAZCount}</strong>
                <span>Curated DSA problems</span>
              </div>
              <div>
                <strong>15 min</strong>
                <span>Precision sprint tuning</span>
              </div>
              <div>
                <strong>OTP Verified</strong>
                <span>Trusted account sync</span>
              </div>
            </div>
          </div>

          <div className="landing-hero-stage" id="interactive-demo">
            <TiltCard className="landing-3d-console">
              <div className="landing-console-header">
                <div className="landing-console-title">
                  <span className={`landing-streak-pill ${streakActive ? 'lit' : ''}`}>
                    <StreakFlameIcon active={streakActive} size={18} />
                    <span>{streakActive ? '7-Day Streak Active' : 'Tick 1 task to light streak'}</span>
                  </span>
                </div>
                <div className="landing-sheet-pills" role="group" aria-label="Choose preview sheet">
                  <button
                    type="button"
                    className={selectedSheet === 'striver180' ? 'active' : ''}
                    onClick={() => setSelectedSheet('striver180')}
                  >
                    Striver 180
                  </button>
                  <button
                    type="button"
                    className={selectedSheet === 'striverA2Z' ? 'active' : ''}
                    onClick={() => setSelectedSheet('striverA2Z')}
                  >
                    Striver A-Z
                  </button>
                </div>
              </div>

              <div className="landing-console-metrics">
                <div className="landing-console-orb">
                  <LiquidProgressCircle value={demoPercent} tone="emerald" size={88} />
                  <div>
                    <small>Today&apos;s Sprint</small>
                    <strong>{completedDemoIds.length}/{DEMO_TASKS.length} Solved</strong>
                  </div>
                </div>

                <div className="landing-pace-box">
                  <div className="landing-pace-row">
                    <span>Daily study pace</span>
                    <strong>{dailyHours.toFixed(2).replace(/\.00$/, '')} hrs/day</strong>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="4"
                    step="0.25"
                    value={dailyHours}
                    onChange={(e) => setDailyHours(Number(e.target.value))}
                    aria-label="Daily study hours"
                    className="landing-slider"
                  />
                  <div className="landing-pace-projection">
                    <span>Est. Finish: <b>{projection.finishLabel}</b></span>
                    <span>~{projection.problemsPerDay} q/day · {projection.totalWeeks} wks</span>
                  </div>
                </div>
              </div>

              <div className="landing-demo-list">
                <div className="landing-demo-list-head">
                  <span>Interactive Day 1 Queue — try checking items</span>
                  <span>{demoPercent}%</span>
                </div>
                {DEMO_TASKS.map((task) => {
                  const done = completedDemoIds.includes(task.id);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      className={`landing-demo-task ${done ? 'done' : ''}`}
                      onClick={() => toggleDemoTask(task.id)}
                    >
                      <span className={`landing-demo-check ${done ? 'checked' : ''}`} aria-hidden="true">
                        {done ? '✓' : ''}
                      </span>
                      <span className="landing-demo-task-main">
                        <strong>{task.title}</strong>
                        <small>{task.topic} · {task.diff}</small>
                      </span>
                      <span className="landing-demo-mins">{task.mins}m</span>
                    </button>
                  );
                })}
              </div>

              <div className="landing-console-footer">
                <button
                  type="button"
                  className="landing-btn-primary full"
                  onClick={() => handleStartAuth('register')}
                >
                  Save this {selectedSheet === 'striver180' ? 'Striver 180' : 'Striver A-Z'} roadmap →
                </button>
              </div>
            </TiltCard>
          </div>
        </section>

        <section className="landing-section" id="sheets">
          <div className="landing-section-head">
            <span className="landing-kicker">TWO COMPLETE CURATED TRACKS</span>
            <h2>Built around proven interview sheets</h2>
            <p>Start immediately with structured topic ordering, difficulty pacing, and built-in revision checkpoints.</p>
          </div>

          <div className="landing-sheet-grid">
            <TiltCard className="landing-sheet-card">
              <div className="landing-sheet-top">
                <span className="landing-badge">Fast Track · Interviews</span>
                <span className="landing-sheet-count">{striver180Count} Problems</span>
              </div>
              <h3>Striver SDE Sheet (180)</h3>
              <p>
                High-yield coding interview essentials across Arrays, Linked Lists, Recursion,
                Binary Search, Trees, Graphs, and Dynamic Programming.
              </p>
              <ul className="landing-sheet-points">
                <li>Ideal for 4–8 week placement sprints</li>
                <li>Auto-balanced sprints with pause/adjust recovery</li>
                <li>Cloud-synced notes and revision flags per problem</li>
              </ul>
              <button
                type="button"
                className="landing-btn-outline"
                onClick={() => handleStartAuth('register', 'striver180')}
              >
                Start Striver 180 plan
              </button>
            </TiltCard>

            <TiltCard className="landing-sheet-card featured">
              <div className="landing-sheet-top">
                <span className="landing-badge accent">Deep Mastery · Complete</span>
                <span className="landing-sheet-count">{striverAZCount} Problems</span>
              </div>
              <h3>Striver A-Z DSA Sheet</h3>
              <p>
                Step-by-step mastery from fundamentals and STL patterns through advanced Sliding
                Window, Heaps, Tries, Segment Trees, and DP.
              </p>
              <ul className="landing-sheet-points">
                <li>Designed for long-term DSA depth from basics up</li>
                <li>Real completion percentage &amp; liquid progress tracking</li>
                <li>Portable JSON backup export &amp; restore anytime</li>
              </ul>
              <button
                type="button"
                className="landing-btn-primary"
                onClick={() => handleStartAuth('register', 'striverA2Z')}
              >
                Start Striver A-Z plan
              </button>
            </TiltCard>
          </div>
        </section>

        <section className="landing-section" id="tour">
          <div className="landing-section-head">
            <span className="landing-kicker">INTERACTIVE PRODUCT TOUR</span>
            <h2>See how your daily workflow fits together</h2>
            <p>Click any step below to explore how Planli keeps you consistent from Day 1 to finish date.</p>
          </div>

          <div className="landing-tour-shell">
            <div className="landing-tour-tabs" role="tablist" aria-label="Product tour steps">
              {TOUR_STEPS.map((step, index) => (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={index === activeTourIndex}
                  className={`landing-tour-tab ${index === activeTourIndex ? 'active' : ''}`}
                  onClick={() => setActiveTourIndex(index)}
                >
                  <span className="landing-tour-num">{step.stepLabel}</span>
                  <div>
                    <strong>{step.title}</strong>
                    <small>{step.badge}</small>
                  </div>
                </button>
              ))}
            </div>

            <TiltCard className="landing-tour-preview">
              <div className="landing-tour-preview-top">
                <span className="landing-badge accent">{activeStep.badge}</span>
                <span className="landing-tour-icon">
                  {activeTourIndex === 0 && <SlidersIcon />}
                  {activeTourIndex === 1 && <StreakFlameIcon active size={20} />}
                  {activeTourIndex === 2 && <RefreshIcon />}
                  {activeTourIndex === 3 && <LayersIcon />}
                </span>
              </div>
              <h3>{activeStep.headline}</h3>
              <p>{activeStep.description}</p>
              <div className="landing-tour-metrics">
                {activeStep.metrics.map((metric) => (
                  <div key={metric.label} className="landing-tour-metric-card">
                    <small>{metric.label}</small>
                    <strong>{metric.value}</strong>
                  </div>
                ))}
              </div>
              <div className="landing-tour-cta-row">
                <button
                  type="button"
                  className="landing-btn-primary"
                  onClick={() => handleStartAuth('register')}
                >
                  Create verified account
                </button>
                <button
                  type="button"
                  className="landing-btn-ghost"
                  onClick={() => handleStartAuth('login')}
                >
                  Already have a plan? Sign in
                </button>
              </div>
            </TiltCard>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <div className="landing-footer-brand">
            <strong>Planli</strong>
            <span>Structured DSA planning · Striver 180 &amp; A-Z Tracker</span>
          </div>
          <div className="landing-footer-links">
            <button type="button" onClick={onOpenContact}>
              <MailIcon /> <span>Contact</span>
            </button>
            <button type="button" onClick={onOpenPrivacy}>
              <ShieldIcon /> <span>Privacy Policy</span>
            </button>
            <button type="button" onClick={() => handleStartAuth('login')}>
              <span>Sign in</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
