import React, { useEffect, useRef, useState } from 'react';
import { fmtTimerHMS } from '../lib/constants';
import { PauseIcon, PlayIcon } from './Icons';

function StopwatchGlyph({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 10v3.5l2.2 1.8" />
      <path d="M9.5 2.5h5" />
      <path d="M12 2.5V6" />
      <path d="m17.5 7.5 1.8-1.8" />
    </svg>
  );
}

function CountdownGlyph({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4.5A8.5 8.5 0 1 1 5.6 7.4" />
      <path d="M12 8.5v4.5l3 2" />
      <path d="M12 4.5v2" />
    </svg>
  );
}

function ChevronLeftSmall({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function ResetArrowsIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 0 1 15.3-6.4L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.3 6.4L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  );
}

function KebabIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="5.5" r="1.9" />
      <circle cx="12" cy="12" r="1.9" />
      <circle cx="12" cy="18.5" r="1.9" />
    </svg>
  );
}

const PRESET_MINUTES = [15, 25, 45, 60];

export default function TimerWidget({
  session,
  defaultMode = 'stopwatch',
  floating = false,
  onExpandedChange,
  onStartSession,
  onToggleRun,
  onSwitchMode,
  onReset,
  onSaveAndClose,
}) {
  const [tick, setTick] = useState(0);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [pickedMode, setPickedMode] = useState(defaultMode === 'countdown' ? 'countdown' : 'stopwatch');
  const [pickedMinutes, setPickedMinutes] = useState(25);
  const wrapRef = useRef(null);
  const prevSessionKeyRef = useRef(session?.key || null);

  // Sync chooser default whenever popover opens without an active session
  useEffect(() => {
    if (popoverOpen && !session) {
      setPickedMode(defaultMode === 'countdown' ? 'countdown' : 'stopwatch');
    }
  }, [popoverOpen, session, defaultMode]);

  // Auto-expand when a new question timer session starts
  useEffect(() => {
    const nextKey = session?.key || null;
    if (nextKey && nextKey !== prevSessionKeyRef.current) {
      setCollapsed(false);
      setPopoverOpen(false);
      setMenuOpen(false);
    }
    if (!nextKey) {
      setCollapsed(false);
      setMenuOpen(false);
    }
    prevSessionKeyRef.current = nextKey;
  }, [session?.key]);

  // Notify parent header so mobile title can adapt cleanly
  useEffect(() => {
    if (onExpandedChange) {
      onExpandedChange(Boolean(session && !collapsed));
    }
  }, [session, collapsed, onExpandedChange]);

  // Live 1-second tick only while actively running
  useEffect(() => {
    if (!session?.running) return;
    const id = window.setInterval(() => setTick(t => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [session?.running]);

  // Close popover / more menu on outside click or Escape
  useEffect(() => {
    if (!popoverOpen && !menuOpen) return;
    const onPointerDown = e => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setPopoverOpen(false);
        setMenuOpen(false);
      }
    };
    const onKeyDown = e => {
      if (e.key === 'Escape') {
        setPopoverOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [popoverOpen, menuOpen]);

  void tick;

  const extra =
    session?.running && session?.startedAt
      ? Math.floor((Date.now() - session.startedAt) / 1000)
      : 0;
  const elapsedSeconds = (session?.elapsedSeconds || 0) + Math.max(0, extra);
  const targetMinutes = Math.max(1, Number(session?.targetMinutes) || 25);
  const targetSeconds = targetMinutes * 60;
  const isCountdown = session?.mode === 'countdown';
  const displaySeconds = isCountdown ? Math.max(0, targetSeconds - elapsedSeconds) : elapsedSeconds;
  const isOver = Boolean(session && isCountdown && elapsedSeconds >= targetSeconds);

  const handleStartPicked = () => {
    const clamped = Math.min(240, Math.max(1, Math.round(Number(pickedMinutes) || 25)));
    setPopoverOpen(false);
    setCollapsed(false);
    onStartSession(pickedMode, clamped);
  };

  // Running/paused expanded inline pill (matches LC's exact compact bar)
  if (session && !collapsed) {
    return (
      <div
        ref={wrapRef}
        className={`lc-timer-anchor ${floating ? 'floating' : ''}`}
      >
        <div
          className={`lc-timer-pill ${session.running ? 'running' : 'paused'} ${isCountdown ? 'mode-countdown' : 'mode-stopwatch'} ${isOver ? 'overtime' : ''}`}
          role="region"
          aria-label="Study timer"
          title={`${session.title}${isCountdown ? ` · ${targetMinutes}m Timer` : ' · Stopwatch'}`}
        >
          <button
            type="button"
            className="lc-pill-collapse"
            onClick={() => {
              setMenuOpen(false);
              setCollapsed(true);
            }}
            title="Minimize timer"
            aria-label="Minimize timer"
          >
            <ChevronLeftSmall size={14} />
          </button>

          <button
            type="button"
            className="lc-pill-play"
            onClick={onToggleRun}
            title={session.running ? 'Pause' : 'Resume'}
            aria-label={session.running ? 'Pause timer' : 'Resume timer'}
          >
            {session.running ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
          </button>

          <button
            type="button"
            className="lc-pill-time"
            onClick={onToggleRun}
            title={session.running ? `${session.title} — click to pause` : `${session.title} — click to resume`}
          >
            {isOver ? '00:00:00' : fmtTimerHMS(displaySeconds)}
          </button>

          <div className="lc-pill-group">
            <button
              type="button"
              className="lc-pill-sub-btn"
              onClick={onReset}
              title="Reset"
              aria-label="Reset timer"
            >
              <ResetArrowsIcon size={13} />
            </button>
            <span className="lc-pill-divider" aria-hidden="true" />
            <button
              type="button"
              className="lc-pill-sub-btn"
              onClick={() => setMenuOpen(v => !v)}
              title="Timer options"
              aria-label="Timer options"
              aria-expanded={menuOpen}
            >
              <KebabIcon size={13} />
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="lc-timer-menu" role="menu">
            <div className="lc-timer-menu-head">
              <b title={session.title}>{session.title}</b>
              <small>{isCountdown ? `${targetMinutes}m Timer` : 'Stopwatch'}{isOver ? ' · Time up' : session.running ? ' · Running' : ' · Paused'}</small>
            </div>
            <div className="lc-timer-menu-sep" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onSwitchMode(isCountdown ? 'stopwatch' : 'countdown', targetMinutes);
              }}
            >
              {isCountdown ? 'Switch to Stopwatch' : `Switch to Timer (${targetMinutes}m)`}
            </button>
            {isCountdown && (
              <div className="lc-menu-presets">
                {PRESET_MINUTES.map(m => (
                  <button
                    key={m}
                    type="button"
                    className={`lc-preset-chip ${targetMinutes === m ? 'active' : ''}`}
                    onClick={() => {
                      setMenuOpen(false);
                      onSwitchMode('countdown', m);
                    }}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onReset();
              }}
            >
              Reset clock
            </button>
            <div className="lc-timer-menu-sep" />
            <button
              type="button"
              role="menuitem"
              className="danger-item"
              onClick={() => {
                setMenuOpen(false);
                onSaveAndClose();
              }}
            >
              {session.storeKey ? 'Save time & close' : 'Close timer'}
            </button>
          </div>
        )}
      </div>
    );
  }

  // In floating mode (non-Plan tabs), only render if a session is actively present
  if (floating && !session) return null;

  // Collapsed icon trigger + LeetCode Stopwatch / Timer chooser popover
  const iconActive = popoverOpen || Boolean(session);
  const iconIsCountdown = session?.mode === 'countdown';

  return (
    <div
      ref={wrapRef}
      className={`lc-timer-anchor ${floating ? 'floating' : ''}`}
    >
      <button
        type="button"
        className={`lc-timer-trigger ${iconActive ? 'active' : ''} ${iconIsCountdown ? 'countdown' : ''}`}
        onClick={() => {
          if (session) {
            setCollapsed(false);
          } else {
            setPopoverOpen(v => !v);
          }
        }}
        title={
          session
            ? `${session.title} (${fmtTimerHMS(displaySeconds)}) — click to show timer`
            : 'Open Stopwatch / Timer'
        }
        aria-label={session ? 'Show running timer' : 'Open timer'}
        aria-expanded={popoverOpen}
      >
        {iconIsCountdown ? <CountdownGlyph size={17} /> : <StopwatchGlyph size={17} />}
        {session?.running && <span className={`lc-trigger-dot ${iconIsCountdown ? 'amber' : ''}`} aria-hidden="true" />}
      </button>

      {popoverOpen && !session && (
        <div className="lc-timer-popover" role="dialog" aria-label="Choose timer mode">
          <div className="lc-mode-grid">
            <button
              type="button"
              className={`lc-mode-card ${pickedMode === 'stopwatch' ? 'selected stopwatch' : ''}`}
              onClick={() => setPickedMode('stopwatch')}
              aria-pressed={pickedMode === 'stopwatch'}
            >
              <span className="lc-mode-icon blue">
                <StopwatchGlyph size={24} />
              </span>
              <span className="lc-mode-label">Stopwatch</span>
            </button>

            <button
              type="button"
              className={`lc-mode-card ${pickedMode === 'countdown' ? 'selected countdown' : ''}`}
              onClick={() => setPickedMode('countdown')}
              aria-pressed={pickedMode === 'countdown'}
            >
              <span className="lc-mode-icon amber">
                <CountdownGlyph size={24} />
              </span>
              <span className="lc-mode-label">Timer</span>
            </button>
          </div>

          {pickedMode === 'countdown' && (
            <div className="lc-countdown-config">
              <div className="lc-countdown-presets">
                {PRESET_MINUTES.map(m => (
                  <button
                    key={m}
                    type="button"
                    className={`lc-preset-chip ${pickedMinutes === m ? 'active amber' : ''}`}
                    onClick={() => setPickedMinutes(m)}
                  >
                    {m}m
                  </button>
                ))}
              </div>
              <label className="lc-countdown-custom">
                <span>Minutes</span>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={pickedMinutes}
                  onChange={e => setPickedMinutes(e.target.value)}
                />
              </label>
            </div>
          )}

          <button type="button" className="lc-start-btn" onClick={handleStartPicked}>
            <PlayIcon size={12} />
            <span>{pickedMode === 'countdown' ? 'Start Timer' : 'Start Stopwatch'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
