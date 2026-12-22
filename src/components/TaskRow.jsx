import React, { useEffect, useState } from 'react';
import hintsMap from '../data/hints.json';
import CompanyBadge from './CompanyBadge';
import { ChevronDownIcon, CodeIcon, LeetCodeIcon, TimerIcon, TufIcon, YouTubeIcon } from './Icons';

export default function TaskRow({
  question,
  completed,
  revision,
  noteOpen,
  noteValue = '',
  loggedMinutes = 0,
  companies = [],
  timerEnabled = false,
  timerActive = false,
  showDetailsButton = false,
  metaLabel,
  onComplete,
  onRevision,
  onNoteToggle,
  onSaveNote,
  onStartTimer,
  onOpenCompany,
  onOpenDetails,
  sheetType,
}) {
  const [draft, setDraft] = useState(noteValue);
  const [hintsOpen, setHintsOpen] = useState(false);
  const [openHintIdx, setOpenHintIdx] = useState({});

  useEffect(() => setDraft(noteValue), [noteValue, question.taskId, question.id]);

  const hints =
    (Array.isArray(question.hints) && question.hints.length > 0
      ? question.hints
      : question.contentId != null
      ? hintsMap[String(question.contentId)]
      : null) || [];

  const isTheory = question.contentType === 'Theory' || question.type === 'theory';
  const hasNote = Boolean((noteValue || '').trim());
  const tufUrl =
    sheetType === 'striverA2Z'
      ? question.tufSheetUrl || 'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet'
      : question.tufSheetUrl || (question.taskId ? 'https://takeuforward.org/prep-hub/strivers-180-master-dsa-patterns' : null);
  const ytUrl = question.youtubeUrl || null;
  const lcUrl = question.leetcodeUrl || null;
  const hasCompanyDetails = showDetailsButton || companies.length > 0;

  return (
    <div className={`task-wrap ${completed ? 'task-complete' : ''} ${timerActive ? 'task-timing' : ''}`}>
      <div className="task-row">
        <label className="check-wrap" aria-label={`Mark ${question.title} as ${completed ? 'incomplete' : 'complete'}`}>
          <input type="checkbox" checked={completed} onChange={onComplete} />
          <span className="custom-check">✓</span>
        </label>

        <div className="task-info">
          <div className="task-title-line">
            {hints.length > 0 ? (
              <button
                type="button"
                className="task-title-btn"
                onClick={() => setHintsOpen(v => !v)}
                aria-expanded={hintsOpen}
                title="Show or hide hints"
              >
                {question.title}
              </button>
            ) : hasCompanyDetails && onOpenDetails ? (
              <button type="button" className="task-title-btn" onClick={onOpenDetails} title="View problem description & solution">
                {question.title}
              </button>
            ) : (
              <b>{question.title}</b>
            )}
            {isTheory && <span className="pill pill-purple-xs">Theory</span>}
          </div>

          <div className="task-meta-line">
            <small>
              {metaLabel || `${question.estimatedMinutes || 25} min`}
              {question.sequence != null && (
                <>
                  <span>·</span>#{question.sequence}
                </>
              )}
              {loggedMinutes > 0 && (
                <span className="logged-time-chip">⏱ {loggedMinutes}m</span>
              )}
            </small>

            {hints.length > 0 && (
              <button
                type="button"
                className={`hints-chip ${hintsOpen ? 'open' : ''}`}
                onClick={() => setHintsOpen(v => !v)}
                aria-expanded={hintsOpen}
              >
                <span>Hints ({hints.length})</span>
                <span className={`hints-chip-chev ${hintsOpen ? 'open' : ''}`}>
                  <ChevronDownIcon size={12} />
                </span>
              </button>
            )}

            {companies.length > 0 && (
              <CompanyBadge companies={companies} onOpenCompany={onOpenCompany} />
            )}
          </div>
        </div>

        <div className="task-actions">
          {timerEnabled && onStartTimer && (
            <button
              type="button"
              className={`action-btn ${timerActive ? 'timer-active-btn' : ''}`}
              onClick={onStartTimer}
              title={timerActive ? 'Timer running for this question' : 'Start timer for this question'}
              aria-label="Start timer"
            >
              <TimerIcon size={14} />
            </button>
          )}

          {hasCompanyDetails && onOpenDetails && (
            <button
              type="button"
              className="action-btn"
              onClick={onOpenDetails}
              title="Open description & solution"
              aria-label="Open description and solution"
            >
              <CodeIcon size={14} />
            </button>
          )}

          <button
            type="button"
            className={`action-btn ${revision ? 'active-icon' : ''}`}
            onClick={onRevision}
            title={revision ? 'Remove from revision list' : 'Add to revision list'}
            aria-label={revision ? 'Remove from revision list' : 'Add to revision list'}
            aria-pressed={Boolean(revision)}
          >
            {revision ? '★' : '☆'}
          </button>

          <button
            type="button"
            className={`action-btn ${hasNote || noteOpen ? 'has-note' : ''}`}
            onClick={onNoteToggle}
            title="Personal notes"
            aria-label="Personal notes"
          >
            ▤
          </button>

          {ytUrl ? (
            <a href={ytUrl} target="_blank" rel="noreferrer" className="action-icon-link" title="Watch video on YouTube" aria-label="Watch on YouTube">
              <YouTubeIcon />
            </a>
          ) : (
            <span className="action-icon-disabled" title="YouTube link unavailable" aria-disabled="true">
              <YouTubeIcon />
            </span>
          )}

          {lcUrl ? (
            <a href={lcUrl} target="_blank" rel="noreferrer" className="action-icon-link" title="Solve on LeetCode" aria-label="Solve on LeetCode">
              <LeetCodeIcon />
            </a>
          ) : (
            <span className="action-icon-disabled" title="LeetCode link unavailable" aria-disabled="true">
              <LeetCodeIcon />
            </span>
          )}

          {tufUrl ? (
            <a href={tufUrl} target="_blank" rel="noreferrer" className="action-icon-link" title="Open on takeUforward" aria-label="Open on takeUforward">
              <TufIcon />
            </a>
          ) : (
            <span className="action-icon-disabled" title="TUF link unavailable" aria-disabled="true">
              <TufIcon />
            </span>
          )}
        </div>
      </div>

      {hintsOpen && hints.length > 0 && (
        <div className="hints-panel">
          <div className="hints-panel-heading">Hints</div>
          <div className="hints-list">
            {hints.map((hintText, idx) => {
              const isOpen = Boolean(openHintIdx[idx]);
              return (
                <div key={idx} className={`hint-item ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="hint-item-head"
                    onClick={() => setOpenHintIdx(prev => ({ ...prev, [idx]: !prev[idx] }))}
                    aria-expanded={isOpen}
                  >
                    <span>Hint {idx + 1}</span>
                    <span className={`hint-item-chev ${isOpen ? 'open' : ''}`}>
                      <ChevronDownIcon size={15} />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="hint-item-body">
                      &ldquo;{hintText}&rdquo;
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {noteOpen && (
        <div className="note-editor">
          <textarea
            value={draft}
            onChange={e => setDraft(e.target.value)}
            placeholder="Write your approach, mistakes, complexity, or revision notes…"
          />
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onSaveNote(draft)}>
            Save note
          </button>
        </div>
      )}
    </div>
  );
}
