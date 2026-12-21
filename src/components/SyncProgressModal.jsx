import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiUrl } from '../lib/apiBase';
import { getSyncedCountForPlan, matchExternalProgress } from '../lib/progressSync';
import { DownloadIcon, RefreshIcon } from './Icons';

function makeRequestId() {
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const INITIAL_TASK_STATE = {
  status: 'idle', // 'idle' | 'running' | 'needs_login' | 'done' | 'error'
  pct: 0,
  message: '',
  capturedCount: 0,
  username: '',
};

export function SyncProgressModal({ plan, questions, onClose, onApplySync, onUnsync, onRecordHandles }) {
  const [extStatus, setExtStatus] = useState('checking'); // 'checking' | 'connected' | 'not-found'
  const [payload, setPayload] = useState(null);
  const [lcUsername, setLcUsername] = useState(() => plan?.externalHandles?.leetcodeUsername || '');
  const [tufUsername, setTufUsername] = useState(() => plan?.externalHandles?.tufUsername || '');
  const [lcState, setLcState] = useState(INITIAL_TASK_STATE);
  const [tufState, setTufState] = useState(INITIAL_TASK_STATE);
  const [applying, setApplying] = useState(false);

  const activeReqMapRef = useRef(new Map());
  const onRecordHandlesRef = useRef(onRecordHandles);
  useEffect(() => { onRecordHandlesRef.current = onRecordHandles; }, [onRecordHandles]);
  const syncedCount = useMemo(() => getSyncedCountForPlan(plan), [plan]);

  const pingExtension = useCallback(() => {
    setExtStatus('checking');
    const pingId = makeRequestId();
    let settled = false;

    function onPong(event) {
      if (event.source !== window || event.data?.source !== 'planli-extension') return;
      if (event.data.type === 'PLANLI_EXT_PONG' && event.data.requestId === pingId) {
        settled = true;
        window.removeEventListener('message', onPong);
        setExtStatus('connected');
        const p = event.data.payload;
        if (p) {
          setPayload(p);
          onRecordHandlesRef.current?.(p);
          if (p.leetcode?.username) {
            setLcUsername((prev) => prev || p.leetcode.username);
            if ((p.leetcode.slugs?.length || 0) > 0) {
              setLcState({
                status: 'done',
                pct: 100,
                capturedCount: p.leetcode.slugs.length,
                username: p.leetcode.username,
                message: `Ready · ${p.leetcode.slugs.length} solved stored (@${p.leetcode.username})`,
              });
            }
          }
          const tufCount = Math.max(
            p.tuf?.slugs?.length || 0,
            p.tuf?.titles?.length || 0,
            p.tuf?.contentIds?.length || 0,
            p.tuf?.taskIds?.length || 0,
          );
          if (tufCount > 0) {
            setTufUsername((prev) => prev || (p.tuf?.username && p.tuf.username !== 'TUF Account' ? p.tuf.username : ''));
            setTufState({
              status: 'done',
              pct: 100,
              capturedCount: tufCount,
              username: p.tuf?.username || 'TUF Account',
              message: `Ready · ${tufCount} solved stored from TUF`,
            });
          }
        }
      }
    }

    window.addEventListener('message', onPong);
    window.postMessage({ source: 'planli-app', type: 'PLANLI_EXT_PING', requestId: pingId }, '*');

    return window.setTimeout(() => {
      if (!settled) {
        window.removeEventListener('message', onPong);
        setExtStatus('not-found');
      }
    }, 850);
  }, []);

  useEffect(() => {
    const timer = pingExtension();
    return () => window.clearTimeout(timer);
  }, [pingExtension]);

  useEffect(() => {
    function handleExtractEvent(event) {
      if (event.source !== window || event.data?.source !== 'planli-extension') return;
      if (event.data.type !== 'PLANLI_EXTRACT_EVENT') return;

      const ev = event.data.event || {};
      const platform = ev.platform || activeReqMapRef.current.get(event.data.requestId);
      if (!platform || ev.accepted) return;

      const setter = platform === 'tuf' ? setTufState : setLcState;
      setter({
        status: ev.status || 'running',
        pct: typeof ev.pct === 'number' ? ev.pct : 0,
        message: ev.message || '',
        capturedCount: ev.capturedCount || 0,
        username: ev.username || '',
      });

      if (ev.payload) {
        setPayload(ev.payload);
        if (ev.status === 'done') {
          onRecordHandlesRef.current?.(ev.payload);
        }
      }
    }

    window.addEventListener('message', handleExtractEvent);
    return () => window.removeEventListener('message', handleExtractEvent);
  }, []);

  async function extractLeetCodePublicWithoutExtension() {
    const clean = lcUsername.trim().replace(/^@/, '');
    if (!clean) {
      setLcState({
        status: 'error',
        pct: 0,
        capturedCount: 0,
        username: '',
        message: 'Enter your LeetCode username above (or install the extension below for full session sync).',
      });
      return;
    }

    setLcState({
      status: 'running',
      pct: 35,
      capturedCount: 0,
      username: clean,
      message: `Fetching recent solved problems for @${clean}…`,
    });

    try {
      const res = await fetch(apiUrl('/api/leetcode-progress'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: clean }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.leetcode) {
        throw new Error(data.error || 'Could not fetch LeetCode user.');
      }

      const nextPayload = {
        tuf: payload?.tuf || { username: '', slugs: [], titles: [], contentIds: [], taskIds: [], capturedAt: null },
        leetcode: data.leetcode,
      };
      setPayload(nextPayload);
      onRecordHandlesRef.current?.(nextPayload);
      setLcState({
        status: 'done',
        pct: 100,
        capturedCount: data.capturedCount || 0,
        username: data.username,
        message: `Done! 100% captured (${data.capturedCount} recent AC on @${data.username}; profile total: ${data.totalSolvedOnProfile}).`,
      });
    } catch (err) {
      setLcState({
        status: 'error',
        pct: 0,
        capturedCount: 0,
        username: '',
        message: err.message || 'Failed to fetch LeetCode username.',
      });
    }
  }

  function startExtract(platform) {
    if (extStatus !== 'connected') {
      if (platform === 'leetcode') {
        extractLeetCodePublicWithoutExtension();
      }
      return;
    }

    const requestId = makeRequestId();
    activeReqMapRef.current.set(requestId, platform);
    const setter = platform === 'tuf' ? setTufState : setLcState;
    setter({
      status: 'running',
      pct: 10,
      message: `Starting ${platform === 'tuf' ? 'TakeUForward' : 'LeetCode'} extraction…`,
      capturedCount: 0,
      username: '',
    });

    window.postMessage(
      {
        source: 'planli-app',
        type: 'PLANLI_RUN_EXTRACT',
        requestId,
        platform,
        username: platform === 'tuf' ? tufUsername.trim() : lcUsername.trim(),
        sheetType: plan?.sheetType || 'striver180',
      },
      '*',
    );
  }

  const matchResult = useMemo(() => {
    if (!payload) return null;
    return matchExternalProgress({
      questions,
      existingCompletedIds: plan?.completedTaskIds || [],
      payload,
    });
  }, [payload, questions, plan?.completedTaskIds]);

  async function handleConfirmSync() {
    if (!matchResult || matchResult.newlyMatchedCount === 0) return;
    setApplying(true);
    try {
      await onApplySync(matchResult.newlyMatchedIds, matchResult, payload);
    } finally {
      setApplying(false);
    }
  }

  async function handleUnsyncPlan() {
    if (!onUnsync || syncedCount === 0) return;
    setApplying(true);
    try {
      await onUnsync();
    } finally {
      setApplying(false);
    }
  }

  function renderProgressBlock(state) {
    if (state.status === 'idle') return null;
    return (
      <div className={`sync-task-progress ${state.status}`}>
        <div className="sync-progress-track">
          <div
            className="sync-progress-fill"
            style={{ width: `${Math.max(4, Math.min(100, state.pct || 0))}%` }}
          />
        </div>
        <div className="sync-progress-caption">
          <span>{state.message}</span>
          <b>{state.pct || 0}%</b>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Sync LeetCode and TUF progress">
      <section className="simple-modal sync-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Sync LeetCode &amp; TUF Progress</h2>
            <p className="sync-modal-sub">
              Target plan: <b>{plan?.name}</b> · Extract progress first, review matches, then confirm sync.
            </p>
          </div>
          <button type="button" className="icon-button close-simple" onClick={onClose} aria-label="Close sync modal">
            ×
          </button>
        </div>

        <div className="modal-content sync-modal-body">
          <div className="sync-source-grid">
            <div className="sync-source-card">
              <div className="sync-source-head">
                <strong>LeetCode</strong>
                {lcState.status === 'done' && (
                  <span className="sync-done-pill">100% Captured</span>
                )}
              </div>
              <input
                type="text"
                value={lcUsername}
                onChange={(e) => setLcUsername(e.target.value)}
                placeholder={
                  extStatus === 'connected'
                    ? 'Username (or blank for signed-in)'
                    : 'Enter LeetCode username'
                }
                className="sync-username-input"
              />
              <button
                type="button"
                className="button primary small full"
                disabled={lcState.status === 'running' || extStatus === 'checking'}
                onClick={() => startExtract('leetcode')}
              >
                {lcState.status === 'running'
                  ? 'Extracting LeetCode…'
                  : lcState.status === 'needs_login'
                    ? 'Retry After Login'
                    : extStatus === 'connected'
                      ? 'Extract LeetCode'
                      : 'Extract by Username'}
              </button>
              {extStatus !== 'connected' && lcState.status === 'idle' && (
                <small className="sync-card-hint">
                  Works without extension (fetches up to 20 recent solved problems via username).
                </small>
              )}
              {renderProgressBlock(lcState)}
            </div>

            <div className="sync-source-card">
              <div className="sync-source-head">
                <strong>TakeUForward (TUF)</strong>
                {tufState.status === 'done' && (
                  <span className="sync-done-pill">100% Captured</span>
                )}
              </div>
              <input
                type="text"
                value={tufUsername}
                onChange={(e) => setTufUsername(e.target.value)}
                placeholder="TUF username / label (optional)"
                className="sync-username-input"
                disabled={extStatus !== 'connected'}
              />
              <button
                type="button"
                className="button primary small full"
                disabled={extStatus !== 'connected' || tufState.status === 'running'}
                onClick={() => startExtract('tuf')}
              >
                {tufState.status === 'running'
                  ? 'Extracting TUF…'
                  : tufState.status === 'needs_login'
                    ? 'Retry After Login'
                    : extStatus === 'connected'
                      ? 'Extract TUF'
                      : 'Requires Chrome Extension'}
              </button>
              {extStatus !== 'connected' && (
                <small className="sync-card-hint">
                  TUF sheets require your signed-in Chrome session via the Planli Extension below.
                </small>
              )}
              {renderProgressBlock(tufState)}
            </div>
          </div>

          {extStatus === 'not-found' && (
            <div className="sync-ext-banner">
              <div className="sync-ext-status-row">
                <span className="sync-ext-dot not-found" />
                <div className="sync-ext-status-copy">
                  <strong>Full LeetCode History &amp; TUF Sheet Sync (Extension)</strong>
                  <small>
                    Browsers block websites from auto-installing extensions for security — load once in Chrome to unlock TUF + 100% LeetCode history.
                  </small>
                </div>
              </div>
              <div className="sync-download-actions">
                <a
                  href="/planli-sync-extension.zip"
                  download="planli-sync-extension.zip"
                  className="button secondary small btn-with-icon"
                  style={{ textDecoration: 'none' }}
                >
                  <DownloadIcon size={14} />
                  <span>Download Extension (.zip)</span>
                </a>
                <button
                  type="button"
                  className="button secondary small btn-with-icon"
                  onClick={pingExtension}
                >
                  <RefreshIcon size={13} />
                  <span>I Installed It · Recheck</span>
                </button>
              </div>
              <div className="sync-ext-guide">
                <ol>
                  <li>Click <b>Download Extension (.zip)</b> above and unzip it to a folder.</li>
                  <li>Open <code>chrome://extensions</code>, turn on <b>Developer mode</b>, click <b>Load unpacked</b>, and select that unzipped folder.</li>
                  <li>Click <b>I Installed It · Recheck</b> to unlock automatic extraction.</li>
                </ol>
              </div>
            </div>
          )}

          {matchResult && (matchResult.leetcodeStoredCount > 0 || matchResult.tufStoredCount > 0) && (
            <div className="sync-preview-card">
              <div className="sync-preview-header">
                <span>Matched Preview for <b>{plan?.name}</b></span>
                <span className="sync-preview-badges">
                  <span>LeetCode: <b>{matchResult.leetcodeStoredCount}</b></span>
                  <span>TUF: <b>{matchResult.tufStoredCount}</b></span>
                </span>
              </div>

              <div className="sync-summary-grid">
                <div className="sync-stat-tile">
                  <small>Matched in Sheet</small>
                  <strong>{matchResult.matchedCount}</strong>
                </div>
                <div className="sync-stat-tile">
                  <small>Already Done</small>
                  <strong>{matchResult.alreadyCompletedCount}</strong>
                </div>
                <div className="sync-stat-tile highlight">
                  <small>New to Mark</small>
                  <strong>+{matchResult.newlyMatchedCount}</strong>
                </div>
              </div>

              {matchResult.newlyMatchedCount > 0 ? (
                <div className="sync-match-list">
                  {matchResult.newlyMatchedQuestions.slice(0, 40).map((item) => (
                    <div key={item.taskId} className="sync-match-row">
                      <span className="sync-match-title">{item.title}</span>
                      <span className="sync-match-tag">{item.source}</span>
                    </div>
                  ))}
                  {matchResult.newlyMatchedCount > 40 && (
                    <div className="sync-match-more">
                      + {matchResult.newlyMatchedCount - 40} more matched problems
                    </div>
                  )}
                </div>
              ) : (
                <p className="sync-empty-note">
                  {matchResult.matchedCount > 0
                    ? 'All matched problems are already marked completed in this plan.'
                    : 'No unsolved problems from the captured progress matched this sheet yet.'}
                </p>
              )}
            </div>
          )}

          {syncedCount > 0 && onUnsync && (
            <div className="sync-unsync-box">
              <div>
                <strong>{syncedCount} synced problem{syncedCount === 1 ? '' : 's'} currently applied</strong>
                <small>Restore your exact pre-sync progress — manually completed tasks stay untouched.</small>
              </div>
              <button
                type="button"
                className="button danger-outline small"
                disabled={applying}
                onClick={handleUnsyncPlan}
              >
                Unsync LC / TUF ({syncedCount})
              </button>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="button primary"
            disabled={!matchResult || matchResult.newlyMatchedCount === 0 || applying}
            onClick={handleConfirmSync}
          >
            {applying
              ? 'Syncing…'
              : matchResult?.newlyMatchedCount
                ? `Sync ${matchResult.newlyMatchedCount} Solved Problems with "${plan?.name}"`
                : `Sync Progress with "${plan?.name}"`}
          </button>
        </div>
      </section>
    </div>
  );
}
