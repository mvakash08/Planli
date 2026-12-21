import React from 'react';
import { getSheetForPlan } from '../lib/constants';
import { MoonIcon, SunIcon, TimerIcon, TrashIcon } from './Icons';

export default function ProfileView({
  user,
  plans,
  activeId,
  theme,
  onToggleTheme,
  timerEnabled,
  timerDefaultMode,
  onToggleTimerEnabled,
  onChangeTimerDefaultMode,
  onSelectPlan,
  onOpenNewPlan,
  onRequestDeletePlan,
  onExportBackup,
  onImportBackup,
  onSignOut,
}) {
  const initial = (user?.displayName || user?.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="screen profile-screen">
      <header className="section-topbar">
        <div>
          <span className="hero-eyebrow">ACCOUNT &amp; PREFERENCES</span>
          <h1>Profile</h1>
          <p>Manage your plans, timer preferences, backups, and cloud sync.</p>
        </div>
      </header>

      {/* Account card */}
      <section className="surface-card profile-card">
        <div className="profile-user-row">
          <div className="profile-avatar-lg">{initial}</div>
          <div className="profile-user-info">
            <b>{user?.displayName || 'Planli Learner'}</b>
            <small>{user?.email || ''}</small>
          </div>
        </div>
        <button type="button" className="btn btn-danger-outline btn-sm" onClick={onSignOut}>
          Sign out
        </button>
      </section>

      {/* Appearance / Theme toggle */}
      <section className="surface-card settings-card">
        <div className="settings-head">
          <span className="qa-tile-icon violet">
            {theme === 'light' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
          </span>
          <div>
            <b>Appearance ({theme === 'light' ? 'Light Mode' : 'Dark Mode'})</b>
            <small>Switch between clean light and calm dark themes.</small>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={theme === 'light'}
            aria-label="Toggle light mode"
            className={`toggle-switch ${theme === 'light' ? 'on' : ''}`}
            onClick={onToggleTheme}
          >
            <i />
          </button>
        </div>
      </section>

      {/* Timer toggle & mode settings */}
      <section className="surface-card settings-card">
        <div className="settings-head">
          <span className="qa-tile-icon blue">
            <TimerIcon size={16} />
          </span>
          <div>
            <b>LeetCode-Style Timer</b>
            <small>Optionally time each question with Stopwatch or Countdown mode.</small>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={timerEnabled}
            className={`toggle-switch ${timerEnabled ? 'on' : ''}`}
            onClick={onToggleTimerEnabled}
          >
            <i />
          </button>
        </div>

        {timerEnabled && (
          <div className="timer-pref-row">
            <span>Default mode</span>
            <div className="filter-pills">
              <button
                type="button"
                className={`filter-pill ${timerDefaultMode === 'stopwatch' ? 'active' : ''}`}
                onClick={() => onChangeTimerDefaultMode('stopwatch')}
              >
                Stopwatch
              </button>
              <button
                type="button"
                className={`filter-pill ${timerDefaultMode === 'countdown' ? 'active' : ''}`}
                onClick={() => onChangeTimerDefaultMode('countdown')}
              >
                Countdown
              </button>
            </div>
          </div>
        )}
      </section>

      {/* All plans switcher */}
      <section className="surface-card plans-manage-card">
        <div className="plans-manage-head">
          <div>
            <b>Your Study Plans ({plans.length})</b>
            <small>Switch between independent Striver 180 and A-Z roadmaps.</small>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenNewPlan}>
            + New Plan
          </button>
        </div>

        <div className="plans-manage-list">
          {plans.map(p => {
            const pSheet = getSheetForPlan(p);
            const done = p.completedTaskIds?.length || 0;
            const total = pSheet.questions.length;
            const pct = total ? Math.round((done / total) * 100) : 0;
            const selected = p.id === activeId;

            return (
              <div key={p.id} className={`plan-manage-row ${selected ? 'selected' : ''}`}>
                <button type="button" className="plan-manage-main" onClick={() => onSelectPlan(p.id)}>
                  <div className="plan-manage-title">
                    <span className={`plan-dot ${selected ? 'active' : ''}`} />
                    <b>{p.name}</b>
                    <span className={`pill-inline ${p.sheetType === 'striverA2Z' ? 'green' : 'blue'}`}>
                      {p.sheetType === 'striverA2Z' ? 'A-Z' : '180'}
                    </span>
                  </div>
                  <small>
                    {done}/{total} done · {pct}% complete
                  </small>
                </button>
                <button
                  type="button"
                  className="plan-trash-btn"
                  title={`Delete ${p.name}`}
                  aria-label={`Delete ${p.name}`}
                  onClick={() => onRequestDeletePlan(p)}
                >
                  <TrashIcon size={15} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Backups */}
      <section className="surface-card backup-card">
        <b>Backup &amp; Restore</b>
        <p>Export all your plans, notes, starred questions, and timer logs as a JSON file.</p>
        <div className="backup-actions">
          <button type="button" className="btn btn-secondary" onClick={onExportBackup}>
            ↓ Export Backup
          </button>
          <label className="btn btn-secondary import-label">
            ↑ Import Backup
            <input type="file" accept=".json" onChange={onImportBackup} />
          </label>
        </div>
      </section>

      <p className="footer-note">
        Planli · Independent study planner, not affiliated with takeUforward or LeetCode.
      </p>
    </div>
  );
}
