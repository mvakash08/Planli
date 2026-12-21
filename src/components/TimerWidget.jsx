import React, { useEffect, useState } from 'react';
import { fmtTimer } from '../lib/constants';
import { PlayIcon, PauseIcon, ResetIcon, TimerIcon, CloseIcon } from './Icons';

export default function TimerWidget({
  enabled,
  session,
  onToggleRun,
  onSwitchMode,
  onReset,
  onSaveAndClose,
}) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled || !session?.running) return;
    const id = window.setInterval(() => setTick(t => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [enabled, session?.running]);

  if (!enabled || !session) return null;

  const extra = session.running && session.startedAt ? Math.floor((Date.now() - session.startedAt) / 1000) : 0;
  const elapsedSeconds = (session.elapsedSeconds || 0) + Math.max(0, extra);
  const targetSeconds = Math.max(60, (session.targetMinutes || 25) * 60);
  const displaySeconds =
    session.mode === 'countdown' ? Math.max(0, targetSeconds - elapsedSeconds) : elapsedSeconds;
  const isOver = session.mode === 'countdown' && elapsedSeconds >= targetSeconds;

  void tick;

  const hrs = Math.floor(displaySeconds / 3600);
  const mins = Math.floor((displaySeconds % 3600) / 60);
  const secs = displaySeconds % 60;
  const humanLabel =
    hrs > 0 ? `${hrs}h ${mins}m ${secs}s` : mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;

  return (
    <div className={`timer-dock ${session.running ? 'running' : ''} ${isOver ? 'overtime' : ''}`} role="region" aria-label="Study timer">
      <div className="timer-dock-info">
        <div className="timer-dock-icon">
          <TimerIcon size={15} />
        </div>
        <div className="timer-dock-meta">
          <b title={session.title}>{session.title}</b>
          <div className="timer-mode-row">
            <button
              type="button"
              className={`timer-mode-pill ${session.mode === 'stopwatch' ? 'active' : ''}`}
              onClick={() => onSwitchMode('stopwatch')}
            >
              Stopwatch
            </button>
            <button
              type="button"
              className={`timer-mode-pill ${session.mode === 'countdown' ? 'active' : ''}`}
              onClick={() => onSwitchMode('countdown')}
            >
              {session.targetMinutes || 25}m Countdown
            </button>
          </div>
        </div>
      </div>

      <div className="timer-dock-controls">
        <div className="timer-readout-wrap">
          <span className="timer-readout-label">
            {session.mode === 'countdown' ? (isOver ? 'TIME UP' : 'LEFT') : 'ELAPSED'} · {humanLabel}
          </span>
          <span className={`timer-readout ${isOver ? 'overtime' : ''}`}>
            {isOver ? '00:00' : fmtTimer(displaySeconds)}
          </span>
        </div>

        <button
          type="button"
          className="timer-ctrl-btn primary"
          onClick={onToggleRun}
          title={session.running ? 'Pause timer' : 'Resume timer'}
          aria-label={session.running ? 'Pause timer' : 'Resume timer'}
        >
          {session.running ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
        </button>

        <button
          type="button"
          className="timer-ctrl-btn"
          onClick={onReset}
          title="Reset timer"
          aria-label="Reset timer"
        >
          <ResetIcon size={14} />
        </button>

        <button
          type="button"
          className="timer-ctrl-btn"
          onClick={onSaveAndClose}
          title="Save elapsed time & close"
          aria-label="Save elapsed time and close"
        >
          <CloseIcon size={15} />
        </button>
      </div>
    </div>
  );
}
