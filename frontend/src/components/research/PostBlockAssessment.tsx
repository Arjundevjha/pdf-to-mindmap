import { useState } from 'react';
import { ArrowRight, CheckCircle2, SlidersHorizontal, ClipboardCheck } from 'lucide-react';
import type { Modality, ResearchPersonaProfile, ResearchTopic } from '../../data/researchTopics';
import type { MicroTlxRatings, PostTestAnswersPayload } from '../../research/researchTypes';
import { gradeMcqSet } from '../../research/researchUtils';

interface PostBlockAssessmentProps {
  blockNumber: 1 | 2 | 3 | 4;
  topic: ResearchTopic;
  modality: Modality;
  persona: ResearchPersonaProfile;
  isSubmitting: boolean;
  onSubmit: (payload: {
    micro_tlx: MicroTlxRatings;
    post_test_answers: PostTestAnswersPayload;
    post_recall_score: number;
    post_application_score: null;
  }) => void;
}

const TLX_DIMENSIONS: Array<{
  key: keyof MicroTlxRatings;
  title: string;
  description: string;
  lowLabel: string;
  highLabel: string;
}> = [
  {
    key: 'mental',
    title: 'Mental Demand',
    description: 'How mentally demanding was it to read, organize, and understand the material in your persona?',
    lowLabel: '0 — Very Low',
    highLabel: '100 — Very High',
  },
  {
    key: 'temporal',
    title: 'Temporal Demand',
    description: 'How hurried or rushed did the study pace feel within the recommended window?',
    lowLabel: '0 — Very Low',
    highLabel: '100 — Very High',
  },
  {
    key: 'frustration',
    title: 'Frustration',
    description: 'How overwhelmed, irritated, discouraged, or stressed did your persona feel while studying?',
    lowLabel: '0 — Very Low',
    highLabel: '100 — Very High',
  },
];

export function PostBlockAssessment({
  blockNumber,
  topic,
  modality,
  persona,
  isSubmitting,
  onSubmit,
}: PostBlockAssessmentProps) {
  const [tlx, setTlx] = useState<MicroTlxRatings>({
    mental: 50,
    temporal: 50,
    frustration: 50,
  });
  const [recallAnswers, setRecallAnswers] = useState<Record<string, number>>({});
  const [applicationAnswers, setApplicationAnswers] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState('');

  const { recallMcqs, applicationQuestions } = topic.postTestQuestions;
  const answeredMcqCount = recallMcqs.filter((q) => recallAnswers[q.id] !== undefined).length;
  const answeredAppCount = applicationQuestions.filter(
    (q) => (applicationAnswers[q.id] || '').trim().length >= 10
  ).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');

    if (answeredMcqCount < recallMcqs.length) {
      setValidationError(
        `Please answer all ${recallMcqs.length} factual recall multiple-choice questions before continuing.`
      );
      return;
    }

    if (answeredAppCount < applicationQuestions.length) {
      setValidationError(
        'Please write a brief explanation (at least 10 characters) for both structural application questions.'
      );
      return;
    }

    const graded = gradeMcqSet(recallMcqs, recallAnswers);
    onSubmit({
      micro_tlx: tlx,
      post_test_answers: {
        recallMcqs: { ...recallAnswers },
        applicationResponses: { ...applicationAnswers },
      },
      post_recall_score: graded.pct,
      post_application_score: null,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-4xl mx-auto px-4 py-6 space-y-6"
    >
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 p-5">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-white">
            Block {blockNumber} Post-Assessment
          </span>
          <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
            {topic.subjectLabel} • {modality === 'mindmap' ? 'Mind Map' : 'Static PDF'}
          </span>
        </div>
        <h2 className="text-base font-bold text-slate-900">
          Cognitive Load Rating &amp; Knowledge Check
        </h2>
        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
          The study material is now hidden. First rate your workload from the perspective of{' '}
          <strong className="text-slate-800">{persona.fullLabel}</strong>, then answer the 5 topic questions from memory.
        </p>
      </div>

      {/* Part A: Micro NASA-TLX */}
      <section className="bg-white border border-slate-200 p-5 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <SlidersHorizontal className="w-4 h-4 text-blue-600" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Part A — Micro NASA-TLX Workload Rating (0–100)
            </h3>
            <p className="text-[11px] text-slate-500">
              Drag each slider to reflect your persona’s experience during Block {blockNumber}.
            </p>
          </div>
        </div>

        <div className="space-y-5">
          {TLX_DIMENSIONS.map((dim) => (
            <div key={dim.key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`tlx-${dim.key}`}
                  className="text-xs font-bold text-slate-800"
                >
                  {dim.title}
                </label>
                <span className="px-2 py-0.5 text-xs font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                  {tlx[dim.key]} / 100
                </span>
              </div>
              <p className="text-[11px] text-slate-500">{dim.description}</p>
              <input
                id={`tlx-${dim.key}`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={tlx[dim.key]}
                onChange={(e) =>
                  setTlx((prev) => ({ ...prev, [dim.key]: Number(e.target.value) }))
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-medium">
                <span>{dim.lowLabel}</span>
                <span>50 — Moderate</span>
                <span>{dim.highLabel}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Part B: Topic Post-Test */}
      <section className="bg-white border border-slate-200 p-5 space-y-6">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Part B — Topic Post-Test ({topic.title})
              </h3>
              <p className="text-[11px] text-slate-500">
                3 Factual Recall MCQs (auto-graded) + 2 Structural Application questions (rubric-scored).
              </p>
            </div>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            {answeredMcqCount + answeredAppCount} / {recallMcqs.length + applicationQuestions.length} completed
          </span>
        </div>

        {/* 3 Factual Recall MCQs */}
        <div className="space-y-4">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Section 1 — Factual Recall (Multiple Choice)
          </h4>
          {recallMcqs.map((q, idx) => (
            <div key={q.id} className="p-4 bg-slate-50/70 border border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-slate-900 leading-relaxed">
                {idx + 1}. {q.prompt}
              </p>
              <div className="grid grid-cols-1 gap-2">
                {q.options.map((opt, optIdx) => {
                  const selected = recallAnswers[q.id] === optIdx;
                  return (
                    <label
                      key={optIdx}
                      className={`flex items-start gap-2.5 p-2.5 border text-xs cursor-pointer transition-colors ${
                        selected
                          ? 'bg-blue-50 border-blue-500 text-slate-900 font-semibold'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={selected}
                        onChange={() =>
                          setRecallAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        className="mt-0.5 accent-blue-600"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* 2 Structural Application Short-Answer Questions */}
        <div className="space-y-4 pt-2 border-t border-slate-100">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Section 2 — Structural Application (Short Answer)
          </h4>
          {applicationQuestions.map((q, idx) => (
            <div key={q.id} className="p-4 bg-slate-50/70 border border-slate-200 space-y-2.5">
              <label
                htmlFor={q.id}
                className="text-xs font-semibold text-slate-900 leading-relaxed block"
              >
                {recallMcqs.length + idx + 1}. {q.prompt}
              </label>
              <textarea
                id={q.id}
                rows={4}
                value={applicationAnswers[q.id] || ''}
                onChange={(e) =>
                  setApplicationAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                }
                placeholder="Write your concise explanation here..."
                className="w-full text-xs bg-white border border-slate-200 p-3 text-slate-800 focus:outline-none focus:border-blue-500 leading-relaxed"
              />
            </div>
          ))}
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
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {isSubmitting
              ? 'Saving Responses...'
              : blockNumber < 4
                ? `Submit & Continue to Block ${blockNumber + 1}`
                : 'Submit & Continue to Final SUS Survey'}
          </span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </form>
  );
}
