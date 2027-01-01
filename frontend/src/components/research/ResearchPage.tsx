import { useState, useEffect, useCallback, useRef } from 'react';
import {
  FlaskConical,
  ArrowLeft,
  ArrowRight,
  Brain,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Cloud,
  CloudOff,
  UserPlus,
  LogIn,
  BookOpen,
} from 'lucide-react';
import {
  ALL_PRETEST_QUESTIONS,
  COUNTERBALANCE_MATRIX,
  GROUP_LABELS,
  RESEARCH_PERSONAS,
  RESEARCH_TOPICS,
  type TopicId,
} from '../../data/researchTopics';
import type {
  BlockResultRecord,
  MicroTlxRatings,
  PersonaReflectionPayload,
  PostTestAnswersPayload,
  ResearchSessionRecord,
} from '../../research/researchTypes';
import {
  clearLastActiveParticipantId,
  getLastActiveParticipantId,
  loadLocalSessionCache,
  refreshResearchSession,
  signInResearchParticipant,
  signUpResearchParticipant,
  updateResearchSession,
} from '../../research/researchApi';
import {
  TOTAL_RESEARCH_STEPS,
  buildPreTestPayload,
  getStepMetadata,
} from '../../research/researchUtils';
import { useToast } from '../Toast';
import { StudyBlockView } from './StudyBlockView';
import { PostBlockAssessment } from './PostBlockAssessment';
import { SusCompletionView } from './SusCompletionView';

interface ResearchPageProps {
  onNavigateHome: () => void;
}

export function ResearchPage({ onNavigateHome }: ResearchPageProps) {
  const toast = useToast();

  const [session, setSession] = useState<ResearchSessionRecord | null>(() => {
    const lastId = getLastActiveParticipantId();
    if (!lastId) return null;
    const cached = loadLocalSessionCache(lastId);
    // Guard against stale v1 sessions with incompatible group/persona keys
    if (
      cached &&
      cached.current_step > 0 &&
      cached.counterbalance_group in COUNTERBALANCE_MATRIX &&
      cached.assigned_persona in RESEARCH_PERSONAS
    ) {
      return cached;
    }
    return null;
  });
  const [syncedToCloud, setSyncedToCloud] = useState<boolean | null>(null);
  const [showPersonaDrawer, setShowPersonaDrawer] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const mainScrollRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [session?.current_step]);

  // Step 0 Self-Service Auth Form State
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Step 1 Persona & Instructions Briefing Confirmation
  const [personaAcknowledged, setPersonaAcknowledged] = useState(false);

  // Step 2 Baseline Pre-Test Answers
  const [preTestAnswers, setPreTestAnswers] = useState<Record<string, number>>(
    () => session?.pre_test_answers?.answers ?? {}
  );
  const [preTestError, setPreTestError] = useState('');

  // Re-sync cached session with Supabase on mount so cross-device progress is never overwritten
  useEffect(() => {
    if (!session || session.local_only || !session.session_token) return;
    let cancelled = false;
    refreshResearchSession(session).then((res) => {
      if (cancelled) return;
      if (res.expired) {
        clearLastActiveParticipantId();
        setSession(null);
        toast.info('Signed in on another device — please sign in again to continue.');
        return;
      }
      if (res.syncedToCloud) {
        setSession(res.session);
        setPreTestAnswers(res.session.pre_test_answers?.answers ?? {});
        setSyncedToCloud(true);
      }
    });
    return () => {
      cancelled = true;
    };
    // Run once on initial mount for cached session hydration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistUpdate = useCallback(
    async (patch: Partial<ResearchSessionRecord>) => {
      if (!session) return;
      setIsTransitioning(true);
      try {
        const result = await updateResearchSession(session, patch);
        setSession(result.session);
        setSyncedToCloud(result.syncedToCloud);
        if (!result.syncedToCloud) {
          toast.warning('Saved locally — cloud sync will retry on next step.');
        }
      } finally {
        setIsTransitioning(false);
      }
    },
    [session, toast]
  );

  // Step 0 submit (Sign Up or Sign In)
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    if (authMode === 'signup' && passwordInput !== confirmPasswordInput) {
      setLoginError('Passwords do not match.');
      return;
    }

    setIsLoggingIn(true);
    try {
      const res =
        authMode === 'signup'
          ? await signUpResearchParticipant(usernameInput, passwordInput)
          : await signInResearchParticipant(usernameInput, passwordInput);

      setSession(res.session);
      setPreTestAnswers(res.session.pre_test_answers?.answers ?? {});
      setSyncedToCloud(res.syncedToCloud);
      setPersonaAcknowledged(false);
      setPasswordInput('');
      setConfirmPasswordInput('');

      if (res.resumed) {
        toast.info(
          `Welcome back (${res.session.participant_id}) — resumed at Step ${res.session.current_step} of ${TOTAL_RESEARCH_STEPS}.`
        );
      } else {
        toast.success(
          `Account created! Assigned ID ${res.session.participant_id} (${res.session.counterbalance_group} • ${res.session.assigned_persona}).`
        );
      }
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to continue.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogoutParticipant = () => {
    clearLastActiveParticipantId();
    setSession(null);
    setShowPersonaDrawer(false);
    setUsernameInput('');
    setPasswordInput('');
    setConfirmPasswordInput('');
    setLoginError('');
  };

  // Step 1 -> Step 2
  const handleCompleteBriefing = async () => {
    if (!personaAcknowledged) return;
    await persistUpdate({ current_step: 2 });
  };

  // Step 2 -> Step 3
  const handleSubmitPreTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setPreTestError('');
    const answeredCount = ALL_PRETEST_QUESTIONS.filter(
      (q) => preTestAnswers[q.id] !== undefined
    ).length;
    if (answeredCount < ALL_PRETEST_QUESTIONS.length) {
      setPreTestError(
        `Please answer all ${ALL_PRETEST_QUESTIONS.length} baseline questions (${answeredCount}/${ALL_PRETEST_QUESTIONS.length} answered).`
      );
      return;
    }

    const payload = buildPreTestPayload(ALL_PRETEST_QUESTIONS, preTestAnswers);
    await persistUpdate({
      pre_test_answers: payload,
      current_step: 3,
    });
  };

  // Steps 3, 5 -> Steps 4, 6
  const handleFinishStudyBlock = async (
    blockNumber: 1 | 2,
    timing: BlockResultRecord
  ) => {
    if (!session) return;
    const blockKey = `block_${blockNumber}`;
    const nextBlockResults = {
      ...session.block_results,
      [blockKey]: {
        ...(session.block_results?.[blockKey] || {}),
        ...timing,
      },
    };
    await persistUpdate({
      block_results: nextBlockResults,
      current_step: session.current_step + 1,
    });
  };

  // Steps 4, 6 -> Steps 5, 7
  const handleSubmitPostBlock = async (
    blockNumber: 1 | 2,
    topicId: TopicId,
    modality: 'pdf' | 'mindmap',
    assessment: {
      micro_tlx: MicroTlxRatings;
      post_test_answers: PostTestAnswersPayload;
      post_recall_score: number;
      post_application_score: null;
    }
  ) => {
    if (!session) return;
    const blockKey = `block_${blockNumber}`;
    const existingBlock = session.block_results?.[blockKey];
    const mergedBlock: BlockResultRecord = {
      topic_id: existingBlock?.topic_id || topicId,
      modality: existingBlock?.modality || modality,
      loaded_at: existingBlock?.loaded_at || new Date().toISOString(),
      first_action_at: existingBlock?.first_action_at ?? null,
      ttfa_ms: existingBlock?.ttfa_ms ?? null,
      active_study_ms: existingBlock?.active_study_ms ?? 0,
      ...assessment,
    };

    await persistUpdate({
      block_results: {
        ...session.block_results,
        [blockKey]: mergedBlock,
      },
      current_step: Math.min(TOTAL_RESEARCH_STEPS, session.current_step + 1),
    });
  };

  // Step 7 -> Completed
  const handleSubmitSus = async (payload: {
    sus_responses: number[] | null;
    sus_total_score: number | null;
    persona_reflection: PersonaReflectionPayload;
    completed_at: string;
  }) => {
    await persistUpdate({
      ...payload,
      current_step: TOTAL_RESEARCH_STEPS,
    });
    toast.success('Study completed and saved successfully!');
  };

  // STEP 0: Self-Service Sign Up / Sign In Screen
  if (!session || session.current_step === 0) {
    return (
      <div className="h-screen w-full bg-slate-50 font-sans flex flex-col overflow-hidden">
        {/* Minimal Top Nav */}
        <header className="h-[52px] bg-white border-b border-slate-200 px-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-blue-600" />
            <span className="text-xs font-bold text-slate-800 tracking-tight">
              SRP Evaluation Study — /research
            </span>
          </div>
          <button
            type="button"
            onClick={onNavigateHome}
            className="px-2.5 py-1.5 border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Main App
          </button>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto flex p-4">
          <div className="w-full max-w-md m-auto bg-white border border-slate-200 p-6 sm:p-8 space-y-5">
            <div>
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                Step 0 of {TOTAL_RESEARCH_STEPS} • Participant Account
              </span>
              <h1 className="text-lg font-bold text-slate-900 mt-2">
                O-Level Study Tool Evaluation
              </h1>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {authMode === 'signup'
                  ? 'Create a username and password to start. You will be automatically assigned your study group, persona, and instructions — and you can sign back in anytime to continue.'
                  : 'Sign back in with your username and password to resume right where you left off, even on a different device.'}
              </p>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-2 border border-slate-200 bg-slate-50 p-1 gap-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setLoginError('');
                }}
                className={`py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  authMode === 'signup'
                    ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Sign Up (New)
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setLoginError('');
                }}
                className={`py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  authMode === 'signin'
                    ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In (Resume)
              </button>
            </div>

            {loginError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="research-username"
                  className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5"
                >
                  Username *
                </label>
                <input
                  id="research-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="e.g., alex_tan"
                  className="w-full text-xs bg-slate-50 border border-slate-200 text-slate-800 px-3 py-2 font-medium focus:outline-none focus:border-blue-500"
                  disabled={isLoggingIn}
                />
                {authMode === 'signup' && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    3–32 characters (letters, numbers, _, ., -). Kept private — exports use an anonymized ID.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="research-password"
                  className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5"
                >
                  Password *
                </label>
                <input
                  id="research-password"
                  type="password"
                  required
                  autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="At least 4 characters"
                  className="w-full text-xs bg-slate-50 border border-slate-200 text-slate-800 px-3 py-2 font-medium focus:outline-none focus:border-blue-500"
                  disabled={isLoggingIn}
                />
              </div>

              {authMode === 'signup' && (
                <div>
                  <label
                    htmlFor="research-confirm-password"
                    className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5"
                  >
                    Confirm Password *
                  </label>
                  <input
                    id="research-confirm-password"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full text-xs bg-slate-50 border border-slate-200 text-slate-800 px-3 py-2 font-medium focus:outline-none focus:border-blue-500"
                    disabled={isLoggingIn}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold py-2.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {isLoggingIn
                    ? authMode === 'signup'
                      ? 'Assigning Group & Persona...'
                      : 'Signing In...'
                    : authMode === 'signup'
                      ? 'Sign Up & Get My Assignment'
                      : 'Sign In & Resume Study'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  // Active Session State (Steps 1..7)
  const stepMeta = getStepMetadata(session.current_step, session.counterbalance_group);
  const persona = RESEARCH_PERSONAS[session.assigned_persona];
  const groupInfo = GROUP_LABELS[session.counterbalance_group];
  const groupSchedule = COUNTERBALANCE_MATRIX[session.counterbalance_group];
  const progressPct = Math.round((session.current_step / TOTAL_RESEARCH_STEPS) * 100);

  const activeBlockSchedule =
    stepMeta.blockNumber !== undefined
      ? groupSchedule[stepMeta.blockNumber - 1]
      : null;
  const activeBlockTopic = activeBlockSchedule
    ? RESEARCH_TOPICS[activeBlockSchedule.topicId]
    : null;

  return (
    <div className="h-screen w-full bg-slate-50 font-sans flex flex-col overflow-hidden">
      {/* Persistent Research Header Bar */}
      <header className="bg-white border-b border-slate-200 z-30 shrink-0">
        <div className="h-[54px] px-4 flex items-center justify-between gap-3">
          {/* Left: Participant ID, Group, Collapsible Persona Card Trigger */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onNavigateHome}
              className="p-1.5 border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 cursor-pointer shrink-0"
              title="Back to Main App"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>

            <span className="px-2 py-1 bg-slate-900 text-white text-[11px] font-mono font-bold shrink-0">
              {session.participant_id}
            </span>

            <span className="px-2 py-1 bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold shrink-0">
              {session.counterbalance_group}
            </span>

            <button
              type="button"
              onClick={() => setShowPersonaDrawer((prev) => !prev)}
              className={`px-2.5 py-1 border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                showPersonaDrawer
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View My Persona Card</span>
              <span className="sm:hidden">{session.assigned_persona}</span>
              {showPersonaDrawer ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Right: Step Progress Indicator + Sync Badge + Logout */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right hidden md:block">
              <div className="text-xs font-bold text-slate-800">
                Step {session.current_step} of {TOTAL_RESEARCH_STEPS}: {stepMeta.label}
              </div>
            </div>
            <div className="text-xs font-bold text-slate-800 md:hidden">
              {session.current_step}/{TOTAL_RESEARCH_STEPS}
            </div>

            {syncedToCloud !== null && (
              <span
                title={
                  syncedToCloud
                    ? 'Synced with Supabase database'
                    : 'Saved locally (offline fallback)'
                }
                className="text-slate-400"
              >
                {syncedToCloud ? (
                  <Cloud className="w-4 h-4 text-emerald-600" />
                ) : (
                  <CloudOff className="w-4 h-4 text-amber-500" />
                )}
              </span>
            )}

            <button
              type="button"
              onClick={handleLogoutParticipant}
              className="p-1.5 border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 cursor-pointer"
              title="Sign out (progress is saved)"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Thin Progress Bar */}
        <div className="h-1 w-full bg-slate-100">
          <div
            className="h-full bg-blue-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Collapsible Persona Reference Card */}
        {showPersonaDrawer && (
          <div className="bg-blue-50/70 border-t border-blue-200 px-4 py-4">
            <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                  Your Active Study Persona
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                  {persona.fullLabel}
                </h3>
                <p className="text-slate-700 mt-1.5 leading-relaxed">
                  {persona.cognitiveProfile}
                </p>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700 mb-1">
                  Guidelines to Maintain
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700 leading-relaxed">
                  {persona.behavioralRules.map((rule, idx) => (
                    <li key={idx}>{rule}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Step Content */}
      <main ref={mainScrollRef} className="flex-1 min-h-0 w-full overflow-y-auto">
        {/* STEP 1: Auto-Assigned Group, Persona & Study Instructions */}
        {stepMeta.phase === 'briefing' && (
          <div className="w-full max-w-3xl mx-auto px-4 py-8 space-y-6">
            <div className="bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
              <div>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                  Step 1 of {TOTAL_RESEARCH_STEPS} • Your Assignment &amp; Instructions
                </span>
                <h1 className="text-xl font-bold text-slate-900 mt-2">
                  {persona.fullLabel}
                </h1>
                <p className="text-xs text-slate-500 mt-1 italic">{persona.tagline}</p>
              </div>

              {/* Auto-Assigned Group & 2-Block Schedule */}
              <div className="p-4 bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Assigned Study Track: {groupInfo.title}
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-slate-600 bg-white border border-slate-200 px-2 py-0.5">
                    ID: {session.participant_id}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {groupSchedule.map((item) => {
                    const topic = RESEARCH_TOPICS[item.topicId];
                    return (
                      <div
                        key={item.blockNumber}
                        className="p-3 bg-white border border-slate-200 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Block {item.blockNumber} of 2
                          </span>
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-bold uppercase border ${
                              item.modality === 'mindmap'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {item.modality === 'mindmap' ? 'Interactive Mind Map' : 'Static PDF'}
                          </span>
                        </div>
                        <div className="font-bold text-slate-800">{topic.subjectLabel}</div>
                        <div className="text-[11px] text-slate-500">{topic.title}</div>
                      </div>
                    );
                  })}
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Progress saves automatically after every step. You may close this page and sign back in later with your username and password to continue.
                </p>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Your Persona Profile
                </h2>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {persona.cognitiveProfile}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-amber-50/60 border border-amber-200 space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                    {session.assigned_persona === 'ADHD'
                      ? 'Key Friction Triggers'
                      : 'What to Notice'}
                  </h2>
                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-700 leading-relaxed">
                    {persona.triggers.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 bg-blue-50/60 border border-blue-200 space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-blue-800">
                    Study Guidelines
                  </h2>
                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-700 leading-relaxed">
                    {persona.behavioralRules.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-4">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={personaAcknowledged}
                    onChange={(e) => setPersonaAcknowledged(e.target.checked)}
                    className="mt-0.5 accent-blue-600 w-4 h-4"
                  />
                  <span className="text-xs font-semibold text-slate-800 leading-relaxed">
                    I understand my assigned group ({session.counterbalance_group}) and persona ({persona.fullLabel}) and am ready to complete both study blocks and their short assessments.
                  </span>
                </label>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!personaAcknowledged || isTransitioning}
                    onClick={handleCompleteBriefing}
                    className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>
                      {isTransitioning
                        ? 'Saving...'
                        : 'Proceed to Baseline Pre-Test (Step 2)'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Baseline Pre-Test (4 MCQs across S1 Mathematics & H2 Social Studies) */}
        {stepMeta.phase === 'pretest' && (
          <form
            onSubmit={handleSubmitPreTest}
            className="w-full max-w-4xl mx-auto px-4 py-6 space-y-6"
          >
            <div className="bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-white">
                  Step 2 of {TOTAL_RESEARCH_STEPS} • Baseline Pre-Test
                </span>
                <h2 className="text-base font-bold text-slate-900 mt-2">
                  Prior Knowledge Check ({ALL_PRETEST_QUESTIONS.length} Questions)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Answer 2 quick baseline questions per topic (Mathematics and Social Studies) before seeing any study material. Guessing is fine if unsure.
                </p>
              </div>
              <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700">
                {Object.keys(preTestAnswers).length} / {ALL_PRETEST_QUESTIONS.length} answered
              </div>
            </div>

            <div className="space-y-4">
              {ALL_PRETEST_QUESTIONS.map((q, idx) => {
                const topic = RESEARCH_TOPICS[q.topicId];
                return (
                  <div
                    key={q.id}
                    className="bg-white border border-slate-200 p-5 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                        {topic.subjectLabel}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 leading-relaxed">
                      {idx + 1}. {q.prompt}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const checked = preTestAnswers[q.id] === optIdx;
                        return (
                          <label
                            key={optIdx}
                            className={`flex items-start gap-2.5 p-2.5 border text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'bg-blue-50 border-blue-500 text-slate-900 font-semibold'
                                : 'bg-slate-50/50 border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              checked={checked}
                              onChange={() =>
                                setPreTestAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: optIdx,
                                }))
                              }
                              className="mt-0.5 accent-blue-600"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {preTestError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {preTestError}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isTransitioning}
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isTransitioning
                    ? 'Saving Pre-Test...'
                    : 'Submit Pre-Test & Begin Block 1'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* STEPS 3, 5: Study Blocks 1 and 2 */}
        {stepMeta.phase === 'study' &&
          stepMeta.blockNumber &&
          activeBlockSchedule &&
          activeBlockTopic && (
            <StudyBlockView
              key={`study-block-${stepMeta.blockNumber}-${activeBlockTopic.id}`}
              participantId={session.participant_id}
              blockNumber={stepMeta.blockNumber}
              topic={activeBlockTopic}
              modality={activeBlockSchedule.modality}
              isSubmitting={isTransitioning}
              onFinishStudy={(timing) =>
                handleFinishStudyBlock(stepMeta.blockNumber!, timing)
              }
            />
          )}

        {/* STEPS 4, 6: Post-Block Cognitive Load + Knowledge Test */}
        {stepMeta.phase === 'postblock' &&
          stepMeta.blockNumber &&
          activeBlockSchedule &&
          activeBlockTopic && (
            <PostBlockAssessment
              key={`post-block-${stepMeta.blockNumber}-${activeBlockTopic.id}`}
              blockNumber={stepMeta.blockNumber}
              topic={activeBlockTopic}
              modality={activeBlockSchedule.modality}
              persona={persona}
              isSubmitting={isTransitioning}
              onSubmit={(assessment) =>
                handleSubmitPostBlock(
                  stepMeta.blockNumber!,
                  activeBlockTopic.id,
                  activeBlockSchedule.modality,
                  assessment
                )
              }
            />
          )}

        {/* STEP 7: Final SUS / Reflection & Completion */}
        {stepMeta.phase === 'sus' && (
          <SusCompletionView
            session={session}
            isSubmitting={isTransitioning}
            onSubmitSus={handleSubmitSus}
            onNavigateHome={onNavigateHome}
          />
        )}
      </main>
    </div>
  );
}
