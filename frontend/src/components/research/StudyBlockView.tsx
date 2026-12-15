import { useState, useEffect, useRef, useCallback } from 'react';
import { Clock, ArrowRight, EyeOff } from 'lucide-react';
import type { Modality, ResearchTopic } from '../../data/researchTopics';
import type { BlockResultRecord, ResearchEventType } from '../../research/researchTypes';
import { logResearchEvent } from '../../research/researchApi';
import { formatDurationMmSs } from '../../research/researchUtils';
import { StaticPdfViewer } from './StaticPdfViewer';
import { ResearchMindmapViewer } from './ResearchMindmapViewer';

const MIN_STUDY_MS = 60_000; // 60 seconds before Finish button unlocks
const RECOMMENDED_STUDY_MS = 5 * 60_000; // 5 minutes recommended window

interface StudyBlockViewProps {
  participantId: string;
  blockNumber: 1 | 2 | 3 | 4;
  topic: ResearchTopic;
  modality: Modality;
  isSubmitting: boolean;
  onFinishStudy: (blockTiming: BlockResultRecord) => void;
}

export function StudyBlockView({
  participantId,
  blockNumber,
  topic,
  modality,
  isSubmitting,
  onFinishStudy,
}: StudyBlockViewProps) {
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [activeStudyMs, setActiveStudyMs] = useState(0);
  const [wasTabHidden, setWasTabHidden] = useState(false);

  const loadedAtMsRef = useRef<number>(0);
  const loadedAtIsoRef = useRef<string>('');
  const firstActionAtIsoRef = useRef<string | null>(null);
  const ttfaMsRef = useRef<number | null>(null);
  const hasLoggedStartRef = useRef<boolean>(false);

  // Foreground active time accumulator (pauses while document.hidden is true)
  const accumulatedActiveMsRef = useRef<number>(0);
  const visibleSegmentStartRef = useRef<number | null>(null);

  const emitEvent = useCallback(
    (eventType: ResearchEventType, metadata?: Record<string, unknown>) => {
      void logResearchEvent({
        participant_id: participantId,
        block_number: blockNumber,
        topic_id: topic.id,
        modality,
        event_type: eventType,
        metadata,
      });
    },
    [participantId, blockNumber, topic.id, modality]
  );

  // Initialize timing refs & emit block_start once per mount (StrictMode-safe)
  useEffect(() => {
    const now = Date.now();
    if (!hasLoggedStartRef.current) {
      hasLoggedStartRef.current = true;
      loadedAtMsRef.current = now;
      loadedAtIsoRef.current = new Date(now).toISOString();
      firstActionAtIsoRef.current = null;
      ttfaMsRef.current = null;
      accumulatedActiveMsRef.current = 0;
      emitEvent('block_start', { loaded_at: loadedAtIsoRef.current });
    }
    visibleSegmentStartRef.current = document.hidden ? null : now;
  }, [emitEvent]);

  // 250ms display tick + document.visibilitychange listener
  useEffect(() => {
    const computeCurrentActiveMs = () => {
      const running =
        visibleSegmentStartRef.current !== null
          ? Date.now() - visibleSegmentStartRef.current
          : 0;
      return accumulatedActiveMsRef.current + Math.max(0, running);
    };

    const intervalId = window.setInterval(() => {
      setActiveStudyMs(computeCurrentActiveMs());
    }, 250);

    const handleVisibilityChange = () => {
      const now = Date.now();
      if (document.hidden) {
        if (visibleSegmentStartRef.current !== null) {
          accumulatedActiveMsRef.current += Math.max(0, now - visibleSegmentStartRef.current);
          visibleSegmentStartRef.current = null;
        }
        setWasTabHidden(true);
        emitEvent('tab_hidden', { active_study_ms: accumulatedActiveMsRef.current });
      } else {
        visibleSegmentStartRef.current = now;
        emitEvent('tab_visible', { active_study_ms: accumulatedActiveMsRef.current });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [emitEvent]);

  const handleFirstAction = useCallback(
    (source: string) => {
      if (firstActionAtIsoRef.current !== null) return;
      const now = Date.now();
      const iso = new Date(now).toISOString();
      const ttfa = Math.max(0, now - loadedAtMsRef.current);
      firstActionAtIsoRef.current = iso;
      ttfaMsRef.current = ttfa;
      emitEvent('first_action', { source, ttfa_ms: ttfa, first_action_at: iso });
    },
    [emitEvent]
  );

  const handleFinishClick = () => {
    const now = Date.now();
    const finalActiveMs =
      accumulatedActiveMsRef.current +
      (visibleSegmentStartRef.current !== null
        ? Math.max(0, now - visibleSegmentStartRef.current)
        : 0);

    const record: BlockResultRecord = {
      topic_id: topic.id,
      modality,
      loaded_at: loadedAtIsoRef.current,
      first_action_at: firstActionAtIsoRef.current,
      ttfa_ms: ttfaMsRef.current,
      active_study_ms: finalActiveMs,
    };

    emitEvent('block_submit', {
      active_study_ms: finalActiveMs,
      ttfa_ms: ttfaMsRef.current,
    });
    onFinishStudy(record);
  };

  const canFinish = activeStudyMs >= MIN_STUDY_MS && !isSubmitting;
  const remainingUnlockSecs = Math.max(0, Math.ceil((MIN_STUDY_MS - activeStudyMs) / 1000));
  const recommendedRemainingMs = Math.max(0, RECOMMENDED_STUDY_MS - activeStudyMs);
  const isOverRecommended = activeStudyMs > RECOMMENDED_STUDY_MS;

  return (
    <div className={isFocusMode ? 'fixed inset-0 z-50 bg-slate-50 flex flex-col p-3' : 'w-full max-w-6xl mx-auto px-4 py-4 flex flex-col gap-3'}>
      {/* Study Block Meta Bar */}
      <div className="bg-white border border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-white shrink-0">
            Block {blockNumber} of 4
          </span>
          <span
            className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0 ${
              modality === 'mindmap'
                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                : 'bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            {modality === 'mindmap' ? 'Interactive Mind Map' : 'Static PDF Document'}
          </span>
          <div className="truncate">
            <span className="text-xs font-bold text-slate-800">{topic.subjectLabel}:</span>{' '}
            <span className="text-xs text-slate-600">{topic.title}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {wasTabHidden && (
            <span
              className="hidden md:inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5"
              title="Timer automatically paused while tab was inactive"
            >
              <EyeOff className="w-3 h-3" />
              Pause logged
            </span>
          )}

          {/* Active Study Timer */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 border text-xs font-mono font-semibold ${
              isOverRecommended
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
            title="Active foreground study time (pauses automatically if you switch tabs)"
          >
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span>{formatDurationMmSs(activeStudyMs)}</span>
            <span className="text-[10px] font-sans font-normal text-slate-400">
              / 05:00 ({isOverRecommended ? 'recommended reached' : `${formatDurationMmSs(recommendedRemainingMs)} left`})
            </span>
          </div>

          <button
            type="button"
            onClick={handleFinishClick}
            disabled={!canFinish}
            className={`px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              canFinish
                ? 'bg-slate-800 hover:bg-slate-900 text-white cursor-pointer'
                : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
            }`}
          >
            <span>
              {isSubmitting
                ? 'Saving...'
                : canFinish
                  ? 'Finish Studying & Start Survey'
                  : `Finish Studying (${remainingUnlockSecs}s)`}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Controlled Equal-Dimension Study Viewport Container */}
      <div
        className={
          isFocusMode
            ? 'flex-1 w-full min-h-0'
            : 'w-full h-[calc(100vh-190px)] min-h-[520px]'
        }
      >
        {modality === 'pdf' ? (
          <StaticPdfViewer
            topic={topic}
            onFirstAction={handleFirstAction}
            onPdfScroll={(scrollPct) => emitEvent('pdf_scroll', { scrollPct })}
          />
        ) : (
          <ResearchMindmapViewer
            topic={topic}
            isFocusMode={isFocusMode}
            onToggleFocusMode={() => setIsFocusMode((prev) => !prev)}
            onFirstAction={handleFirstAction}
            onLogEvent={(eventType, metadata) => emitEvent(eventType, metadata)}
          />
        )}
      </div>
    </div>
  );
}
