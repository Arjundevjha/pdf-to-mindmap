import { useState, useEffect, useCallback } from 'react';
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
  Lock,
  Cloud,
  CloudOff,
} from 'lucide-react';
import {
  ALL_PRETEST_QUESTIONS,
  COUNTERBALANCE_MATRIX,
  RESEARCH_PERSONAS,
  RESEARCH_TOPICS,
  type CounterbalanceGroup,
  type PersonaId,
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
  loginOrResumeResearchSession,
  lookupExistingParticipant,
  updateResearchSession,
  type ExistingParticipantPreview,
} from '../../research/researchApi';
import {
  buildPreTestPayload,
  getStepMetadata,
  normalizeParticipantId,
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
    return cached && cached.current_step > 0 ? cached : null;
  });
  const [syncedToCloud, setSyncedToCloud] = useState<boolean | null>(null);
  const [showPersonaDrawer, setShowPersonaDrawer] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Step 0 Login Form State
  const [participantInput, setParticipantInput] = useState('');
  const [accessPin, setAccessPin] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<CounterbalanceGroup>('G1');
  const [selectedPersona, setSelectedPersona] = useState<PersonaId>('P1');
  const [existingPreview, setExistingPreview] = useState<ExistingParticipantPreview>({
    exists: false,
  });
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Step 1 Persona Briefing Confirmation
  const [personaAcknowledged, setPersonaAcknowledged] = useState(false);

  // Step 2 Baseline Pre-Test Answers
  const [preTestAnswers, setPreTestAnswers] = useState<Record<string, number>>(
    () => session?.pre_test_answers?.answers ?? {}
  );
  const [preTestError, setPreTestError] = useState('');

  // Debounced lookup when typing Participant ID on Step 0 to auto-lock group/persona
  useEffect(() => {
    if (session) return;
    const normalized = normalizeParticipantId(participantInput);
    if (!normalized) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const preview = await lookupExistingParticipant(normalized);
      if (cancelled) return;
      setExistingPreview(preview);
      if (preview.exists) {
        if (preview.counterbalance_group) setSelectedGroup(preview.counterbalance_group);
        if (preview.assigned_persona) setSelectedPersona(preview.assigned_persona);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [participantInput, session]);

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

  // Step 0 submit
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const normalizedId = normalizeParticipantId(participantInput);
    if (!normalizedId) {
      setLoginError('Participant ID is required (e.g., P01).');
      return;
    }
    if (accessPin.trim() && !/^\d{4}$/.test(accessPin.trim())) {
      setLoginError('Access PIN must be exactly 4 digits (e.g., 1234).');
      return;
    }

    setIsLoggingIn(true);
    try {
      const res = await loginOrResumeResearchSession({
        participantId: normalizedId,
        accessCode: accessPin.trim(),
        counterbalanceGroup: selectedGroup,
        assignedPersona: selectedPersona,
      });
      setSession(res.session);
      setPreTestAnswers(res.session.pre_test_answers?.answers ?? {});
      setSyncedToCloud(res.syncedToCloud);
      setPersonaAcknowledged(false);
      setExistingPreview({ exists: false });
      if (res.resumed) {
        toast.info(
          `Resumed session for ${res.session.participant_id} at Step ${res.session.current_step} of 11.`
        );
      } else {
        toast.success(`Started new session for ${res.session.participant_id}.`);
      }
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to start session.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogoutParticipant = () => {
    clearLastActiveParticipantId();
    setSession(null);
    setShowPersonaDrawer(false);
    setParticipantInput('');
    setAccessPin('');
    setExistingPreview({ exists: false });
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

  // Steps 3, 5, 7, 9 -> Steps 4, 6, 8, 10
  const handleFinishStudyBlock = async (
    blockNumber: 1 | 2 | 3 | 4,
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

  // Steps 4, 6, 8, 10 -> Steps 5, 7, 9, 11
  const handleSubmitPostBlock = async (
    blockNumber: 1 | 2 | 3 | 4,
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
      current_step: Math.min(11, session.current_step + 1),
    });
  };

  // Step 11 -> Completed
  const handleSubmitSus = async (payload: {
    sus_responses: number[];
    sus_total_score: number;
    persona_reflection: PersonaReflectionPayload;
    completed_at: string;
  }) => {
    await persistUpdate({
      ...payload,
      current_step: 11,
    });
    toast.success('Study completed and saved successfully!');
  };

  // STEP 0: Research Login & Resume Screen
  if (!session || session.current_step === 0) {
    return (
      <div className="min-h-screen w-full bg-slate-50 font-sans flex flex-col">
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

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 p-6 sm:p-8 space-y-5">
            <div>
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                Step 0 of 11 • Session Login / Resume
              </span>
              <h1 className="text-lg font-bold text-slate-900 mt-2">
                ADHD Persona A/B Crossover Study
              </h1>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Enter your assigned Participant ID and 4-digit PIN. If you previously started a session, your exact step and saved answers will be restored automatically.
              </p>
            </div>

            {existingPreview.exists && (
              <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs flex items-start gap-2">
                <Lock className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
                <div>
                  <span className="font-bold">Existing session found</span> (currently at Step{' '}
                  {existingPreview.current_step} of 11). Group{' '}
                  <strong>{existingPreview.counterbalance_group}</strong> and Persona{' '}
                  <strong>{existingPreview.assigned_persona}</strong> are locked to preserve study integrity.
                </div>
              </div>
            )}

            {loginError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="participant-id"
                    className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5"
                  >
                    Participant ID *
                  </label>
                  <input
                    id="participant-id"
                    type="text"
                    required
                    value={participantInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setParticipantInput(val);
                      setExistingPreview({ exists: false });
                    }}
                    placeholder="e.g., P01"
                    className="w-full text-xs bg-slate-50 border border-slate-200 text-slate-800 px-3 py-2 font-semibold uppercase focus:outline-none focus:border-blue-500"
                    disabled={isLoggingIn}
                  />
                </div>

                <div>
                  <label
                    htmlFor="access-pin"
                    className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5"
                  >
                    4-Digit Access PIN
                  </label>
                  <input
                    id="access-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={accessPin}
                    onChange={(e) => setAccessPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="e.g., 1234"
                    className="w-full text-xs bg-slate-50 border border-slate-200 text-slate-800 px-3 py-2 font-mono font-semibold focus:outline-none focus:border-blue-500"
                    disabled={isLoggingIn}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="counterbalance-group"
                  className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5"
                >
                  Counterbalance Group {existingPreview.exists && '(Locked)'}
                </label>
                <select
                  id="counterbalance-group"
                  value={selectedGroup}
                  onChange={(e) => setSelectedGroup(e.target.value as CounterbalanceGroup)}
                  disabled={isLoggingIn || existingPreview.exists}
                  className="w-full text-xs bg-slate-50 border border-slate-200 text-slate-800 px-3 py-2 font-medium focus:outline-none focus:border-blue-500 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <option value="G1">G1 — S1(PDF) → H1(PDF) → S2(MindMap) → H2(MindMap)</option>
                  <option value="G2">G2 — S2(PDF) → H2(PDF) → S1(MindMap) → H1(MindMap)</option>
                  <option value="G3">G3 — S1(MindMap) → H1(MindMap) → S2(PDF) → H2(PDF)</option>
                  <option value="G4">G4 — S2(MindMap) → H2(MindMap) → S1(PDF) → H1(PDF)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="assigned-persona"
                  className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5"
                >
                  Assigned ADHD Persona {existingPreview.exists && '(Locked)'}
                </label>
                <select
                  id="assigned-persona"
                  value={selectedPersona}
                  onChange={(e) => setSelectedPersona(e.target.value as PersonaId)}
                  disabled={isLoggingIn || existingPreview.exists}
                  className="w-full text-xs bg-slate-50 border border-slate-200 text-slate-800 px-3 py-2 font-medium focus:outline-none focus:border-blue-500 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <option value="P1">P1: Wall-of-Text Paralyzed</option>
                  <option value="P2">P2: Impulsive Skimmer</option>
                  <option value="P3">P3: Working-Memory Bottlenecked</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold py-2.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {isLoggingIn
                    ? 'Loading Session...'
                    : existingPreview.exists
                      ? 'Resume Study Session'
                      : 'Start Study Session'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  // Active Session State (Steps 1..11)
  const stepMeta = getStepMetadata(session.current_step, session.counterbalance_group);
  const persona = RESEARCH_PERSONAS[session.assigned_persona];
  const progressPct = Math.round((session.current_step / 11) * 100);

  const activeBlockSchedule =
    stepMeta.blockNumber !== undefined
      ? COUNTERBALANCE_MATRIX[session.counterbalance_group][stepMeta.blockNumber - 1]
      : null;
  const activeBlockTopic = activeBlockSchedule
    ? RESEARCH_TOPICS[activeBlockSchedule.topicId]
    : null;

  return (
    <div className="min-h-screen w-full bg-slate-50 font-sans flex flex-col">
      {/* Persistent Research Header Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shrink-0">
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
              Group {session.counterbalance_group}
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
              <span className="hidden sm:inline">View My ADHD Persona Card</span>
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
                Step {session.current_step} of 11: {stepMeta.label}
              </div>
            </div>
            <div className="text-xs font-bold text-slate-800 md:hidden">
              {session.current_step}/11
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
              title="Switch participant / exit session"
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

        {/* Collapsible ADHD Persona Reference Card */}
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
                  Behavioral Rules to Maintain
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
      <main className="flex-1 w-full">
        {/* STEP 1: Persona Briefing Card */}
        {stepMeta.phase === 'briefing' && (
          <div className="w-full max-w-3xl mx-auto px-4 py-8 space-y-6">
            <div className="bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
              <div>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                  Step 1 of 11 • Persona Briefing
                </span>
                <h1 className="text-xl font-bold text-slate-900 mt-2">
                  {persona.fullLabel}
                </h1>
                <p className="text-xs text-slate-500 mt-1 italic">{persona.tagline}</p>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Cognitive Profile
                </h2>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {persona.cognitiveProfile}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-amber-50/60 border border-amber-200 space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                    Key Friction Triggers
                  </h2>
                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-700 leading-relaxed">
                    {persona.triggers.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 bg-blue-50/60 border border-blue-200 space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-blue-800">
                    Concrete Behavioral Rules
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
                    I understand my persona constraints ({persona.fullLabel}) and will adopt these behavioral rules throughout all 4 study blocks and workload ratings.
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

        {/* STEP 2: Baseline Pre-Test (8 MCQs across S1, S2, H1, H2) */}
        {stepMeta.phase === 'pretest' && (
          <form
            onSubmit={handleSubmitPreTest}
            className="w-full max-w-4xl mx-auto px-4 py-6 space-y-6"
          >
            <div className="bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-white">
                  Step 2 of 11 • Baseline Pre-Test
                </span>
                <h2 className="text-base font-bold text-slate-900 mt-2">
                  Prior Knowledge Check (8 Questions)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Answer 2 quick baseline questions per topic (Physics, Math, Geography, Social Studies) before seeing any study material. Guessing is fine if unsure.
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

        {/* STEPS 3, 5, 7, 9: Study Blocks 1 to 4 */}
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

        {/* STEPS 4, 6, 8, 10: Post-Block Cognitive Load + Knowledge Test */}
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

        {/* STEP 11: Final SUS & Completion */}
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
