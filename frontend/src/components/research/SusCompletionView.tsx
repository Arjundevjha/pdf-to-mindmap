import { useState } from 'react';
import { CheckCircle2, Download, Lock, Sparkles, ArrowLeft } from 'lucide-react';
import {
  SUS_ITEMS,
  RESEARCH_PERSONAS,
  GROUP_LABELS,
} from '../../data/researchTopics';
import type {
  PersonaReflectionPayload,
  ResearchSessionRecord,
} from '../../research/researchTypes';
import {
  TOTAL_RESEARCH_STEPS,
  computeSusScore,
  groupUsesMindmap,
} from '../../research/researchUtils';
import { exportAllResearchDataCsv } from '../../research/researchApi';

interface SusCompletionViewProps {
  session: ResearchSessionRecord;
  isSubmitting: boolean;
  onSubmitSus: (payload: {
    sus_responses: number[] | null;
    sus_total_score: number | null;
    persona_reflection: PersonaReflectionPayload;
    completed_at: string;
  }) => void;
  onNavigateHome: () => void;
}

const ADMIN_PASSCODE =
  (import.meta.env.VITE_RESEARCH_ADMIN_PASSCODE as string | undefined) || 'SRP2026';

export function SusCompletionView({
  session,
  isSubmitting,
  onSubmitSus,
  onNavigateHome,
}: SusCompletionViewProps) {
  const [susValues, setSusValues] = useState<Array<number | null>>(() =>
    session.sus_responses && session.sus_responses.length === 10
      ? [...session.sus_responses]
      : Array(10).fill(null)
  );
  const [personaFitRating, setPersonaFitRating] = useState<number | null>(
    session.persona_reflection?.persona_fit_rating ?? null
  );
  const [modalityPreference, setModalityPreference] = useState<
    'mindmap' | 'pdf' | 'no_preference' | ''
  >(session.persona_reflection?.modality_preference ?? '');
  const [openFeedback, setOpenFeedback] = useState(
    session.persona_reflection?.open_feedback ?? ''
  );
  const [validationError, setValidationError] = useState('');

  // Admin Export state
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminInput, setAdminInput] = useState('');
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [exportStatus, setExportStatus] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const persona = RESEARCH_PERSONAS[session.assigned_persona];
  const usesMindmap = groupUsesMindmap(session.counterbalance_group);
  const groupInfo = GROUP_LABELS[session.counterbalance_group];
  const isCompleted = Boolean(session.completed_at);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');

    if (usesMindmap) {
      if (susValues.some((v) => v === null)) {
        setValidationError('Please rate all 10 System Usability Scale (SUS) statements.');
        return;
      }

      if (personaFitRating === null || !modalityPreference) {
        setValidationError('Please complete both Persona-Fit Reflection items before submitting.');
        return;
      }

      const concreteResponses = susValues as number[];
      const score = computeSusScore(concreteResponses);
      if (score === null) {
        setValidationError('Invalid SUS response values detected.');
        return;
      }

      onSubmitSus({
        sus_responses: concreteResponses,
        sus_total_score: score,
        persona_reflection: {
          persona_fit_rating: personaFitRating,
          modality_preference: modalityPreference,
          open_feedback: openFeedback.trim(),
        },
        completed_at: new Date().toISOString(),
      });
      return;
    }

    // G1 (Control — All Static PDF): skip Mind-Map SUS and modality preference
    if (personaFitRating === null) {
      setValidationError('Please select a Study Reflection rating before submitting.');
      return;
    }

    onSubmitSus({
      sus_responses: null,
      sus_total_score: null,
      persona_reflection: {
        persona_fit_rating: personaFitRating,
        open_feedback: openFeedback.trim(),
      },
      completed_at: new Date().toISOString(),
    });
  };

  const handleUnlockAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    if (adminInput.trim() === ADMIN_PASSCODE) {
      setAdminUnlocked(true);
    } else {
      setAdminError('Invalid admin passcode.');
    }
  };

  const handleExportCsv = async () => {
    setIsExporting(true);
    setExportStatus('');
    try {
      const { csv, rowCount, source } = await exportAllResearchDataCsv();
      if (!csv || rowCount === 0) {
        setExportStatus('No research sessions found to export.');
        return;
      }
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateTag = new Date().toISOString().slice(0, 10);
      a.download = `srp_research_export_${dateTag}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setExportStatus(`Exported ${rowCount} participant row(s) (source: ${source}).`);
    } catch (err) {
      setExportStatus(
        `Export failed: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    } finally {
      setIsExporting(false);
    }
  };

  if (isCompleted) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 py-10 space-y-6">
        <div className="bg-white border border-slate-200 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            Study Session Completed — Thank You!
          </h2>
          <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
            Both study blocks, cognitive load ratings, assessments, and final survey responses have been recorded for participant{' '}
            <strong className="text-slate-900">{session.participant_id}</strong> ({groupInfo.title}).
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 text-left">
            <div className="p-3 bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Participant
              </div>
              <div className="text-sm font-bold text-slate-800 mt-0.5">
                {session.participant_id}
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Group
              </div>
              <div className="text-sm font-bold text-slate-800 mt-0.5">
                {session.counterbalance_group}
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Persona
              </div>
              <div className="text-sm font-bold text-slate-800 mt-0.5">
                {session.assigned_persona}
              </div>
            </div>
            <div className="p-3 bg-blue-50 border border-blue-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                SUS Score
              </div>
              <div className="text-sm font-bold text-blue-800 mt-0.5">
                {session.sus_total_score !== null
                  ? `${session.sus_total_score} / 100`
                  : usesMindmap
                    ? '—'
                    : 'N/A (Control)'}
              </div>
            </div>
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onNavigateHome}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Main App
            </button>
            <button
              type="button"
              onClick={() => setShowAdminPanel((prev) => !prev)}
              className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Researcher Data Export
            </button>
          </div>
        </div>

        {/* Admin-Only CSV Export Panel */}
        {showAdminPanel && (
          <div className="bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-slate-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Admin Export — All Study Data (CSV)
              </h3>
            </div>

            {!adminUnlocked ? (
              <form onSubmit={handleUnlockAdmin} className="flex flex-wrap items-center gap-2">
                <input
                  type="password"
                  value={adminInput}
                  onChange={(e) => setAdminInput(e.target.value)}
                  placeholder="Enter admin passcode"
                  className="text-xs bg-slate-50 border border-slate-200 px-3 py-2 text-slate-800 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  Unlock Export
                </button>
                {adminError && (
                  <span className="text-xs font-semibold text-rose-600">{adminError}</span>
                )}
              </form>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Exports the flattened <code className="bg-slate-100 px-1 py-0.5">research_export_summary</code> dataset with Hake’s Normalized Learning Gain, mean RTLX workload, SUS scores, and paired PDF vs. Mind-Map averages.
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={isExporting}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {isExporting ? 'Exporting...' : 'Export All Data (CSV)'}
                  </button>
                  {exportStatus && (
                    <span className="text-xs text-slate-600 font-medium">{exportStatus}</span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const answeredCount = susValues.filter((v) => v !== null).length;

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-4xl mx-auto px-4 py-6 space-y-6"
    >
      {/* Intro */}
      <div className="bg-white border border-slate-200 p-5">
        <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-blue-600 text-white">
          Final Step ({TOTAL_RESEARCH_STEPS} of {TOTAL_RESEARCH_STEPS})
        </span>
        <h2 className="text-base font-bold text-slate-900 mt-2">
          {usesMindmap
            ? 'System Usability Scale (SUS) & Persona Reflection'
            : 'Final Study Reflection'}
        </h2>
        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
          {usesMindmap ? (
            <>
              Evaluate the <strong>PDF-to-Mindmap</strong> interface you used during your Mind-Map study block from the perspective of{' '}
              <strong>{persona.fullLabel}</strong>.
            </>
          ) : (
            <>
              You completed both passages in the <strong>Static PDF Control</strong> track ({groupInfo.title}). Share a quick reflection from the perspective of{' '}
              <strong>{persona.fullLabel}</strong> to finish the study.
            </>
          )}
        </p>
      </div>

      {/* 10-Item SUS Matrix (G2A / G2B only) */}
      {usesMindmap && (
        <section className="bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Part A — System Usability Scale (1 = Strongly Disagree, 5 = Strongly Agree)
              </h3>
              <p className="text-[11px] text-slate-500">
                Select one rating for each of the 10 statements.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              {answeredCount} / 10 rated
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {SUS_ITEMS.map((item, idx) => (
              <div
                key={item.number}
                className="py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
              >
                <p className="text-xs text-slate-800 font-medium leading-relaxed md:max-w-[58%]">
                  <span className="font-bold text-slate-500 mr-1.5">{item.number}.</span>
                  {item.text}
                </p>

                <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
                  <span className="text-[10px] text-slate-400 mr-1 hidden sm:inline">
                    Disagree
                  </span>
                  {[1, 2, 3, 4, 5].map((rating) => {
                    const checked = susValues[idx] === rating;
                    return (
                      <label
                        key={rating}
                        className={`w-9 h-9 flex items-center justify-center border text-xs font-bold cursor-pointer transition-colors ${
                          checked
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`sus-${item.number}`}
                          value={rating}
                          checked={checked}
                          onChange={() =>
                            setSusValues((prev) => {
                              const next = [...prev];
                              next[idx] = rating;
                              return next;
                            })
                          }
                          className="sr-only"
                        />
                        {rating}
                      </label>
                    );
                  })}
                  <span className="text-[10px] text-slate-400 ml-1 hidden sm:inline">
                    Agree
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Persona / Study Reflection */}
      <section className="bg-white border border-slate-200 p-5 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Sparkles className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-bold text-slate-900">
            {usesMindmap
              ? `Part B — Persona-Fit Reflection (${persona.shortName})`
              : `Study Reflection (${persona.shortName})`}
          </h3>
        </div>

        {/* Reflection 1: 1-5 rating */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-800">
            {usesMindmap
              ? '1. How effectively did the Mind-Map scaffolding (Progressive Disclosure, Focus Mode, 1-Click Simplify, Micro-Quiz, TTS) support your study under this persona?'
              : '1. How manageable was studying both Social Studies and Physics using static PDF notes under this persona?'}
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              { val: 1, label: '1 — Not at all' },
              { val: 2, label: '2 — Slightly' },
              { val: 3, label: '3 — Moderately' },
              { val: 4, label: '4 — Very well' },
              { val: 5, label: '5 — Extremely well' },
            ].map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => setPersonaFitRating(opt.val)}
                className={`px-3 py-2 border text-xs font-semibold cursor-pointer ${
                  personaFitRating === opt.val
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Reflection 2: Preferred modality (G2A / G2B only) */}
        {usesMindmap && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-800">
              2. Overall, which study modality would your persona prefer for O-Level exam revision?
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { val: 'mindmap' as const, label: 'Interactive Mind Map (PDF-to-Mindmap)' },
                { val: 'pdf' as const, label: 'Static PDF Handout' },
                { val: 'no_preference' as const, label: 'No Strong Preference' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setModalityPreference(opt.val)}
                  className={`px-3 py-2 border text-xs font-semibold cursor-pointer ${
                    modalityPreference === opt.val
                      ? 'bg-slate-800 border-slate-800 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="persona-open-feedback"
            className="text-xs font-semibold text-slate-700 block"
          >
            Optional Qualitative Note (which feature helped or hindered your persona most?)
          </label>
          <textarea
            id="persona-open-feedback"
            rows={3}
            value={openFeedback}
            onChange={(e) => setOpenFeedback(e.target.value)}
            placeholder="Optional comments..."
            className="w-full text-xs bg-slate-50 border border-slate-200 p-3 text-slate-800 focus:outline-none focus:border-blue-500"
          />
        </div>
      </section>

      {validationError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {validationError}
        </div>
      )}

      <div className="flex items-center justify-end">
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          {isSubmitting ? 'Submitting Study...' : 'Submit Final Survey & Complete Study'}
        </button>
      </div>
    </form>
  );
}
