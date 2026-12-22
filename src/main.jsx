import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import { deletePlan, getAllPlans, savePlan } from './lib/firestore-db';
import { weeklyMinutes, makeUniformAvailability } from './lib/scheduler';
import {
  SHEETS,
  buildStaticSchedule,
  computeStudyMinutes,
  createPlan,
  findCurrentSprintIndex,
  getSheetForPlan,
  today,
} from './lib/constants';
import { computeRealCompletion } from './lib/realCompletion';
import { computeStudyStreak } from './lib/streak';
import {
  applySyncedIdsToPlan,
  mergeExternalHandles,
  revertSyncedIdsFromPlan,
} from './lib/progressSync';
import { findPdfDetailsForQuestion, getAllCompanySummaries } from './lib/companyLoader';
import AuthScreen from './components/AuthScreen';
import PreviewRoadmap from './components/PreviewRoadmap';
import {
  AboutPage,
  ContactPage,
  NotFoundPage,
  PrivacyPolicyPage,
  TermsPage,
} from './components/InfoPages';
import { initAnalytics, trackEvent, trackPageView } from './lib/analytics';
import BottomNav from './components/BottomNav';
import HomeView from './components/HomeView';
import PlanView from './components/PlanView';
import CompaniesView from './components/CompaniesView';
import ProfileView from './components/ProfileView';
import QuestionDrawer from './components/QuestionDrawer';
import TimerWidget from './components/TimerWidget';
import { SyncProgressModal } from './components/SyncProgressModal';
import {
  AdjustModal,
  DeleteConfirmModal,
  NewPlanModal,
  PreviewModal,
  SprintDrawer,
} from './components/Modals';
import './style.css';

const TIMER_PREFS_KEY = 'planli_timer_prefs_v1';
const TIMER_SESSION_KEY = 'planli_timer_session_v1';
const THEME_KEY = 'planli_theme_v1';

function loadJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

const KNOWN_PUBLIC_PATHS = new Set(['/', '/login', '/signup', '/preview', '/about', '/contact', '/privacy', '/terms']);

function normalizePath(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  return clean;
}

function App() {
  const [routePath, setRoutePath] = useState(() => normalizePath(window.location.pathname));
  const [user, setUser] = useState(undefined);
  const [plans, setPlans] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Theme ('dark' | 'light')
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f6fb' : '#090a10');
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Navigation: 'home' | 'plan' | 'companies' | 'profile'
  const [activeTab, setActiveTab] = useState('home');
  const [selectedCompanyId, setSelectedCompanyId] = useState(null);

  // Sprint & day state
  const [currentSprintIdx, setCurrentSprintIdx] = useState(0);
  const [expandedDay, setExpandedDay] = useState(today());
  const [noteTaskId, setNoteTaskId] = useState(null);

  // Modals
  const [showAdjust, setShowAdjust] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showSprintDrawer, setShowSprintDrawer] = useState(false);
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [showSync, setShowSync] = useState(false);
  const [planToDelete, setPlanToDelete] = useState(null);

  // Adjust draft state
  const [draftAvailability, setDraftAvailability] = useState(makeUniformAvailability(2.2));
  const [draftPauseDates, setDraftPauseDates] = useState([]);
  const [draftStartDate, setDraftStartDate] = useState(today());
  const [pauseDate, setPauseDate] = useState(today());

  // New plan draft state
  const [newPlanSheetType, setNewPlanSheetType] = useState('striver180');
  const [newPlanName, setNewPlanName] = useState('Striver 180');
  const [newPlanStartDate, setNewPlanStartDate] = useState(today());
  const [newPlanHours, setNewPlanHours] = useState(2.2);

  // Question reader drawer state
  const [drawerState, setDrawerState] = useState(null); // { item, companies }

  // Timer preferences & active session (persisted locally; commits minutes on pause/save)
  const initialTimerPrefs = useMemo(() => loadJson(TIMER_PREFS_KEY, { enabled: false, defaultMode: 'stopwatch' }), []);
  const [timerEnabled, setTimerEnabled] = useState(Boolean(initialTimerPrefs.enabled));
  const [timerDefaultMode, setTimerDefaultMode] = useState(initialTimerPrefs.defaultMode || 'stopwatch');
  const [timerSession, setTimerSession] = useState(() => loadJson(TIMER_SESSION_KEY, null));

  const [toast, setToast] = useState('');
  const notify = useCallback(message => {
    setToast(message);
    window.clearTimeout(notify._t);
    notify._t = window.setTimeout(() => setToast(''), 2600);
  }, []);

  useEffect(() => {
    saveJson(TIMER_PREFS_KEY, { enabled: timerEnabled, defaultMode: timerDefaultMode });
  }, [timerEnabled, timerDefaultMode]);

  useEffect(() => {
    saveJson(TIMER_SESSION_KEY, timerSession);
  }, [timerSession]);

  const navigate = useCallback(path => {
    const next = normalizePath(path);
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
    setRoutePath(next);
    trackPageView(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    initAnalytics();
    trackPageView(normalizePath(window.location.pathname));
    const onPop = () => {
      const next = normalizePath(window.location.pathname);
      setRoutePath(next);
      trackPageView(next);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // ── Auth state listener ──────────────────────────────────────────────────
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, u => {
      setUser(u || null);
      if (!u) {
        setPlans([]);
        setActiveId(null);
        setLoading(false);
      }
    });
    return unsub;
  }, []);

  // ── Load plans from cloud ────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    const timeoutId = window.setTimeout(() => {
      if (!cancelled) {
        setLoading(false);
        notify('Connection slow. Check network if plans did not load.');
      }
    }, 10000);

    getAllPlans(user.uid)
      .then(saved => {
        if (cancelled) return;
        if (!saved.length) {
          setPlans([]);
          setActiveId(null);
          setNewPlanSheetType('striver180');
          setNewPlanName('Striver 180');
          setNewPlanStartDate(today());
          setNewPlanHours(2.2);
          setShowNewPlan(true);
        } else {
          setPlans(saved);
          setActiveId(saved[0].id);
        }
      })
      .catch(err => {
        if (!cancelled) notify(`Load error: ${err.message}`);
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [user, notify]);

  const active = plans.find(p => p.id === activeId);
  const activeSheet = useMemo(() => getSheetForPlan(active), [active]);
  const activeQuestions = activeSheet.questions;

  const staticSchedule = useMemo(() => {
    if (!active) return null;
    return buildStaticSchedule({
      questions: activeQuestions,
      startDate: active.startDate,
      availability: active.availability,
      pausedDates: active.pausedDates || [],
    });
  }, [active?.startDate, active?.availability, active?.pausedDates, activeQuestions]);

  useEffect(() => {
    if (staticSchedule) {
      setCurrentSprintIdx(findCurrentSprintIndex(staticSchedule.sprints));
    }
  }, [staticSchedule]);

  const draftSchedule = useMemo(() => {
    if (!active || !showPreview) return null;
    return buildStaticSchedule({
      questions: activeQuestions,
      startDate: draftStartDate,
      availability: draftAvailability,
      pausedDates: draftPauseDates,
    });
  }, [active, showPreview, draftAvailability, draftPauseDates, draftStartDate, activeQuestions]);

  const revisionIdSet = useMemo(() => new Set(active?.revisionTaskIds || []), [active?.revisionTaskIds]);
  const revisionQuestions = useMemo(
    () => activeQuestions.filter(q => revisionIdSet.has(q.taskId)).sort((a, b) => a.sequence - b.sequence),
    [activeQuestions, revisionIdSet]
  );

  const companiesCount = useMemo(() => getAllCompanySummaries().length, []);

  // Build schedules map across all plans for accurate cross-plan streak calculation
  const schedulesByPlanId = useMemo(() => {
    const map = {};
    for (const p of plans) {
      map[p.id] = buildStaticSchedule({
        questions: getSheetForPlan(p).questions,
        startDate: p.startDate,
        availability: p.availability,
        pausedDates: p.pausedDates || [],
      });
    }
    return map;
  }, [plans]);

  const realCompletion = useMemo(() => {
    if (!active || !staticSchedule) return null;
    return computeRealCompletion({
      questions: activeQuestions,
      completedTaskIds: active.completedTaskIds || [],
      completedAt: active.completedAt || {},
      staticSchedule,
      startDate: active.startDate,
      availability: active.availability,
      pausedDates: active.pausedDates || [],
      todayStr: today(),
    });
  }, [active, staticSchedule, activeQuestions]);

  const streakInfo = useMemo(
    () => computeStudyStreak({ plans, schedulesByPlanId, todayStr: today() }),
    [plans, schedulesByPlanId]
  );

  // ── Persistence helpers ──────────────────────────────────────────────────
  const updateActivePlan = useCallback(
    updater => {
      if (!user) return;
      setPlans(prev => {
        const current = prev.find(p => p.id === activeId);
        if (!current) return prev;
        const next = updater(current);
        savePlan(user.uid, next).catch(err => notify(`Sync error: ${err.message}`));
        return prev.map(p => (p.id === next.id ? next : p));
      });
    },
    [user, activeId, notify]
  );

  const commitElapsedMinutes = useCallback(
    (storeKey, totalSeconds) => {
      const mins = Math.round((totalSeconds / 60) * 10) / 10;
      if (!storeKey || mins < 0.2) return;
      updateActivePlan(current => {
        const prevMins = Number(current.actualMinutes?.[storeKey] || 0);
        return {
          ...current,
          actualMinutes: {
            ...(current.actualMinutes || {}),
            [storeKey]: Math.round((prevMins + mins) * 10) / 10,
          },
        };
      });
    },
    [updateActivePlan]
  );

  function startTimerForQuestion(key, storeKey, title, targetMinutes = 25) {
    if (!timerEnabled) setTimerEnabled(true);
    setTimerSession(prev => {
      if (prev && prev.key === key) {
        if (prev.running) {
          const extra = prev.startedAt ? Math.floor((Date.now() - prev.startedAt) / 1000) : 0;
          return { ...prev, running: false, startedAt: null, elapsedSeconds: (prev.elapsedSeconds || 0) + extra };
        }
        return { ...prev, running: true, startedAt: Date.now() };
      }
      if (prev) {
        const extra = prev.running && prev.startedAt ? Math.floor((Date.now() - prev.startedAt) / 1000) : 0;
        const total = (prev.elapsedSeconds || 0) + extra;
        commitElapsedMinutes(prev.storeKey, total);
      }
      return {
        key,
        storeKey,
        title,
        mode: timerDefaultMode,
        targetMinutes: Math.max(5, Math.round(Number(targetMinutes) || 25)),
        elapsedSeconds: 0,
        running: true,
        startedAt: Date.now(),
      };
    });
  }

  // Starts a Stopwatch or Countdown session from the top-right LeetCode timer popover
  function handleStartTimerSession(mode = 'stopwatch', targetMinutes = 25) {
    const cleanMode = mode === 'countdown' ? 'countdown' : 'stopwatch';
    const cleanMinutes = Math.min(240, Math.max(1, Math.round(Number(targetMinutes) || 25)));
    if (!timerEnabled) setTimerEnabled(true);
    setTimerDefaultMode(cleanMode);
    setTimerSession({
      key: 'session:general',
      storeKey: null,
      title: `${active?.name || 'Study'} Session`,
      mode: cleanMode,
      targetMinutes: cleanMinutes,
      elapsedSeconds: 0,
      running: true,
      startedAt: Date.now(),
    });
  }

  function handleTimerSwitchMode(mode, targetMinutes) {
    const cleanMode = mode === 'countdown' ? 'countdown' : 'stopwatch';
    setTimerDefaultMode(cleanMode);
    setTimerSession(prev => {
      if (!prev) return prev;
      const nextMinutes =
        targetMinutes !== undefined
          ? Math.min(240, Math.max(1, Math.round(Number(targetMinutes) || 25)))
          : prev.targetMinutes || 25;
      const changedDuration = cleanMode === 'countdown' && nextMinutes !== prev.targetMinutes;
      return {
        ...prev,
        mode: cleanMode,
        targetMinutes: nextMinutes,
        elapsedSeconds: changedDuration ? 0 : prev.elapsedSeconds,
        startedAt: changedDuration ? (prev.running ? Date.now() : null) : prev.startedAt,
      };
    });
  }

  function handleTimerToggleRun() {
    setTimerSession(prev => {
      if (!prev) return prev;
      if (prev.running) {
        const extra = prev.startedAt ? Math.floor((Date.now() - prev.startedAt) / 1000) : 0;
        const elapsed = (prev.elapsedSeconds || 0) + extra;
        return { ...prev, running: false, startedAt: null, elapsedSeconds: elapsed };
      }
      return { ...prev, running: true, startedAt: Date.now() };
    });
  }

  function handleTimerReset() {
    setTimerSession(prev => (prev ? { ...prev, elapsedSeconds: 0, startedAt: prev.running ? Date.now() : null } : null));
  }

  function handleTimerSaveAndClose() {
    if (timerSession) {
      const extra =
        timerSession.running && timerSession.startedAt
          ? Math.floor((Date.now() - timerSession.startedAt) / 1000)
          : 0;
      const total = (timerSession.elapsedSeconds || 0) + extra;
      if (timerSession.storeKey && total >= 15) {
        commitElapsedMinutes(timerSession.storeKey, total);
        notify(`Saved ${Math.max(1, Math.round(total / 60))}m to ${timerSession.title}`);
      }
    }
    setTimerSession(null);
  }

  function toggleCompleteTask(taskId) {
    const todayStr = today();
    updateActivePlan(current => {
      const done = current.completedTaskIds || [];
      const exists = done.includes(taskId);
      const list = exists ? done.filter(id => id !== taskId) : [...done, taskId];
      const completedAt = { ...(current.completedAt || {}) };
      if (exists) delete completedAt[String(taskId)];
      else completedAt[String(taskId)] = todayStr;

      let actualMinutes = current.actualMinutes || {};
      if (!exists && timerSession && timerSession.storeKey === taskId) {
        const extra =
          timerSession.running && timerSession.startedAt
            ? Math.floor((Date.now() - timerSession.startedAt) / 1000)
            : 0;
        const total = (timerSession.elapsedSeconds || 0) + extra;
        if (total >= 15) {
          actualMinutes = {
            ...actualMinutes,
            [taskId]: Math.round((Number(actualMinutes[taskId] || 0) + total / 60) * 10) / 10,
          };
        }
        window.setTimeout(() => setTimerSession(null), 0);
      }
      return { ...current, completedTaskIds: list, completedAt, actualMinutes };
    });
  }

  function toggleRevisionTask(taskId) {
    const wasStarred = Boolean(active?.revisionTaskIds?.includes(taskId));
    updateActivePlan(current => {
      const rev = current.revisionTaskIds || [];
      const list = rev.includes(taskId) ? rev.filter(id => id !== taskId) : [...rev, taskId];
      return { ...current, revisionTaskIds: list };
    });
    notify(!wasStarred ? 'Added to revision list ★' : 'Removed from revision list');
  }

  function saveTaskNote(taskId, text) {
    updateActivePlan(current => ({
      ...current,
      notes: { ...(current.notes || {}), [taskId]: text },
    }));
    notify('Note saved');
  }

  function toggleCompanyComplete(companyQId) {
    updateActivePlan(current => {
      const done = current.companyCompletedIds || [];
      const list = done.includes(companyQId) ? done.filter(id => id !== companyQId) : [...done, companyQId];
      return { ...current, companyCompletedIds: list };
    });
  }

  function toggleCompanyRevision(companyQId) {
    const wasStarred = Boolean(active?.companyRevisionIds?.includes(companyQId));
    updateActivePlan(current => {
      const rev = current.companyRevisionIds || [];
      const list = rev.includes(companyQId) ? rev.filter(id => id !== companyQId) : [...rev, companyQId];
      return { ...current, companyRevisionIds: list };
    });
    notify(!wasStarred ? 'Starred for revision ★' : 'Removed star');
  }

  function saveCompanyNote(companyQId, text) {
    updateActivePlan(current => ({
      ...current,
      companyNotes: { ...(current.companyNotes || {}), [companyQId]: text },
    }));
    notify('Note saved');
  }

  // ── Sync LC / TUF handlers ───────────────────────────────────────────────
  async function handleApplySync(newlyMatchedIds, _matchResult, payload) {
    if (!active || !user) return;
    const { plan: next, addedCount } = applySyncedIdsToPlan(active, newlyMatchedIds, payload);
    setPlans(prev => prev.map(p => (p.id === next.id ? next : p)));
    await savePlan(user.uid, next).catch(err => notify(`Sync error: ${err.message}`));
    setShowSync(false);
    notify(`Synced ${addedCount} solved problem${addedCount === 1 ? '' : 's'}!`);
  }

  async function handleUnsyncPlan() {
    if (!active || !user) return;
    const { plan: next, removedCount } = revertSyncedIdsFromPlan(active);
    setPlans(prev => prev.map(p => (p.id === next.id ? next : p)));
    await savePlan(user.uid, next).catch(err => notify(`Sync error: ${err.message}`));
    notify(`Restored ${removedCount} synced task${removedCount === 1 ? '' : 's'}`);
  }

  const handleRecordHandles = useCallback(
    payload => {
      if (!active || !user) return;
      const { plan: next, changed } = mergeExternalHandles(active, payload);
      if (!changed) return;
      setPlans(prev => prev.map(p => (p.id === next.id ? next : p)));
      savePlan(user.uid, next).catch(() => {});
    },
    [active, user]
  );

  // ── Jump to Today handler ────────────────────────────────────────────────
  function handleJumpToToday() {
    if (!staticSchedule) return;
    const todayStr = today();
    let idx = staticSchedule.sprints.findIndex(s => s.days.some(d => d.date === todayStr));
    let targetDate = todayStr;
    if (idx < 0) {
      idx = findCurrentSprintIndex(staticSchedule.sprints);
      targetDate = staticSchedule.sprints[idx]?.days.find(d => d.questions.length > 0)?.date || todayStr;
    }
    setCurrentSprintIdx(idx);
    setExpandedDay(targetDate);
    window.setTimeout(() => {
      const el = document.getElementById(`day-card-${targetDate}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  }

  function openAdjust() {
    if (!active) return;
    setDraftAvailability({ ...active.availability });
    setDraftPauseDates([...(active.pausedDates || [])]);
    setDraftStartDate(active.startDate > today() ? active.startDate : today());
    setShowPreview(false);
    setShowAdjust(true);
  }

  async function applyAdjustment() {
    if (!active || !user) return;
    const next = {
      ...active,
      availability: draftAvailability,
      pausedDates: draftPauseDates,
      startDate: draftStartDate,
      scheduleVersion: (active.scheduleVersion || 1) + 1,
    };
    setPlans(prev => prev.map(p => (p.id === next.id ? next : p)));
    await savePlan(user.uid, next).catch(err => notify(`Sync error: ${err.message}`));
    setShowAdjust(false);
    setShowPreview(false);
    notify('Schedule updated');
  }

  function addPauseDate(dateStr) {
    if (!dateStr || active?.pausedDates?.includes(dateStr)) return;
    updateActivePlan(current => ({
      ...current,
      pausedDates: [...(current.pausedDates || []), dateStr].sort(),
    }));
    notify('Pause day added; tasks shifted forward');
  }

  function removePauseDate(dateStr) {
    updateActivePlan(current => ({
      ...current,
      pausedDates: (current.pausedDates || []).filter(d => d !== dateStr),
    }));
  }

  async function createNewPlan() {
    const defaultName = newPlanSheetType === 'striverA2Z' ? 'Striver A-Z' : 'Striver 180';
    const name = newPlanName.trim() || defaultName;
    const p = createPlan(name, newPlanStartDate || today(), newPlanHours, newPlanSheetType);
    const wasFirstPlan = plans.length === 0;
    await savePlan(user.uid, p);
    if (wasFirstPlan) trackEvent('first_plan_created', { sheet_type: p.sheetType });
    setPlans(prev => [...prev, p]);
    setActiveId(p.id);
    setShowNewPlan(false);
    setActiveTab('plan');
    setNewPlanSheetType('striver180');
    setNewPlanName('Striver 180');
    setNewPlanHours(2.2);
    setNewPlanStartDate(today());
    notify(`Plan "${p.name}" created (${SHEETS[p.sheetType].shortBadge})`);
  }

  async function confirmDeletePlan() {
    if (!planToDelete) return;
    const targetId = planToDelete.id;
    const targetName = planToDelete.name;
    await deletePlan(user.uid, targetId);
    const remaining = plans.filter(p => p.id !== targetId);
    setPlans(remaining);
    setPlanToDelete(null);
    if (remaining.length > 0) {
      if (activeId === targetId) setActiveId(remaining[0].id);
    } else {
      setActiveId(null);
      setShowNewPlan(true);
    }
    notify(`Deleted "${targetName}"`);
  }

  function exportBackup() {
    const blob = new Blob(
      [JSON.stringify({ app: 'Planli', version: 2, exportedAt: new Date().toISOString(), plans }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'planli-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup exported');
  }

  async function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.plans)) throw new Error('Invalid Planli backup file.');
      for (const p of data.plans) {
        if (!p.id || !p.name || !p.availability || !Array.isArray(p.completedTaskIds)) {
          throw new Error('Backup contains an invalid plan.');
        }
        await savePlan(user.uid, p);
      }
      const reloaded = await getAllPlans(user.uid);
      setPlans(reloaded);
      if (reloaded.length) setActiveId(reloaded[0].id);
      notify(`Imported ${data.plans.length} plan(s)`);
    } catch (err) {
      notify(`Import failed: ${err.message}`);
    }
    event.target.value = '';
  }

  async function handleOpenSheetQuestionDetails(question) {
    notify('Loading solution details…');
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
          matchedTaskIds: [question.taskId],
          description: 'No PDF guide solution matched this question yet. Use the links above to open LeetCode, YouTube, or takeUforward.',
          solutions: {},
        },
        companies: [],
      });
    }
  }

  function handleOpenCompanyFromAnywhere(companyId) {
    setSelectedCompanyId(companyId);
    setActiveTab('companies');
  }

  function handleOpenDayFromHome(dateStr) {
    if (staticSchedule) {
      const idx = staticSchedule.sprints.findIndex(s => s.days.some(d => d.date === dateStr));
      if (idx >= 0) setCurrentSprintIdx(idx);
    }
    setExpandedDay(dateStr);
    setActiveTab('plan');
  }

  async function handleSignOut() {
    await signOut(auth);
    setUser(null);
    setPlans([]);
    setActiveId(null);
    setActiveTab('home');
  }

  // ── Public info & legal routes (accessible signed in or signed out) ──────
  if (routePath === '/about') {
    return <AboutPage onNavigate={navigate} />;
  }
  if (routePath === '/contact') {
    return (
      <>
        <ContactPage onNavigate={navigate} onNotify={notify} />
        {toast && <div className="toast" role="status">{toast}</div>}
      </>
    );
  }
  if (routePath === '/privacy') {
    return <PrivacyPolicyPage onNavigate={navigate} />;
  }
  if (routePath === '/terms') {
    return <TermsPage onNavigate={navigate} />;
  }
  if (!KNOWN_PUBLIC_PATHS.has(routePath)) {
    return <NotFoundPage onNavigate={navigate} />;
  }
  if (routePath === '/preview') {
    return (
      <>
        <PreviewRoadmap
          onNavigate={navigate}
          onStartSignup={() => {
            trackEvent('signup_start', { source: 'preview' });
            navigate(user ? '/' : '/signup');
          }}
          onNotify={notify}
        />
        {toast && <div className="toast" role="status">{toast}</div>}
      </>
    );
  }

  // ── Auth & loading gates ─────────────────────────────────────────────────
  if (user === undefined) {
    return (
      <div className="loading-screen">
        <div className="brand-mark">P</div>
        <p>Checking your session…</p>
      </div>
    );
  }
  if (user === null) {
    return (
      <AuthScreen
        initialMode={routePath === '/login' ? 'login' : 'register'}
        theme={theme}
        onToggleTheme={() => setTheme(t => (t === 'light' ? 'dark' : 'light'))}
        onAuth={u => {
          setUser(u);
          if (routePath === '/login' || routePath === '/signup') navigate('/');
        }}
        onNavigate={navigate}
      />
    );
  }
  if (loading) {
    return (
      <div className="loading-screen">
        <div className="brand-mark">P</div>
        <p>Preparing your study space…</p>
      </div>
    );
  }

  if (!active || !staticSchedule) {
    return (
      <div className="loading-screen welcome-screen">
        <div className="brand-mark">P</div>
        <h2>Welcome, {user.displayName || user.email}!</h2>
        <p>Let&apos;s set up your first personalized study roadmap.</p>
        <button type="button" className="btn btn-primary" onClick={() => setShowNewPlan(true)}>
          + Set up your study plan
        </button>
        {showNewPlan && (
          <NewPlanModal
            canClose={false}
            sheetType={newPlanSheetType}
            setSheetType={setNewPlanSheetType}
            name={newPlanName}
            setName={setNewPlanName}
            startDate={newPlanStartDate}
            setStartDate={setNewPlanStartDate}
            hours={newPlanHours}
            setHours={setNewPlanHours}
            onClose={() => setShowNewPlan(false)}
            onCreate={createNewPlan}
          />
        )}
        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  const completedIds = active.completedTaskIds || [];
  const completedCount = completedIds.length;
  const totalQuestionsCount = activeQuestions.length;
  const progress = Math.round((completedCount / totalQuestionsCount) * 100);
  const remainingQuestions = totalQuestionsCount - completedCount;
  const studyMinutes = computeStudyMinutes(activeQuestions, completedIds, active.actualMinutes);
  const completedSet = new Set(completedIds);
  const todayStr = today();
  const todayTaskDay = staticSchedule.taskDays.find(d => d.date === todayStr) || null;
  const upcomingTaskDay =
    staticSchedule.taskDays.find(
      d => d.date >= todayStr && d.questions.some(q => !completedSet.has(q.taskId))
    ) ||
    staticSchedule.taskDays.find(d => d.date >= todayStr) ||
    null;
  const nextDay =
    todayTaskDay && todayTaskDay.questions.some(q => !completedSet.has(q.taskId))
      ? todayTaskDay
      : upcomingTaskDay || staticSchedule.taskDays.at(-1) || null;
  const overdueCount = staticSchedule.taskDays
    .filter(d => d.date < todayStr)
    .reduce((sum, d) => sum + d.questions.filter(q => !completedSet.has(q.taskId)).length, 0);

  return (
    <div className="app-shell">
      <BottomNav
        activeTab={activeTab}
        onSelect={tab => {
          if (tab === 'companies' && activeTab === 'companies') setSelectedCompanyId(null);
          setActiveTab(tab);
        }}
        revisionCount={revisionQuestions.length}
        activePlanName={active.name}
      />

      <main className="app-main">
        {activeTab === 'home' && (
          <HomeView
            user={user}
            active={active}
            plans={plans}
            activeId={activeId}
            staticSchedule={staticSchedule}
            realCompletionDate={realCompletion?.completionDate}
            progress={progress}
            completedCount={completedCount}
            totalQuestionsCount={totalQuestionsCount}
            studyMinutes={studyMinutes}
            nextDay={nextDay}
            overdueCount={overdueCount}
            companiesCount={companiesCount}
            theme={theme}
            onToggleTheme={() => setTheme(t => (t === 'light' ? 'dark' : 'light'))}
            onOpenPlan={() => setActiveTab('plan')}
            onSelectPlan={(id, openDetails) => {
              setActiveId(id);
              if (openDetails) setActiveTab('plan');
            }}
            onOpenNewPlan={() => setShowNewPlan(true)}
            onOpenDay={handleOpenDayFromHome}
            onOpenAdjust={openAdjust}
            onOpenSync={() => setShowSync(true)}
            onOpenCompanies={() => setActiveTab('companies')}
            onOpenProfile={() => setActiveTab('profile')}
          />
        )}

        {activeTab === 'plan' && (
          <PlanView
            active={active}
            staticSchedule={staticSchedule}
            realCompletionDate={realCompletion?.completionDate}
            currentSprintIdx={currentSprintIdx}
            onChangeSprintIdx={setCurrentSprintIdx}
            expandedDay={expandedDay}
            onToggleDay={date => setExpandedDay(prev => (prev === date ? null : date))}
            onJumpToToday={handleJumpToToday}
            progress={progress}
            completedCount={completedCount}
            totalQuestionsCount={totalQuestionsCount}
            streakDays={streakInfo.streak}
            timerEnabled={timerEnabled}
            timerSession={timerSession}
            timerDefaultMode={timerDefaultMode}
            onStartTimerSession={handleStartTimerSession}
            onTimerToggleRun={handleTimerToggleRun}
            onTimerSwitchMode={handleTimerSwitchMode}
            onTimerReset={handleTimerReset}
            onTimerSaveAndClose={handleTimerSaveAndClose}
            activeTimerKey={timerSession?.key || null}
            onStartTimer={startTimerForQuestion}
            revisionQuestions={revisionQuestions}
            onToggleComplete={toggleCompleteTask}
            onToggleRevision={toggleRevisionTask}
            onSaveNote={saveTaskNote}
            noteTaskId={noteTaskId}
            onToggleNoteTask={key => setNoteTaskId(prev => (prev === key ? null : key))}
            onBackHome={() => setActiveTab('home')}
            onOpenAdjust={openAdjust}
            onOpenSync={() => setShowSync(true)}
            onOpenSprintDrawer={() => setShowSprintDrawer(true)}
            onOpenCompany={handleOpenCompanyFromAnywhere}
            onOpenQuestionDetails={handleOpenSheetQuestionDetails}
            onExportBackup={exportBackup}
            onRequestDeletePlan={() => setPlanToDelete(active)}
          />
        )}

        {activeTab === 'companies' && (
          <CompaniesView
            selectedCompanyId={selectedCompanyId}
            onSelectCompany={setSelectedCompanyId}
            active={active}
            timerEnabled={timerEnabled}
            activeTimerKey={timerSession?.key || null}
            onStartTimer={startTimerForQuestion}
            noteTaskId={noteTaskId}
            onToggleNoteTask={key => setNoteTaskId(prev => (prev === key ? null : key))}
            onToggleCompleteTask={toggleCompleteTask}
            onToggleRevisionTask={toggleRevisionTask}
            onSaveTaskNote={saveTaskNote}
            onToggleCompanyComplete={toggleCompanyComplete}
            onToggleCompanyRevision={toggleCompanyRevision}
            onSaveCompanyNote={saveCompanyNote}
            onOpenQuestionDrawer={(item, companies) => setDrawerState({ item, companies })}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            plans={plans}
            activeId={activeId}
            theme={theme}
            onToggleTheme={() => setTheme(t => (t === 'light' ? 'dark' : 'light'))}
            timerEnabled={timerEnabled}
            timerDefaultMode={timerDefaultMode}
            onToggleTimerEnabled={() => {
              const next = !timerEnabled;
              setTimerEnabled(next);
              if (!next) setTimerSession(null);
              notify(next ? 'Study timer turned ON' : 'Study timer turned OFF');
            }}
            onChangeTimerDefaultMode={mode => {
              setTimerDefaultMode(mode);
              setTimerSession(prev => (prev ? { ...prev, mode } : prev));
            }}
            onSelectPlan={id => {
              setActiveId(id);
              setActiveTab('home');
              notify('Switched plan');
            }}
            onOpenNewPlan={() => setShowNewPlan(true)}
            onRequestDeletePlan={p => setPlanToDelete(p)}
            onExportBackup={exportBackup}
            onImportBackup={importBackup}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      {activeTab !== 'plan' && timerSession && (
        <TimerWidget
          floating
          session={timerSession}
          defaultMode={timerDefaultMode}
          onStartSession={handleStartTimerSession}
          onToggleRun={handleTimerToggleRun}
          onSwitchMode={handleTimerSwitchMode}
          onReset={handleTimerReset}
          onSaveAndClose={handleTimerSaveAndClose}
        />
      )}

      {drawerState && (
        <QuestionDrawer
          item={drawerState.item}
          companies={drawerState.companies}
          onClose={() => setDrawerState(null)}
          onOpenCompany={handleOpenCompanyFromAnywhere}
          onCopyNotify={notify}
        />
      )}

      {showSync && (
        <SyncProgressModal
          plan={active}
          questions={activeQuestions}
          onClose={() => setShowSync(false)}
          onApplySync={handleApplySync}
          onUnsync={handleUnsyncPlan}
          onRecordHandles={handleRecordHandles}
        />
      )}

      {showSprintDrawer && (
        <SprintDrawer
          sheetName={activeSheet.name}
          sprints={staticSchedule.sprints}
          currentSprintIdx={currentSprintIdx}
          completedIds={completedIds}
          onSelectSprint={setCurrentSprintIdx}
          onClose={() => setShowSprintDrawer(false)}
        />
      )}

      {showAdjust && !showPreview && (
        <AdjustModal
          sheetName={activeSheet.name}
          currentAvailability={active.availability}
          draftStartDate={draftStartDate}
          setDraftStartDate={setDraftStartDate}
          draftAvailability={draftAvailability}
          setDraftAvailability={setDraftAvailability}
          draftPauseDates={draftPauseDates}
          setDraftPauseDates={setDraftPauseDates}
          pauseDate={pauseDate}
          setPauseDate={setPauseDate}
          onClose={() => setShowAdjust(false)}
          onPreview={() => setShowPreview(true)}
        />
      )}

      {showAdjust && showPreview && draftSchedule && (
        <PreviewModal
          sheetName={activeSheet.name}
          currentSchedule={staticSchedule}
          draftSchedule={draftSchedule}
          newWeeklyHours={weeklyMinutes(draftAvailability) / 60}
          remainingQuestions={remainingQuestions}
          onBack={() => setShowPreview(false)}
          onClose={() => {
            setShowAdjust(false);
            setShowPreview(false);
          }}
          onConfirm={applyAdjustment}
        />
      )}

      {showNewPlan && (
        <NewPlanModal
          canClose={plans.length > 0}
          sheetType={newPlanSheetType}
          setSheetType={setNewPlanSheetType}
          name={newPlanName}
          setName={setNewPlanName}
          startDate={newPlanStartDate}
          setStartDate={setNewPlanStartDate}
          hours={newPlanHours}
          setHours={setNewPlanHours}
          onClose={() => setShowNewPlan(false)}
          onCreate={createNewPlan}
        />
      )}

      <DeleteConfirmModal plan={planToDelete} onCancel={() => setPlanToDelete(null)} onConfirm={confirmDeletePlan} />

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="loading-screen welcome-screen">
          <div className="brand-mark">P</div>
          <h2>Something went wrong</h2>
          <p>{this.state.error?.message || 'Unexpected rendering error.'}</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            Reload Planli
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
