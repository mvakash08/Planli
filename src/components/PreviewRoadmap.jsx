import React, { useMemo, useState } from 'react';
import { SHEETS, buildStaticSchedule, fmtDayBadge, fmtHours, today } from '../lib/constants';
import { findPdfDetailsForQuestion, getCompaniesForQuestion } from '../lib/companyLoader';
import TaskRow from './TaskRow';
import DayTopicGroups from './DayTopicGroups';
import QuestionDrawer from './QuestionDrawer';
import { ArrowLeftIcon, ChevronRightIcon, CloseIcon } from './Icons';

export default function PreviewRoadmap({ onNavigate, onStartSignup, onNotify }) {
  const [sheetKey, setSheetKey] = useState('striver180');
  const [expandedDay, setExpandedDay] = useState(today());
  const [signupPrompt, setSignupPrompt] = useState(null);
  const [drawerState, setDrawerState] = useState(null);

  const sheet = SHEETS[sheetKey];
  const schedule = useMemo(
    () =>
      buildStaticSchedule({
        questions: sheet.questions.slice(0, 28),
        startDate: today(),
        availability: { mon: 120, tue: 120, wed: 120, thu: 120, fri: 120, sat: 120, sun: 120 },
        pausedDates: [],
      }),
    [sheet]
  );

  const previewDays = schedule.taskDays.slice(0, 4);

  async function handleOpenDetails(question) {
    if (onNotify) onNotify('Loading solution preview…');
    const details = await findPdfDetailsForQuestion(question.taskId, question.leetcodeUrl);
    if (details) {
      setDrawerState({ item: details, companies: details.companies || [] });
    } else {
      setDrawerState({
        item: {
          title: question.title,
          topic: question.contentType || 'DSA',
          leetcodeUrl: question.leetcodeUrl,
          youtubeUrl: question.youtubeUrl,
          tufSheetUrl: question.tufSheetUrl,
          description: 'Use the official links above to open this problem on LeetCode, YouTube, or takeUforward.',
          solutions: {},
        },
        companies: [],
      });
    }
  }

  return (
    <div className="public-page preview-page">
      <header className="public-topbar">
        <button type="button" className="public-brand-btn" onClick={() => onNavigate('/')}>
          <span className="brand-mark brand-mark-sm">P</span>
          <b>Planli</b>
          <span className="pill pill-indigo">Preview</span>
        </button>

        <div className="preview-top-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('/')}>
            <ArrowLeftIcon size={14} />
            <span>Back</span>
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onStartSignup}>
            Create free account
          </button>
        </div>
      </header>

      <main className="preview-main">
        <div className="preview-banner">
          <div>
            <h1>Explore the live roadmap</h1>
            <p>
              Browse real Striver 180 &amp; A-Z schedules, company tags, and links before creating an account. Free forever.
            </p>
          </div>
          <div className="segmented-tabs preview-sheet-toggle" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={sheetKey === 'striver180'}
              className={`seg-tab ${sheetKey === 'striver180' ? 'active' : ''}`}
              onClick={() => { setSheetKey('striver180'); setExpandedDay(today()); }}
            >
              Striver 180 (179)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sheetKey === 'striverA2Z'}
              className={`seg-tab ${sheetKey === 'striverA2Z' ? 'active' : ''}`}
              onClick={() => { setSheetKey('striverA2Z'); setExpandedDay(today()); }}
            >
              Striver A-Z (496)
            </button>
          </div>
        </div>

        <div className="day-card-list">
          {previewDays.map((day, idx) => {
            const isOpen = expandedDay === day.date || (idx === 0 && !previewDays.some(d => d.date === expandedDay));
            const badge = fmtDayBadge(day.date);

            return (
              <article key={day.date} className={`day-card ${idx === 0 ? 'day-today' : ''} ${isOpen ? 'day-expanded' : ''}`}>
                <button
                  type="button"
                  className="day-card-head"
                  onClick={() => setExpandedDay(prev => (prev === day.date ? '' : day.date))}
                  aria-expanded={isOpen}
                >
                  <div className="day-date-col">
                    <span>{idx === 0 ? 'Day 1' : badge.dow}</span>
                    <b>{badge.dm}</b>
                  </div>
                  <div className="day-card-mid">
                    <div className="day-card-info">
                      <span>{day.questions.length} items · {fmtHours(day.estimatedMinutes)}</span>
                      {idx === 0 && <span className="pill pill-indigo-xs">Sample Day</span>}
                    </div>
                    <div className="bar-track bar-sm"><i style={{ width: '0%' }} /></div>
                  </div>
                  <div className="day-card-right">
                    <span className="pct-normal">0/{day.questions.length}</span>
                    <span className={`day-chevron ${isOpen ? 'open' : ''}`}>
                      <ChevronRightIcon size={16} />
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="day-tasks-body">
                    <DayTopicGroups
                      dayDate={day.date}
                      questions={day.questions}
                      completedSet={new Set()}
                      renderQuestion={q => (
                        <TaskRow
                          key={q.taskId}
                          question={q}
                          completed={false}
                          revision={false}
                          noteOpen={false}
                          noteValue=""
                          companies={getCompaniesForQuestion(q.taskId, q.leetcodeUrl)}
                          sheetType={sheetKey}
                          onComplete={() => setSignupPrompt(`check off "${q.title}"`)}
                          onRevision={() => setSignupPrompt(`star "${q.title}" for revision`)}
                          onNoteToggle={() => setSignupPrompt(`save notes on "${q.title}"`)}
                          onSaveNote={() => setSignupPrompt(`save notes on "${q.title}"`)}
                          onOpenCompany={() => setSignupPrompt('browse the full Company-Wise PYQ bank')}
                          onOpenDetails={() => handleOpenDetails(q)}
                        />
                      )}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <div className="preview-footer-cta">
          <div>
            <b>Ready to track your own pace?</b>
            <small>
              Showing {previewDays.reduce((n, d) => n + d.questions.length, 0)} of {sheet.questions.length} items in {sheet.name}. Create a free account to unlock the full sheet, pause days, timer, and cloud sync.
            </small>
          </div>
          <button type="button" className="btn btn-primary" onClick={onStartSignup}>
            Save your progress — Free →
          </button>
        </div>
      </main>

      {signupPrompt && (
        <div className="modal-backdrop" onClick={() => setSignupPrompt(null)}>
          <section className="modal-card modal-sm" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <span className="hero-eyebrow">SAVE YOUR PROGRESS</span>
                <h2>Create a free account</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setSignupPrompt(null)} aria-label="Close">
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="modal-body">
              <p className="confirm-copy">
                Sign up in seconds (free forever) to {signupPrompt}, build your personalized sprint dates, and sync across devices.
              </p>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn btn-secondary" onClick={() => setSignupPrompt(null)}>
                Keep browsing
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setSignupPrompt(null);
                  onStartSignup();
                }}
              >
                Create free account →
              </button>
            </div>
          </section>
        </div>
      )}

      {drawerState && (
        <QuestionDrawer
          item={drawerState.item}
          companies={drawerState.companies}
          onClose={() => setDrawerState(null)}
          onOpenCompany={() => {
            setDrawerState(null);
            setSignupPrompt('browse the full Company-Wise PYQ bank');
          }}
          onCopyNotify={onNotify}
        />
      )}

      <footer className="public-footer">
        <span>Built by Akash · Independent study tool, not affiliated with takeUforward or LeetCode.</span>
        <nav aria-label="Footer links">
          <button type="button" onClick={() => onNavigate('/about')}>About</button>
          <button type="button" onClick={() => onNavigate('/contact')}>Contact</button>
          <button type="button" onClick={() => onNavigate('/privacy')}>Privacy</button>
          <button type="button" onClick={() => onNavigate('/terms')}>Terms</button>
        </nav>
      </footer>
    </div>
  );
}
