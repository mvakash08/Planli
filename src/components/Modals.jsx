import React from 'react';
import { WEEK, fmtDate, fmtShortDate } from '../lib/constants';
import { weeklyMinutes } from '../lib/scheduler';
import { CloseIcon } from './Icons';

export function NewPlanModal({
  canClose,
  sheetType,
  setSheetType,
  name,
  setName,
  startDate,
  setStartDate,
  hours,
  setHours,
  onClose,
  onCreate,
}) {
  return (
    <div className="modal-backdrop" onClick={() => { if (canClose) onClose(); }}>
      <section className="modal-card modal-lg" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="hero-eyebrow">NEW ROADMAP</span>
            <h2>{canClose ? 'Create a study plan' : 'Set up your study plan'}</h2>
            <p>Pick your target sheet, starting date, and daily study time.</p>
          </div>
          {canClose && (
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <CloseIcon size={18} />
            </button>
          )}
        </div>

        <div className="modal-body">
          <span className="field-group-title">1. Choose problem sheet</span>
          <div className="sheet-cards-grid">
            <button
              type="button"
              className={`sheet-card ${sheetType === 'striver180' ? 'selected' : ''}`}
              onClick={() => {
                setSheetType('striver180');
                if (!name || name === 'Striver A-Z' || name === 'My Striver A-Z Plan') setName('Striver 180');
              }}
            >
              <div className="sheet-card-top">
                <span className="sheet-radio">{sheetType === 'striver180' && <i />}</span>
                <span className="pill pill-indigo">179 Qs</span>
              </div>
              <h3>Striver 180 Sheet</h3>
              <p>Master DSA Patterns · Core Interview Track</p>
            </button>

            <button
              type="button"
              className={`sheet-card ${sheetType === 'striverA2Z' ? 'selected' : ''}`}
              onClick={() => {
                setSheetType('striverA2Z');
                if (!name || name === 'Striver 180' || name === 'My Striver 180 Plan') setName('Striver A-Z');
              }}
            >
              <div className="sheet-card-top">
                <span className="sheet-radio">{sheetType === 'striverA2Z' && <i />}</span>
                <span className="pill pill-green">496 Topics</span>
              </div>
              <h3>Striver A-Z Sheet</h3>
              <p>Complete DSA Roadmap · Basics to Hard</p>
            </button>
          </div>

          <label className="field-label">
            <span>2. Plan name</span>
            <input value={name} onChange={e => setName(e.target.value)} placeholder={sheetType === 'striverA2Z' ? 'Striver A-Z' : 'Striver 180'} />
          </label>

          <label className="field-label">
            <span>3. Starting date</span>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
          </label>

          <div className="field-label">
            <span>4. Daily time dedicated</span>
            <div className="commitment-picker">
              <div className="stepper">
                <button type="button" onClick={() => setHours(h => Math.max(0.5, Math.round((h - 0.1) * 10) / 10))}>−</button>
                <b>{hours.toFixed(1)}</b>
                <small>h/day</small>
                <button type="button" onClick={() => setHours(h => Math.min(16, Math.round((h + 0.1) * 10) / 10))}>+</button>
              </div>
              <div className="filter-pills">
                {[1.5, 2.0, 2.2, 2.5, 3.0, 4.0].map(val => (
                  <button
                    key={val}
                    type="button"
                    className={`filter-pill ${Math.abs(hours - val) < 0.05 ? 'active' : ''}`}
                    onClick={() => setHours(val)}
                  >
                    {val}h
                  </button>
                ))}
              </div>
            </div>
            <div className="commitment-calc">
              Weekly commitment: <b>{(hours * 7).toFixed(1)} hours</b> ({Math.round(hours * 60)} mins/day)
            </div>
          </div>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn btn-primary btn-full" onClick={onCreate}>
            Finalize &amp; Start {sheetType === 'striverA2Z' ? 'A-Z' : '180'} Plan →
          </button>
        </div>
      </section>
    </div>
  );
}

export function AdjustModal({
  sheetName,
  currentAvailability,
  draftStartDate,
  setDraftStartDate,
  draftAvailability,
  setDraftAvailability,
  draftPauseDates,
  setDraftPauseDates,
  pauseDate,
  setPauseDate,
  onClose,
  onPreview,
}) {
  const weeklyHrs = weeklyMinutes(draftAvailability) / 60;
  const origWeeklyHrs = weeklyMinutes(currentAvailability || {}) / 60;

  const fmtMins = mins => {
    const v = Math.max(0, Math.round(Number(mins) || 0));
    const h = Math.floor(v / 60);
    const m = v % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  };

  const hasDiff = WEEK.some(
    ([key]) => Math.round(Number(draftAvailability?.[key] || 0)) !== Math.round(Number(currentAvailability?.[key] || 0))
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal-card modal-lg" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="hero-eyebrow">PLAN ADJUSTMENT · {sheetName}</span>
            <h2>Update your schedule</h2>
            <p>Currently allocated: <b>{origWeeklyHrs.toFixed(1)} hrs/wk</b> across 7 days.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="modal-body">
          <label className="field-label" style={{ marginTop: 0 }}>
            <span>Start date</span>
            <input type="date" value={draftStartDate} onChange={e => setDraftStartDate(e.target.value)} />
          </label>

          <div className="avail-head-row">
            <span className="field-group-title" style={{ margin: 0 }}>
              Daily availability ({weeklyHrs.toFixed(1)} hrs/wk)
            </span>
            {hasDiff && (
              <button
                type="button"
                className="text-link-subtle"
                onClick={() => setDraftAvailability({ ...(currentAvailability || {}) })}
              >
                Reset to current
              </button>
            )}
          </div>

          <div className="availability-list">
            {WEEK.map(([key, label]) => {
              const val = Math.round(Number(draftAvailability?.[key] || 0));
              const origVal = Math.round(Number(currentAvailability?.[key] || 0));
              const changed = val !== origVal;
              return (
                <div key={key} className={`availability-row ${changed ? 'changed' : ''}`}>
                  <div className="avail-day-col">
                    <b>{label}</b>
                    <small>
                      {changed ? `Current: ${fmtMins(origVal)}` : `Allocated: ${fmtMins(origVal)}`}
                    </small>
                  </div>
                  <div className="stepper">
                    <button type="button" onClick={() => setDraftAvailability(prev => ({ ...prev, [key]: Math.max(0, val - 15) }))}>−</button>
                    <b>{fmtMins(val)}</b>
                    <button type="button" onClick={() => setDraftAvailability(prev => ({ ...prev, [key]: Math.min(960, val + 15) }))}>+</button>
                  </div>
                </div>
              );
            })}
          </div>

          <span className="field-group-title" style={{ marginTop: 18 }}>Pause days</span>
          <div className="pause-inline-row">
            <input type="date" value={pauseDate} onChange={e => setPauseDate(e.target.value)} />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                if (pauseDate) setDraftPauseDates(prev => (prev.includes(pauseDate) ? prev : [...prev, pauseDate].sort()));
              }}
            >
              + Add pause
            </button>
          </div>
          {draftPauseDates.length > 0 && (
            <div className="pause-chips" style={{ marginTop: 10 }}>
              {draftPauseDates.map(d => (
                <button key={d} type="button" className="pause-chip" onClick={() => setDraftPauseDates(prev => prev.filter(x => x !== d))}>
                  {fmtDate(d)} ×
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="modal-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={weeklyHrs === 0} onClick={onPreview}>
            Preview changes →
          </button>
        </div>
      </section>
    </div>
  );
}

export function PreviewModal({
  sheetName,
  currentSchedule,
  draftSchedule,
  newWeeklyHours,
  remainingQuestions,
  onBack,
  onClose,
  onConfirm,
}) {
  const daysDelta = Math.round(
    (new Date(`${draftSchedule.completionDate}T12:00:00`) - new Date(`${currentSchedule.completionDate}T12:00:00`)) /
      86400000
  );

  return (
    <div className="modal-backdrop" onClick={onBack}>
      <section className="modal-card modal-lg" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="hero-eyebrow">CHANGE PREVIEW · {sheetName}</span>
            <h2>Review before confirming</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="preview-metrics">
            <div><span>New pace</span><b>{newWeeklyHours.toFixed(1)} hrs/wk</b></div>
            <div><span>New finish</span><b>{fmtDate(draftSchedule.completionDate)}</b></div>
            <div><span>Total sprints</span><b>{draftSchedule.sprints.length}</b></div>
          </div>

          <div className="change-summary">
            <div className="change-head">
              <div>
                <span>WHAT WILL CHANGE</span>
                <b>
                  {daysDelta < 0
                    ? `Your plan finishes ${Math.abs(daysDelta)} days earlier.`
                    : daysDelta > 0
                    ? `Your plan finishes ${daysDelta} days later.`
                    : 'Your estimated finish date stays the same.'}
                </b>
              </div>
              <span className={`pill ${daysDelta <= 0 ? 'pill-green' : 'pill-muted'}`}>
                {daysDelta === 0 ? 'No change' : `${daysDelta > 0 ? '+' : ''}${daysDelta}d`}
              </span>
            </div>
            <div className="change-notes">
              <div>✓ Completed questions, notes, and revision stars stay protected.</div>
              <div>↻ {currentSchedule.sprints.length} sprints regrouped around {remainingQuestions} remaining items.</div>
            </div>
          </div>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn btn-secondary" onClick={onBack}>Back</button>
          <button type="button" className="btn btn-primary" onClick={onConfirm}>Confirm adjustment</button>
        </div>
      </section>
    </div>
  );
}

export function SprintDrawer({ sheetName, sprints, currentSprintIdx, completedIds, onSelectSprint, onClose }) {
  const doneSet = new Set(completedIds || []);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal-card modal-md" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="hero-eyebrow">ALL SPRINTS · {sheetName}</span>
            <h2>Your roadmap</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="modal-body sprint-drawer-list">
          {sprints.map((s, idx) => {
            const done = s.days.reduce((n, d) => n + d.questions.filter(q => doneSet.has(q.taskId)).length, 0);
            const pct = s.questionCount ? Math.round((done / s.questionCount) * 100) : 0;
            const isCurrent = idx === currentSprintIdx;
            const isDone = s.questionCount > 0 && done === s.questionCount;

            return (
              <button
                key={s.sprintNumber}
                type="button"
                className={`sprint-summary-row ${isCurrent ? 'current' : ''}`}
                onClick={() => {
                  onSelectSprint(idx);
                  onClose();
                }}
              >
                <div>
                  <b>Sprint {s.sprintNumber}</b>
                  <small>
                    {fmtShortDate(s.startDate)} – {fmtShortDate(s.endDate)}
                  </small>
                </div>
                <div className="ssrow-right">
                  <span>{done}/{s.questionCount}</span>
                  <div className="bar-track bar-xs">
                    <i className={isDone ? 'done' : ''} style={{ width: `${pct}%` }} />
                  </div>
                  <strong>{pct}%</strong>
                  {isCurrent && <span className="pill pill-indigo-xs">Now</span>}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function DeleteConfirmModal({ plan, onCancel, onConfirm }) {
  if (!plan) return null;
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <section className="modal-card modal-sm confirm-border" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2>Delete &ldquo;{plan.name}&rdquo;?</h2>
            <p>This action cannot be undone.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="modal-body">
          <p className="confirm-copy">
            All progress, completed checkboxes, personal notes, and timer history for this plan will be permanently removed from your account.
          </p>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>Keep Plan</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>Yes, Delete</button>
        </div>
      </section>
    </div>
  );
}
