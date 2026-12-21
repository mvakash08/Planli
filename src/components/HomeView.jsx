import React, { useState } from 'react';
import {
  BarsIcon,
  BuildingIcon,
  CalendarIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  FlameIcon,
  MoonIcon,
  PlayIcon,
  PlusIcon,
  RefreshIcon,
  SlidersIcon,
  SunIcon,
} from './Icons';
import {
  buildStaticSchedule,
  fmtDate,
  fmtDayBadge,
  fmtHours,
  fmtShortDate,
  getSheetForPlan,
  today,
} from '../lib/constants';

export default function HomeView({
  user,
  active,
  plans,
  activeId,
  staticSchedule,
  realCompletionDate,
  progress,
  completedCount,
  totalQuestionsCount,
  studyMinutes,
  nextDay,
  overdueCount = 0,
  companiesCount,
  theme,
  onToggleTheme,
  onOpenPlan,
  onSelectPlan,
  onOpenNewPlan,
  onOpenDay,
  onOpenAdjust,
  onOpenSync,
  onOpenCompanies,
  onOpenProfile,
}) {
  const [actionsOpen, setActionsOpen] = useState(true);

  const userInitial = (user?.displayName || user?.email || 'U').trim().charAt(0).toUpperCase();
  const nextBadge = nextDay ? fmtDayBadge(nextDay.date) : null;
  const finishDate = realCompletionDate || staticSchedule.completionDate;
  const todayStr = today();
  const completedSet = new Set(active.completedTaskIds || []);
  const nextIsToday = nextDay?.date === todayStr;
  const nextPending = nextDay ? nextDay.questions.filter(q => !completedSet.has(q.taskId)) : [];
  const nextPendingMins = nextPending.reduce((s, q) => s + (q.estimatedMinutes || 0), 0);

  return (
    <div className="screen home-screen">
      {/* Top header */}
      <header className="home-topbar">
        <div className="home-brand">
          <div className="brand-mark">P</div>
          <div>
            <b>Planli</b>
            <small>Your Study Space</small>
          </div>
        </div>
        <div className="home-topbar-actions">
          <button
            type="button"
            className="icon-circle-btn"
            onClick={onToggleTheme}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? <MoonIcon size={17} /> : <SunIcon size={17} />}
          </button>
          <button
            type="button"
            className="avatar-btn"
            onClick={onOpenProfile}
            title="Account, plans & settings"
            aria-label="Open profile and settings"
          >
            {userInitial}
          </button>
        </div>
      </header>

      <div className="home-grid">
        {/* Hero active plan card */}
        <button type="button" className="hero-plan-card" onClick={onOpenPlan}>
          <div className="hero-plan-icon">
            <CalendarIcon size={22} />
          </div>
          <div className="hero-plan-main">
            <div className="hero-plan-top">
              <span className="hero-eyebrow">Active Plan</span>
              <span className="status-pill">
                <i />
                {progress === 100 ? 'Completed' : 'In Progress'}
              </span>
            </div>
            <h2>{active.name}</h2>
            <p>
              {fmtShortDate(active.startDate)} – {fmtDate(finishDate)} · {totalQuestionsCount} items
            </p>
          </div>
          <span className="hero-chevron">
            <ChevronRightIcon size={18} />
          </span>
        </button>

        {/* Compact 3-stat card */}
        <section className="tri-stats-card" aria-label="Study summary">
          <div className="tri-stat">
            <span className="tri-icon">
              <CheckCircleIcon size={20} />
            </span>
            <strong>{progress}%</strong>
            <small>Overall Progress</small>
          </div>
          <div className="tri-stat">
            <span className="tri-icon">
              <BarsIcon size={20} />
            </span>
            <strong>
              {completedCount} <span>/ {totalQuestionsCount}</span>
            </strong>
            <small>Questions Done</small>
          </div>
          <div className="tri-stat">
            <span className="tri-icon">
              <FlameIcon size={20} />
            </span>
            <strong>{fmtHours(studyMinutes)}</strong>
            <small>Total Study Time</small>
          </div>
        </section>

        {/* Collapsible Quick Actions */}
        <section className="surface-card quick-actions-card">
          <button
            type="button"
            className="surface-head-btn"
            onClick={() => setActionsOpen(v => !v)}
            aria-expanded={actionsOpen}
          >
            <div className="surface-head-title">
              <b>Quick Actions</b>
            </div>
            <span className={`qa-chevron ${actionsOpen ? 'open' : ''}`}>
              <ChevronDownIcon size={16} />
            </span>
          </button>

          {actionsOpen && (
            <div className="qa-grid">
              <button type="button" className="qa-tile" onClick={onOpenPlan}>
                <span className="qa-tile-icon blue">
                  <PlayIcon size={16} />
                </span>
                <span>Continue Plan</span>
              </button>
              <button type="button" className="qa-tile" onClick={onOpenSync}>
                <span className="qa-tile-icon green">
                  <RefreshIcon size={16} />
                </span>
                <span>Sync LC / TUF</span>
              </button>
              <button type="button" className="qa-tile" onClick={onOpenAdjust}>
                <span className="qa-tile-icon violet">
                  <SlidersIcon size={16} />
                </span>
                <span>Adjust Plan</span>
              </button>
              <button type="button" className="qa-tile" onClick={onOpenCompanies}>
                <span className="qa-tile-icon teal">
                  <BuildingIcon size={16} />
                </span>
                <span>{companiesCount} Companies</span>
              </button>
            </div>
          )}
        </section>

        {/* All Created Plans List (replaces Study Journey graph) */}
        <section className="surface-card all-plans-card">
          <div className="all-plans-head">
            <div className="surface-head-title">
              <BarsIcon size={18} />
              <b>Your Plans ({plans.length})</b>
            </div>
            <button type="button" className="btn btn-secondary btn-xs" onClick={onOpenNewPlan}>
              <PlusIcon size={13} />
              <span>New Plan</span>
            </button>
          </div>

          <div className="home-plans-list">
            {plans.map(p => {
              const pSheet = getSheetForPlan(p);
              const done = p.completedTaskIds?.length || 0;
              const total = pSheet.questions.length;
              const pct = total ? Math.round((done / total) * 100) : 0;
              const isSelected = p.id === activeId;
              const pSched = isSelected
                ? staticSchedule
                : buildStaticSchedule({
                    questions: pSheet.questions,
                    startDate: p.startDate,
                    availability: p.availability,
                    pausedDates: p.pausedDates || [],
                  });

              return (
                <button
                  key={p.id}
                  type="button"
                  className={`home-plan-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => onSelectPlan(p.id, true)}
                >
                  <div className="home-plan-item-top">
                    <div className="home-plan-item-title">
                      <span className={`plan-dot ${isSelected ? 'active' : ''}`} />
                      <b>{p.name}</b>
                      <span className={`pill-inline ${p.sheetType === 'striverA2Z' ? 'green' : 'blue'}`}>
                        {p.sheetType === 'striverA2Z' ? 'A-Z' : '180'}
                      </span>
                    </div>
                    <strong className={pct === 100 ? 'pct-done' : 'pct-normal'}>{pct}%</strong>
                  </div>

                  <div className="bar-track bar-sm">
                    <i className={pct === 100 ? 'done' : ''} style={{ width: `${pct}%` }} />
                  </div>

                  <div className="home-plan-item-meta">
                    <span>
                      {done} / {total} questions done
                    </span>
                    <span>Target: {fmtShortDate(pSched.completionDate)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Upcoming schedule preview */}
        <section className="surface-card upcoming-card">
          <div className="upcoming-head">
            <div className="surface-head-title">
              <span className="upcoming-cal">
                <CalendarIcon size={15} />
              </span>
              <b>{nextIsToday ? "Today's Schedule" : 'Upcoming Schedule'}</b>
            </div>
            <button type="button" className="text-link" onClick={onOpenPlan}>
              See All <ChevronRightIcon size={13} />
            </button>
          </div>

          {nextDay ? (
            <button
              type="button"
              className="upcoming-row"
              onClick={() => onOpenDay(nextDay.date)}
            >
              <div className="upcoming-date-box">
                <span>{nextIsToday ? 'Today' : nextBadge.dow}</span>
                <b>{nextBadge.dm}</b>
              </div>
              <div className="upcoming-meta">
                <b>
                  {nextPending.length > 0
                    ? `${nextPending.length} left · ${fmtHours(nextPendingMins)}`
                    : `${nextDay.questions.length} items · Done`}
                </b>
                <small>
                  {active.name}
                  {overdueCount > 0 ? ` · ${overdueCount} pending from earlier` : ''}
                </small>
              </div>
              <span className="upcoming-play">
                <PlayIcon size={14} />
              </span>
            </button>
          ) : (
            <div className="upcoming-empty">All scheduled days completed!</div>
          )}
        </section>
      </div>
    </div>
  );
}
