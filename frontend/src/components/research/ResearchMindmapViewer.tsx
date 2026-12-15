import { useState, useEffect, useCallback } from 'react';
import {
  Maximize2,
  Minimize2,
  UnfoldVertical,
  FoldVertical,
  Wand2,
  Volume2,
  VolumeX,
  BookOpen,
  HelpCircle,
  X,
} from 'lucide-react';
import { MindmapCanvas, type MindmapNode } from '../MindmapCanvas';
import { MathRenderer } from '../MathRenderer';
import { FunctionPlot } from '../FunctionPlot';
import { NodeQuizTab } from '../NodeQuizTab';
import type { ResearchMindmapNode, ResearchTopic } from '../../data/researchTopics';
import { simplifyTextDeterministically } from '../../research/researchUtils';

interface ResearchMindmapViewerProps {
  topic: ResearchTopic;
  isFocusMode: boolean;
  onToggleFocusMode: () => void;
  onFirstAction: (source: string) => void;
  onLogEvent: (
    eventType:
      | 'node_select'
      | 'node_expand'
      | 'focus_mode_toggle'
      | 'simplify_click'
      | 'micro_quiz_answer'
      | 'tts_play',
    metadata?: Record<string, unknown>
  ) => void;
}

function collectAllNodeIds(node: ResearchMindmapNode): string[] {
  const ids = [node.id];
  for (const child of node.children || []) {
    ids.push(...collectAllNodeIds(child));
  }
  return ids;
}

function findResearchNodeById(
  root: ResearchMindmapNode,
  id: string
): ResearchMindmapNode | null {
  if (root.id === id) return root;
  for (const child of root.children || []) {
    const found = findResearchNodeById(child, id);
    if (found) return found;
  }
  return null;
}

export function ResearchMindmapViewer({
  topic,
  isFocusMode,
  onToggleFocusMode,
  onFirstAction,
  onLogEvent,
}: ResearchMindmapViewerProps) {
  // Progressive Disclosure: start with only root expanded so branches are revealed on demand
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set(['root']));
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeNodeTab, setActiveNodeTab] = useState<'content' | 'questions'>('content');
  const [simplifiedNodeIds, setSimplifiedNodeIds] = useState<Set<string>>(() => new Set());
  const [quizAnswersByNode, setQuizAnswersByNode] = useState<
    Record<string, Record<string, number>>
  >({});
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Cancel speech on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const selectedNode: ResearchMindmapNode | null = selectedNodeId
    ? findResearchNodeById(topic.mindMapGraph, selectedNodeId)
    : null;

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const handleCloseModal = useCallback(() => {
    stopSpeech();
    setSelectedNodeId(null);
  }, [stopSpeech]);

  useEffect(() => {
    if (!selectedNodeId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNodeId, handleCloseModal]);

  const handleToggleExpand = useCallback(
    (nodeId: string) => {
      onFirstAction('node_expand');
      const willExpand = !expandedIds.has(nodeId);
      setExpandedIds((prev) => {
        const next = new Set(prev);
        if (willExpand) next.add(nodeId);
        else next.delete(nodeId);
        return next;
      });
      onLogEvent('node_expand', { nodeId, expanded: willExpand });
    },
    [expandedIds, onFirstAction, onLogEvent]
  );

  const handleSelectNode = useCallback(
    (node: MindmapNode | null) => {
      if (!node) {
        handleCloseModal();
        return;
      }
      onFirstAction('node_select');
      stopSpeech();
      setSelectedNodeId(node.id);
      setActiveNodeTab('content');
      onLogEvent('node_select', { nodeId: node.id, label: node.label });
    },
    [onFirstAction, onLogEvent, handleCloseModal, stopSpeech]
  );

  const handleExpandAll = () => {
    onFirstAction('node_expand');
    const allIds = collectAllNodeIds(topic.mindMapGraph);
    setExpandedIds(new Set(allIds));
    onLogEvent('node_expand', { action: 'expand_all', count: allIds.length });
  };

  const handleCollapseAll = () => {
    onFirstAction('node_expand');
    setExpandedIds(new Set());
    onLogEvent('node_expand', { action: 'collapse_all' });
  };

  const handleToggleSimplify = (nodeId: string) => {
    onFirstAction('simplify_click');
    const simplified = !simplifiedNodeIds.has(nodeId);
    setSimplifiedNodeIds((prev) => {
      const next = new Set(prev);
      if (simplified) next.add(nodeId);
      else next.delete(nodeId);
      return next;
    });
    onLogEvent('simplify_click', { nodeId, simplified });
  };

  const handleToggleTts = (node: ResearchMindmapNode) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    if (isSpeaking) {
      stopSpeech();
      return;
    }

    onFirstAction('tts_play');
    const isSimplified = simplifiedNodeIds.has(node.id);
    const rawText = isSimplified
      ? node.simplifiedSummary || simplifyTextDeterministically(node.summary)
      : node.summary;

    // Strip markdown/LaTeX symbols for smoother spoken output
    const speakable = `${node.label}. ${rawText
      .replace(/\$\$?[^$]+\$\$?/g, ' formula ')
      .replace(/[*#_`>-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()}`;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(speakable);
    utterance.rate = 0.98;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
    onLogEvent('tts_play', { nodeId: node.id, simplified: isSimplified });
  };

  const handleFocusClick = () => {
    onFirstAction('focus_mode_toggle');
    onToggleFocusMode();
    onLogEvent('focus_mode_toggle', { enabled: !isFocusMode });
  };

  const isSelectedSimplified = selectedNode ? simplifiedNodeIds.has(selectedNode.id) : false;
  const displayedSummary = selectedNode
    ? isSelectedSimplified
      ? selectedNode.simplifiedSummary || simplifyTextDeterministically(selectedNode.summary)
      : selectedNode.summary
    : '';

  return (
    <div className="w-full h-full flex flex-col bg-slate-50 border border-slate-200 overflow-hidden relative">
      {/* ADHD Scaffolding Toolbar */}
      <div className="h-11 bg-white border-b border-slate-200 px-3 flex items-center justify-between gap-2 shrink-0 select-none overflow-x-auto">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleFocusClick}
            className={`px-2.5 py-1.5 border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              isFocusMode
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {isFocusMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit Focus</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Focus Mode</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExpandAll}
            className="px-2.5 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <UnfoldVertical className="w-3.5 h-3.5" />
            <span>Expand All</span>
          </button>

          <button
            type="button"
            onClick={handleCollapseAll}
            className="px-2.5 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <FoldVertical className="w-3.5 h-3.5" />
            <span>Collapse All</span>
          </button>
        </div>

        <span className="text-[11px] text-slate-500 hidden sm:inline shrink-0">
          Click any node for <strong>1-Click Simplify</strong>, <strong>Micro-Quiz</strong> &amp; <strong>TTS</strong>
        </span>
      </div>

      {/* Interactive React Flow Mind-Map Canvas */}
      <div className="flex-1 relative overflow-hidden">
        <MindmapCanvas
          mindmap={topic.mindMapGraph}
          expandedIds={expandedIds}
          selectedNodeId={selectedNodeId}
          onToggleNodeExpand={handleToggleExpand}
          onSelectNode={handleSelectNode}
        />
      </div>

      {/* Node Detail Modal with 1-Click Simplify, Micro-Quiz & TTS */}
      {selectedNode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedNode.label}
          onClick={handleCloseModal}
          className="fixed inset-0 z-[1000] flex items-center justify-center p-4 sm:p-6 bg-slate-900/35 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl max-h-[86vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50 select-none">
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/75 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveNodeTab('content')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    activeNodeTab === 'content'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                  Content
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNodeTab('questions')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    activeNodeTab === 'questions'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
                  Micro-Quiz
                  {selectedNode.questions && selectedNode.questions.length > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">
                      {selectedNode.questions.length}
                    </span>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2">
                {/* 1-Click Simplify */}
                <button
                  type="button"
                  onClick={() => handleToggleSimplify(selectedNode.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                    isSelectedSimplified
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  {isSelectedSimplified ? 'Show Full Text' : '1-Click Simplify'}
                </button>

                {/* Text-to-Speech (TTS) */}
                <button
                  type="button"
                  onClick={() => handleToggleTts(selectedNode)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                    isSpeaking
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {isSpeaking ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5" />
                      Stop TTS
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      Read Aloud
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCloseModal}
                  aria-label="Close node modal"
                  className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-200/60 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-6 space-y-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {isSelectedSimplified && (
                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 rounded">
                      Simplified Mode
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-slate-900 leading-snug mb-2">
                  <MathRenderer content={selectedNode.label} inline className="text-lg font-bold text-slate-900" />
                </h2>
                <div className="h-[2px] bg-blue-500/80 w-12 rounded-full" />
              </div>

              {activeNodeTab === 'content' ? (
                <>
                  {selectedNode.graphData && (
                    <div className="w-full flex justify-center">
                      <FunctionPlot
                        data={selectedNode.graphData}
                        width={540}
                        height={250}
                        interactive
                      />
                    </div>
                  )}

                  <div className="space-y-2.5 pt-1">
                    <MathRenderer content={displayedSummary} />
                  </div>

                  {selectedNode.questions && selectedNode.questions.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-xl">
                      <div>
                        <span className="text-xs font-bold text-slate-800 block">
                          Check your understanding with a quick Micro-Quiz
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Instant feedback with explanations tailored to this concept.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveNodeTab('questions')}
                        className="px-3.5 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shrink-0 cursor-pointer"
                      >
                        Open Micro-Quiz ({selectedNode.questions.length})
                      </button>
                    </div>
                  )}
                </>
              ) : selectedNode.questions && selectedNode.questions.length > 0 ? (
                <NodeQuizTab
                  nodeId={selectedNode.id}
                  nodeLabel={selectedNode.label}
                  questions={selectedNode.questions}
                  selectedAnswers={quizAnswersByNode[selectedNode.id] || {}}
                  isGenerating={false}
                  onSelectAnswer={(questionId, optIdx) => {
                    const q = selectedNode.questions?.find((item) => item.id === questionId);
                    setQuizAnswersByNode((prev) => ({
                      ...prev,
                      [selectedNode.id]: {
                        ...(prev[selectedNode.id] || {}),
                        [questionId]: optIdx,
                      },
                    }));
                    onLogEvent('micro_quiz_answer', {
                      nodeId: selectedNode.id,
                      questionId,
                      optionIndex: optIdx,
                      isCorrect: q ? q.correctIndex === optIdx : null,
                    });
                  }}
                  onResetAnswers={() => {
                    setQuizAnswersByNode((prev) => {
                      const next = { ...prev };
                      delete next[selectedNode.id];
                      return next;
                    });
                  }}
                  onGenerateQuestions={() => {}}
                  allowRegenerate={false}
                />
              ) : (
                <div className="p-6 text-center bg-slate-50 rounded-xl border border-slate-200">
                  <p className="text-xs font-semibold text-slate-700">
                    No Micro-Quiz attached to this node.
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Explore sibling branches or the root node for interactive checkpoints.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
