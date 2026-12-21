import React, { useEffect, useMemo, useState } from 'react';
import TaskRow from './TaskRow';
import { getAllCompanySummaries, getCompanyMeta, loadCompanyQuestions } from '../lib/companyLoader';
import { ArrowLeftIcon, BuildingIcon, ChevronRightIcon, SearchIcon } from './Icons';

export default function CompaniesView({
  selectedCompanyId,
  onSelectCompany,
  active,
  timerEnabled,
  activeTimerKey,
  onStartTimer,
  noteTaskId,
  onToggleNoteTask,
  onToggleCompleteTask,
  onToggleRevisionTask,
  onSaveTaskNote,
  onToggleCompanyComplete,
  onToggleCompanyRevision,
  onSaveCompanyNote,
  onOpenQuestionDrawer,
}) {
  const summaries = useMemo(() => getAllCompanySummaries(), []);
  const [companyData, setCompanyData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'matched' | 'pdf' | 'pending' | 'done'

  useEffect(() => {
    if (!selectedCompanyId) {
      setCompanyData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setSearch('');
    setTopicFilter('all');
    setStatusFilter('all');
    loadCompanyQuestions(selectedCompanyId)
      .then(data => {
        if (!cancelled) setCompanyData(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCompanyId]);

  const completedTaskSet = useMemo(() => new Set(active?.completedTaskIds || []), [active?.completedTaskIds]);
  const revisionTaskSet = useMemo(() => new Set(active?.revisionTaskIds || []), [active?.revisionTaskIds]);
  const companyDoneSet = useMemo(() => new Set(active?.companyCompletedIds || []), [active?.companyCompletedIds]);
  const companyRevSet = useMemo(() => new Set(active?.companyRevisionIds || []), [active?.companyRevisionIds]);

  const isQuestionDone = q => {
    if (q.matchedTaskIds?.length) return q.matchedTaskIds.some(id => completedTaskSet.has(id));
    return companyDoneSet.has(q.id);
  };
  const isQuestionRev = q => {
    if (q.matchedTaskIds?.length) return q.matchedTaskIds.some(id => revisionTaskSet.has(id));
    return companyRevSet.has(q.id);
  };

  // Pick a canonical taskId belonging to the active sheet if matched, else first matched
  const getPreferredTaskId = q => {
    if (!q.matchedTaskIds?.length) return null;
    const sheetMatch =
      active?.sheetType === 'striverA2Z'
        ? q.matchedTaskIds.find(id => id >= 38000000)
        : q.matchedTaskIds.find(id => id < 38000000);
    return sheetMatch || q.matchedTaskIds[0];
  };

  const topics = useMemo(() => {
    if (!companyData?.questions) return [];
    return [...new Set(companyData.questions.map(q => q.topic || 'General'))].sort();
  }, [companyData]);

  const filteredQuestions = useMemo(() => {
    if (!companyData?.questions) return [];
    const ql = search.trim().toLowerCase();
    return companyData.questions.filter(q => {
      if (topicFilter !== 'all' && (q.topic || 'General') !== topicFilter) return false;
      const matched = (q.matchedTaskIds?.length || 0) > 0;
      const done = isQuestionDone(q);
      if (statusFilter === 'matched' && !matched) return false;
      if (statusFilter === 'pdf' && matched) return false;
      if (statusFilter === 'pending' && done) return false;
      if (statusFilter === 'done' && !done) return false;
      if (ql && !q.title.toLowerCase().includes(ql) && !(q.topic || '').toLowerCase().includes(ql)) return false;
      return true;
    });
  }, [companyData, topicFilter, statusFilter, search, completedTaskSet, companyDoneSet]);

  if (!selectedCompanyId) {
    return (
      <div className="screen companies-screen">
        <header className="section-topbar">
          <div>
            <span className="hero-eyebrow">PYQ QUESTION BANK</span>
            <h1>Company-Wise DSA</h1>
            <p>Browse questions extracted from your uploaded PYQ PDF guides. Matched questions sync with your Striver plan.</p>
          </div>
        </header>

        <div className="companies-grid">
          {summaries.map(c => {
            const matchedIds =
              active?.sheetType === 'striverA2Z'
                ? c.striverA2ZMatchedTaskIds || []
                : c.striver180MatchedTaskIds || [];
            const matchedDone = matchedIds.filter(id => completedTaskSet.has(id)).length;
            const totalPct = matchedIds.length ? Math.round((matchedDone / matchedIds.length) * 100) : 0;

            return (
              <button
                key={c.id}
                type="button"
                className="company-card"
                onClick={() => onSelectCompany(c.id)}
              >
                <div className="company-card-top">
                  <div
                    className="company-logo-tile"
                    style={{ color: c.color, background: c.accentBg, borderColor: `${c.color}44` }}
                  >
                    {c.short}
                  </div>
                  <div className="company-card-title">
                    <b>{c.name}</b>
                    <small>{c.tagline}</small>
                  </div>
                  <span className="hero-chevron">
                    <ChevronRightIcon size={16} />
                  </span>
                </div>

                <div className="company-stats-row">
                  <span>
                    <b>{c.totalQuestions}</b> questions
                  </span>
                  <span>
                    <b>{c.inStriverCount}</b> in Striver
                  </span>
                  <span>
                    <b>{c.pdfOnlyCount}</b> PDF-only
                  </span>
                </div>

                <div className="company-progress-wrap">
                  <div className="bar-track bar-sm">
                    <i style={{ width: `${totalPct}%`, background: c.color }} />
                  </div>
                  <small>
                    {matchedDone}/{matchedIds.length} sheet matches done
                  </small>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const meta = getCompanyMeta(selectedCompanyId);
  const doneCount = (companyData?.questions || []).filter(isQuestionDone).length;
  const totalCount = companyData?.questions?.length || meta?.totalQuestions || 0;
  const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <div className="screen companies-screen">
      <header className="detail-topbar">
        <button type="button" className="icon-circle-btn" onClick={() => onSelectCompany(null)} aria-label="Back to companies">
          <ArrowLeftIcon size={18} />
        </button>
        <h1>{meta?.name || 'Company'} Questions</h1>
        <span style={{ width: 38 }} />
      </header>

      {meta && (
        <section className="plan-summary-card">
          <div className="plan-summary-top">
            <div
              className="company-logo-tile lg"
              style={{ color: meta.color, background: meta.accentBg, borderColor: `${meta.color}44` }}
            >
              {meta.short}
            </div>
            <div className="plan-summary-info">
              <div className="plan-summary-title-row">
                <h2>{meta.name}</h2>
                <span className="pill pill-indigo">{totalCount} Qs</span>
              </div>
              <p>
                {meta.tagline} · {meta.inStriverCount} matched in Striver · {meta.pdfOnlyCount} PDF-only
              </p>
            </div>
          </div>

          <div className="plan-progress-row">
            <div className="bar-track">
              <i style={{ width: `${pct}%`, background: meta.color }} />
            </div>
            <strong>{pct}%</strong>
          </div>
        </section>
      )}

      <div className="co-toolbar">
        <label className="search-pill">
          <SearchIcon size={14} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${meta?.name || ''} questions…`} />
        </label>

        {topics.length > 1 && (
          <select className="mini-select" value={topicFilter} onChange={e => setTopicFilter(e.target.value)} aria-label="Filter by topic">
            <option value="all">All topics ({topics.length})</option>
            {topics.map(t => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="filter-pills co-filter-row">
        {[
          ['all', `All (${totalCount})`],
          ['matched', `In Sheet (${meta?.inStriverCount || 0})`],
          ['pdf', `PDF Only (${meta?.pdfOnlyCount || 0})`],
          ['pending', 'Pending'],
          ['done', 'Done'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`filter-pill ${statusFilter === id ? 'active' : ''}`}
            onClick={() => setStatusFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="co-list-card">
        {loading ? (
          <div className="empty-state">
            <p>Loading {meta?.name} questions…</p>
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="empty-state">
            <b>No matching questions</b>
            <p>Try clearing your search or choosing another filter.</p>
          </div>
        ) : (
          filteredQuestions.map(q => {
            const preferredTaskId = getPreferredTaskId(q);
            const done = isQuestionDone(q);
            const rev = isQuestionRev(q);
            const noteKey = preferredTaskId ? `co-task:${preferredTaskId}` : `co:${q.id}`;
            const noteVal = preferredTaskId
              ? active?.notes?.[preferredTaskId] || ''
              : active?.companyNotes?.[q.id] || '';
            const timerKey = preferredTaskId ? `task:${preferredTaskId}` : `co:${q.id}`;
            const loggedMins = Math.round(
              Number(preferredTaskId ? active?.actualMinutes?.[preferredTaskId] || 0 : active?.actualMinutes?.[q.id] || 0)
            );
            const badgeTag = q.matchedTaskIds?.length
              ? `In Striver · ${q.topic}`
              : q.leetcodeNumber
              ? `LC #${q.leetcodeNumber} · ${q.topic}`
              : `PDF Only · ${q.topic}`;

            return (
              <TaskRow
                key={q.id}
                question={{ ...q, estimatedMinutes: 25 }}
                completed={done}
                revision={rev}
                noteOpen={noteTaskId === noteKey}
                noteValue={noteVal}
                loggedMinutes={loggedMins}
                companies={[]}
                showDetailsButton
                metaLabel={badgeTag}
                timerEnabled={timerEnabled}
                timerActive={activeTimerKey === timerKey}
                sheetType={active?.sheetType}
                onComplete={() =>
                  preferredTaskId ? onToggleCompleteTask(preferredTaskId) : onToggleCompanyComplete(q.id)
                }
                onRevision={() =>
                  preferredTaskId ? onToggleRevisionTask(preferredTaskId) : onToggleCompanyRevision(q.id)
                }
                onNoteToggle={() => onToggleNoteTask(noteKey)}
                onSaveNote={text =>
                  preferredTaskId ? onSaveTaskNote(preferredTaskId, text) : onSaveCompanyNote(q.id, text)
                }
                onStartTimer={() => onStartTimer(timerKey, preferredTaskId || q.id, q.title, 25)}
                onOpenDetails={() => onOpenQuestionDrawer(q, meta ? [meta] : [])}
              />
            );
          })
        )}
      </section>
    </div>
  );
}
