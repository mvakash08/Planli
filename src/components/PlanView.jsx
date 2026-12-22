import React, { useEffect, useRef, useState } from 'react';
import TaskRow from './TaskRow';
import DayTopicGroups from './DayTopicGroups';
import {
  ArrowLeftIcon,
  CalendarIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  FlameIcon,
  LayersIcon,
  ListIcon,
  RefreshIcon,
  SearchIcon,
  SlidersIcon,
  TargetIcon,
  TimerIcon,
} from './Icons';
import {
  fmtDate,
  fmtDayBadge,
  fmtHours,
  fmtShortDate,
  fmtTimer,
  getSheetForPlan,
  today,
} from '../lib/constants';
import { getCompaniesForQuestion } from '../lib/companyLoader';

export default function PlanView({
  active,
  staticSchedule,
  realCompletionDate,
  currentSprintIdx,
  onChangeSprintIdx,
  expandedDay,
  onToggleDay,
  onJumpToToday,
  progress,
  completedCount,
  totalQuestionsCount,
  streakDays,
  timerEnabled,
  timerSession,
  onToggleTimerChip,
  activeTimerKey,
  onStartTimer,
  revisionQuestions,
  onToggleComplete,
  onToggleRevision,
  onSaveNote,
  noteTaskId,
  onToggleNoteTask,
  onBackHome,
  onOpenAdjust,
  onOpenSync,
  onOpenSprintDrawer,
  onOpenCompany,
  onOpenQuestionDetails,
  onExportBackup,
  onRequestDeletePlan,
}) {
  const [subTab, setSubTab] = useState('sprints'); // 'sprints' | 'revision'
  const [search, setSearch] = useState('');
  const [revSearch, setRevSearch] = useState('');
  const [revFilter, setRevFilter] = useState('all'); // 'all' | 'pending' | 'completed'
  const [menuOpen, setMenuOpen] = useState(false);
  const [chipTick, setChipTick] = useState(0);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = e => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  // Live ticking seconds right inside the Plan chip when timer is running
  useEffect(() => {
    if (!timerEnabled || !timerSession?.running) return;
    const id = window.setInterval(() => setChipTick(t => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerEnabled, timerSession?.running]);

  void chipTick;

  let chipTimeLabel = null;
  if (timerEnabled && timerSession) {
    const extra =
      timerSession.running && timerSession.startedAt
        ? Math.floor((Date.now() - timerSession.startedAt) / 1000)
        : 0;
    const elapsed = (timerSession.elapsedSeconds || 0) + Math.max(0, extra);
    const targetSecs = Math.max(60, (timerSession.targetMinutes || 25) * 60);
    const shown =
      timerSession.mode === 'countdown' ? Math.max(0, targetSecs - elapsed) : elapsed;
    chipTimeLabel = fmtTimer(shown);
  }

  const sheet = getSheetForPlan(active);
  const todayStr = today();
  const completedSet = new Set(active.completedTaskIds || []);
  const revisionSet = new Set(active.revisionTaskIds || []);
  const currentSprint = staticSchedule.sprints[currentSprintIdx] || staticSchedule.sprints[0];
  const finishDate = realCompletionDate || staticSchedule.completionDate;

  const qSearch = search.trim().toLowerCase();
  const filteredDays = currentSprint
    ? currentSprint.days.filter(
        day =>
          !qSearch ||
          day.questions.some(q => q.title.toLowerCase().includes(qSearch)) ||
          day.isPaused ||
          day.isRestDay
      )
    : [];

  const revSearchLower = revSearch.trim().toLowerCase();
  const revDoneCount = revisionQuestions.filter(q => completedSet.has(q.taskId)).length;
  const filteredRevision = revisionQuestions.filter(q => {
    const done = completedSet.has(q.taskId);
    if (revFilter === 'pending' && done) return false;
    if (revFilter === 'completed' && !done) return false;
    if (revSearchLower && !q.title.toLowerCase().includes(revSearchLower)) return false;
    return true;
  });

  return (
    <div className="screen plan-screen">
      {/* Top header */}
      <header className="detail-topbar">
        <button type="button" className="icon-circle-btn" onClick={onBackHome} aria-label="Back to home">
          <ArrowLeftIcon size={18} />
        </button>
        <h1>Plan Details</h1>
        <div className="menu-anchor" ref={menuRef}>
          <button
            type="button"
            className="icon-circle-btn"
            onClick={() => setMenuOpen(v => !v)}
            aria-label="More options"
            aria-expanded={menuOpen}
          >
            ⋮
          </button>
          {menuOpen && (
            <div className="dropdown-menu">
              <button type="button" onClick={() => { setMenuOpen(false); onOpenSprintDrawer(); }}>
                All Sprints ({staticSchedule.sprints.length})
              </button>
              <button type="button" onClick={() => { setMenuOpen(false); onOpenSync(); }}>
                Sync LC / TUF
              </button>
              <button type="button" onClick={() => { setMenuOpen(false); onOpenAdjust(); }}>
                Adjust Schedule
              </button>
              <button type="button" onClick={() => { setMenuOpen(false); onExportBackup(); }}>
                Export Backup JSON
              </button>
              <button type="button" className="danger-item" onClick={() => { setMenuOpen(false); onRequestDeletePlan(); }}>
                Delete Plan
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Plan hero summary */}
      <section className="plan-summary-card">
        <div className="plan-summary-top">
          <div className="plan-summary-icon">
            <LayersIcon size={21} />
          </div>
          <div className="plan-summary-info">
            <div className="plan-summary-title-row">
              <h2>{active.name}</h2>
              <span className="status-pill">
                <i />
                {progress === 100 ? 'Done' : 'In Progress'}
              </span>
            </div>
            <p>
              <span className={`pill-inline ${sheet.badgeColor === 'green' ? 'green' : 'blue'}`}>{sheet.shortBadge}</span>
              {fmtShortDate(active.startDate)} – {fmtDate(finishDate)} · {totalQuestionsCount} items
            </p>
          </div>
        </div>

        <div className="plan-progress-row">
          <div className="bar-track">
            <i style={{ width: `${progress}%` }} />
          </div>
          <strong>{progress}%</strong>
        </div>
      </section>

      {/* Quick chips strip */}
      <div className="chip-strip">
        <span className="action-chip streak-chip">
          <FlameIcon size={14} />
          <b>{streakDays}d STREAK</b>
        </span>

        <button
          type="button"
          className="action-chip today-jump-chip"
          onClick={() => {
            setSubTab('sprints');
            onJumpToToday();
          }}
          title="Jump straight to today's tasks"
        >
          <TargetIcon size={14} />
          <span>Today</span>
        </button>

        <button
          type="button"
          className="action-chip"
          onClick={onOpenSync}
          title="Sync progress from LeetCode & TakeUForward"
        >
          <RefreshIcon size={14} />
          <span>Sync LC / TUF</span>
        </button>

        <button
          type="button"
          className={`action-chip ${timerEnabled ? 'active-chip-indigo' : ''}`}
          onClick={onToggleTimerChip}
          title={
            timerEnabled
              ? timerSession?.running
                ? 'Timer running — click to pause'
                : 'Timer ready — click to start'
              : 'Turn on live stopwatch timer'
          }
        >
          <TimerIcon size={14} />
          <span className={chipTimeLabel ? 'timer-chip-mono' : ''}>
            {timerEnabled
              ? chipTimeLabel
                ? `${timerSession?.running ? '● ' : ''}${chipTimeLabel}`
                : 'Start Timer'
              : 'Timer: OFF'}
          </span>
        </button>

        <button type="button" className="action-chip" onClick={onOpenAdjust}>
          <SlidersIcon size={14} />
          <span>Adjust Plan</span>
        </button>
      </div>

      {/* Segmented pill tabs: Sprints | Revision */}
      <div className="segmented-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'sprints'}
          className={`seg-tab ${subTab === 'sprints' ? 'active' : ''}`}
          onClick={() => setSubTab('sprints')}
        >
          <CalendarIcon size={15} />
          <span>Sprints</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'revision'}
          className={`seg-tab ${subTab === 'revision' ? 'active' : ''}`}
          onClick={() => setSubTab('revision')}
        >
          <span className="seg-star">★</span>
          <span>Revision ({revisionQuestions.length})</span>
        </button>
      </div>

      {subTab === 'sprints' ? (
        <>
          {/* Sprint switcher + search */}
          <div className="sprint-bar">
            <div className="sprint-bar-left">
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                disabled={currentSprintIdx === 0}
                onClick={() => onChangeSprintIdx(Math.max(0, currentSprintIdx - 1))}
              >
                ←
              </button>
              <button type="button" className="sprint-label-btn" onClick={onOpenSprintDrawer}>
                <ListIcon size={14} />
                <span>
                  Sprint {currentSprintIdx + 1} / {staticSchedule.sprints.length}
                </span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                disabled={currentSprintIdx >= staticSchedule.sprints.length - 1}
                onClick={() => onChangeSprintIdx(Math.min(staticSchedule.sprints.length - 1, currentSprintIdx + 1))}
              >
                →
              </button>
            </div>

            <label className="search-pill">
              <SearchIcon size={14} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search questions…" />
            </label>
          </div>

          {/* Day cards */}
          <div className="day-card-list">
            {filteredDays.map(day => {
              const isToday = day.date === todayStr;
              const isOpen = expandedDay === day.date || Boolean(qSearch);
              const badge = fmtDayBadge(day.date);

              if (day.isPaused) {
                return (
                  <div key={day.date} id={`day-card-${day.date}`} className="day-card muted-day">
                    <div className="day-date-col">
                      <span>{badge.dow}</span>
                      <b>{badge.dm}</b>
                    </div>
                    <div className="day-card-main">
                      <span className="pill pill-amber">Paused</span>
                      <small>Tasks shifted forward</small>
                    </div>
                  </div>
                );
              }
              if (day.isRestDay || day.questions.length === 0) {
                return (
                  <div key={day.date} id={`day-card-${day.date}`} className="day-card muted-day">
                    <div className="day-date-col">
                      <span>{badge.dow}</span>
                      <b>{badge.dm}</b>
                    </div>
                    <div className="day-card-main">
                      <span className="pill pill-muted">Rest Day</span>
                      <small>No tasks scheduled</small>
                    </div>
                  </div>
                );
              }

              const dayQuestions = qSearch
                ? day.questions.filter(q => q.title.toLowerCase().includes(qSearch))
                : day.questions;
              const doneCnt = day.questions.filter(q => completedSet.has(q.taskId)).length;
              const pct = Math.round((doneCnt / day.questions.length) * 100);
              const allDone = doneCnt === day.questions.length;

              return (
                <article
                  key={day.date}
                  id={`day-card-${day.date}`}
                  className={`day-card ${allDone ? 'day-done' : ''} ${isToday ? 'day-today' : ''} ${isOpen ? 'day-expanded' : ''}`}
                >
                  <button
                    type="button"
                    className="day-card-head"
                    onClick={() => onToggleDay(day.date)}
                    aria-expanded={isOpen}
                  >
                    <div className="day-date-col">
                      <span>
                        {badge.dow}
                        {isToday && <em className="today-dot" title="Today" />}
                      </span>
                      <b>{badge.dm}</b>
                    </div>

                    <div className="day-card-mid">
                      <div className="day-card-info">
                        <span>
                          {day.questions.length} items · {fmtHours(day.estimatedMinutes)}
                        </span>
                        {isToday && <span className="pill pill-indigo-xs">Today</span>}
                      </div>
                      <div className="bar-track bar-sm">
                        <i className={allDone ? 'done' : ''} style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    <div className="day-card-right">
                      <div className="day-pct-stack">
                        {allDone && <CheckCircleIcon size={16} />}
                        <span className={allDone ? 'pct-done' : 'pct-normal'}>
                          {pct === 0 ? '0%' : pct === 100 ? '100%' : `${doneCnt}/${day.questions.length}`}
                        </span>
                      </div>
                      <span className={`day-chevron ${isOpen ? 'open' : ''}`}>
                        <ChevronRightIcon size={16} />
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="day-tasks-body">
                      <DayTopicGroups
                        dayDate={day.date}
                        questions={dayQuestions}
                        completedSet={completedSet}
                        forceExpandAll={Boolean(qSearch)}
                        renderQuestion={q => {
                          const companies = getCompaniesForQuestion(q.taskId, q.leetcodeUrl);
                          return (
                            <TaskRow
                              key={q.taskId}
                              question={q}
                              completed={completedSet.has(q.taskId)}
                              revision={revisionSet.has(q.taskId)}
                              noteOpen={noteTaskId === `task:${q.taskId}`}
                              noteValue={active.notes?.[q.taskId] || ''}
                              loggedMinutes={Math.round(Number(active.actualMinutes?.[q.taskId] || 0))}
                              companies={companies}
                              timerEnabled={timerEnabled}
                              timerActive={activeTimerKey === `task:${q.taskId}`}
                              sheetType={active.sheetType}
                              onComplete={() => onToggleComplete(q.taskId)}
                              onRevision={() => onToggleRevision(q.taskId)}
                              onNoteToggle={() => onToggleNoteTask(`task:${q.taskId}`)}
                              onSaveNote={text => onSaveNote(q.taskId, text)}
                              onStartTimer={() => onStartTimer(`task:${q.taskId}`, q.taskId, q.title, q.estimatedMinutes)}
                              onOpenCompany={onOpenCompany}
                              onOpenDetails={() => onOpenQuestionDetails(q)}
                            />
                          );
                        }}
                      />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      ) : (
        <section className="revision-card">
          <div className="rev-toolbar">
            <label className="search-pill">
              <SearchIcon size={14} />
              <input value={revSearch} onChange={e => setRevSearch(e.target.value)} placeholder="Search starred…" />
            </label>
            <div className="filter-pills">
              <button type="button" className={`filter-pill ${revFilter === 'all' ? 'active' : ''}`} onClick={() => setRevFilter('all')}>
                All ({revisionQuestions.length})
              </button>
              <button type="button" className={`filter-pill ${revFilter === 'pending' ? 'active' : ''}`} onClick={() => setRevFilter('pending')}>
                Pending ({revisionQuestions.length - revDoneCount})
              </button>
              <button type="button" className={`filter-pill ${revFilter === 'completed' ? 'active' : ''}`} onClick={() => setRevFilter('completed')}>
                Done ({revDoneCount})
              </button>
            </div>
          </div>

          <div className="rev-body">
            {revisionQuestions.length === 0 ? (
              <div className="empty-state">
                <div className="empty-star">☆</div>
                <b>No questions starred yet</b>
                <p>Tap the ☆ icon beside any question in your sprint schedule to save it here for quick revision.</p>
              </div>
            ) : filteredRevision.length === 0 ? (
              <div className="empty-state">
                <b>No matching questions</b>
                <p>Try clearing your search or switching the filter above.</p>
              </div>
            ) : (
              filteredRevision.map(q => {
                const companies = getCompaniesForQuestion(q.taskId, q.leetcodeUrl);
                return (
                  <TaskRow
                    key={q.taskId}
                    question={q}
                    completed={completedSet.has(q.taskId)}
                    revision={revisionSet.has(q.taskId)}
                    noteOpen={noteTaskId === `rev:${q.taskId}`}
                    noteValue={active.notes?.[q.taskId] || ''}
                    loggedMinutes={Math.round(Number(active.actualMinutes?.[q.taskId] || 0))}
                    companies={companies}
                    timerEnabled={timerEnabled}
                    timerActive={activeTimerKey === `task:${q.taskId}`}
                    sheetType={active.sheetType}
                    onComplete={() => onToggleComplete(q.taskId)}
                    onRevision={() => onToggleRevision(q.taskId)}
                    onNoteToggle={() => onToggleNoteTask(`rev:${q.taskId}`)}
                    onSaveNote={text => onSaveNote(q.taskId, text)}
                    onStartTimer={() => onStartTimer(`task:${q.taskId}`, q.taskId, q.title, q.estimatedMinutes)}
                    onOpenCompany={onOpenCompany}
                    onOpenDetails={() => onOpenQuestionDetails(q)}
                  />
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Subtle progress footer */}
      <div className="tip-banner">
        <p>
          {progress === 100
            ? 'Every question in this plan is completed.'
            : `${progress}% through this plan — ${completedCount} of ${totalQuestionsCount} questions completed.`}
        </p>
      </div>
    </div>
  );
}
