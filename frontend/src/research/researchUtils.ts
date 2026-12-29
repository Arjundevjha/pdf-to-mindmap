import {
  COUNTERBALANCE_MATRIX,
  type CounterbalanceGroup,
  type PersonaId,
  type ResearchMcqQuestion,
  type TopicId,
} from '../data/researchTopics.ts';
import type {
  BlockResultRecord,
  MicroTlxRatings,
  PreTestAnswersPayload,
  ResearchSessionRecord,
} from './researchTypes.ts';

export const TOTAL_RESEARCH_STEPS = 7;

export interface StepMetadata {
  step: number;
  phase: 'login' | 'briefing' | 'pretest' | 'study' | 'postblock' | 'sus';
  label: string;
  blockNumber?: 1 | 2;
}

export function groupUsesMindmap(group: CounterbalanceGroup): boolean {
  return COUNTERBALANCE_MATRIX[group].some((item) => item.modality === 'mindmap');
}

const BALANCED_CELLS: Array<{
  counterbalance_group: CounterbalanceGroup;
  assigned_persona: PersonaId;
  weight: number;
}> = [
  { counterbalance_group: 'G1', assigned_persona: 'CONTROL', weight: 2 },
  { counterbalance_group: 'G2A', assigned_persona: 'ADHD', weight: 1 },
  { counterbalance_group: 'G1', assigned_persona: 'ADHD', weight: 2 },
  { counterbalance_group: 'G2B', assigned_persona: 'CONTROL', weight: 1 },
  { counterbalance_group: 'G2A', assigned_persona: 'CONTROL', weight: 1 },
  { counterbalance_group: 'G2B', assigned_persona: 'ADHD', weight: 1 },
];

export function pickBalancedAssignment(
  existing: Array<{
    counterbalance_group: CounterbalanceGroup;
    assigned_persona: PersonaId;
  }>
): { counterbalance_group: CounterbalanceGroup; assigned_persona: PersonaId } {
  const counts = new Map<string, number>();
  for (const row of existing) {
    const key = `${row.counterbalance_group}:${row.assigned_persona}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  let best = BALANCED_CELLS[0];
  let bestScore = Infinity;
  for (const cell of BALANCED_CELLS) {
    const key = `${cell.counterbalance_group}:${cell.assigned_persona}`;
    const score = (counts.get(key) ?? 0) / cell.weight;
    if (score < bestScore) {
      bestScore = score;
      best = cell;
    }
  }

  return {
    counterbalance_group: best.counterbalance_group,
    assigned_persona: best.assigned_persona,
  };
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateCredentials(username: string, password: string): string | null {
  const normalized = normalizeUsername(username);
  if (!/^[a-z0-9_.-]{3,32}$/.test(normalized)) {
    return 'Username must be 3–32 characters using letters, numbers, underscores, dots, or hyphens.';
  }
  const byteLength = new TextEncoder().encode(password).length;
  if (password.length < 4 || byteLength > 72) {
    return 'Password must be between 4 and 72 characters.';
  }
  return null;
}

export function getStepMetadata(
  step: number,
  group?: CounterbalanceGroup
): StepMetadata {
  const clamped = Math.max(0, Math.min(TOTAL_RESEARCH_STEPS, Math.floor(step)));

  if (clamped === 0) return { step: 0, phase: 'login', label: 'Participant Sign In' };
  if (clamped === 1) return { step: 1, phase: 'briefing', label: 'Assigned Group & Instructions' };
  if (clamped === 2) return { step: 2, phase: 'pretest', label: 'Baseline Pre-Test' };
  if (clamped === TOTAL_RESEARCH_STEPS) {
    const label = group && !groupUsesMindmap(group)
      ? 'Final Reflection & Completion'
      : 'Final SUS & Completion';
    return { step: TOTAL_RESEARCH_STEPS, phase: 'sus', label };
  }

  // Steps 3..6 map to Blocks 1..2 (odd = study, even = post-block survey/test)
  const blockNumber = (Math.floor((clamped - 3) / 2) + 1) as 1 | 2;
  const isStudy = clamped % 2 === 1;
  const schedule = group ? COUNTERBALANCE_MATRIX[group]?.[blockNumber - 1] : undefined;
  const modalityTag = schedule
    ? schedule.modality === 'mindmap'
      ? 'Mind Map'
      : 'Static PDF'
    : '';

  if (isStudy) {
    return {
      step: clamped,
      phase: 'study',
      blockNumber,
      label: modalityTag
        ? `Block ${blockNumber} Study (${modalityTag})`
        : `Block ${blockNumber} Study`,
    };
  }

  return {
    step: clamped,
    phase: 'postblock',
    blockNumber,
    label: `Block ${blockNumber} Survey & Test`,
  };
}

/**
 * Standard System Usability Scale (Brooke, 1996):
 * 2.5 * (sum_odd(q - 1) + sum_even(5 - q))
 * Input: 10 integers each in [1..5].
 */
export function computeSusScore(responses: number[]): number | null {
  if (!Array.isArray(responses) || responses.length !== 10) return null;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const q = responses[i];
    if (!Number.isInteger(q) || q < 1 || q > 5) return null;
    if (i % 2 === 0) {
      // Odd-numbered item (1, 3, 5, 7, 9 -> 0-based even index)
      sum += q - 1;
    } else {
      // Even-numbered item (2, 4, 6, 8, 10 -> 0-based odd index)
      sum += 5 - q;
    }
  }
  return Math.round(sum * 2.5 * 100) / 100;
}

export function computeMicroTlxMean(tlx?: MicroTlxRatings | null): number | null {
  if (!tlx) return null;
  if (
    typeof tlx.mental !== 'number' ||
    typeof tlx.temporal !== 'number' ||
    typeof tlx.frustration !== 'number'
  ) {
    return null;
  }
  return Math.round(((tlx.mental + tlx.temporal + tlx.frustration) / 3) * 100) / 100;
}

/**
 * Hake's Normalized Learning Gain: g = (post_pct - pre_pct) / (100 - pre_pct)
 * Returns null if pre_pct >= 100 (ceiling) or inputs invalid.
 */
export function computeHakeGain(
  prePct: number | null | undefined,
  postPct: number | null | undefined
): number | null {
  if (
    typeof prePct !== 'number' ||
    typeof postPct !== 'number' ||
    Number.isNaN(prePct) ||
    Number.isNaN(postPct) ||
    prePct >= 100
  ) {
    return null;
  }
  return Math.round(((postPct - prePct) / (100 - prePct)) * 10000) / 10000;
}

export function gradeMcqSet(
  questions: ResearchMcqQuestion[],
  answers: Record<string, number>
): { correct: number; total: number; pct: number } {
  const total = questions.length;
  if (total === 0) return { correct: 0, total: 0, pct: 0 };
  let correct = 0;
  for (const q of questions) {
    if (answers[q.id] === q.correctIndex) {
      correct += 1;
    }
  }
  const pct = Math.round((correct / total) * 10000) / 100;
  return { correct, total, pct };
}

export function buildPreTestPayload(
  allQuestions: ResearchMcqQuestion[],
  answers: Record<string, number>
): PreTestAnswersPayload {
  const topics: TopicId[] = ['S1', 'H2'];
  const topic_scores = {} as Record<TopicId, number>;

  for (const topicId of topics) {
    const subset = allQuestions.filter((q) => q.topicId === topicId);
    topic_scores[topicId] = gradeMcqSet(subset, answers).pct;
  }

  const overall = gradeMcqSet(allQuestions, answers);
  return {
    answers: { ...answers },
    topic_scores,
    total_correct: overall.correct,
    total_questions: overall.total,
    total_pct: overall.pct,
    submitted_at: new Date().toISOString(),
  };
}

export function normalizeParticipantId(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function formatDurationMmSs(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function simplifyTextDeterministically(markdown: string): string {
  const cleaned = markdown
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const bullets: string[] = [];
  for (const line of cleaned) {
    if (line.startsWith('- ') || line.startsWith('* ') || /^\d+\.\s/.test(line)) {
      bullets.push(line);
      continue;
    }
    const sentences = line.split(/(?<=[.!?])\s+/).filter(Boolean);
    for (const sentence of sentences) {
      bullets.push(`- ${sentence}`);
    }
  }
  return bullets.slice(0, 4).join('\n');
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function avg(nums: Array<number | null | undefined>, decimals = 2): number | null {
  const valid = nums.filter((n): n is number => typeof n === 'number' && !Number.isNaN(n));
  if (valid.length === 0) return null;
  const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
  const factor = Math.pow(10, decimals);
  return Math.round(mean * factor) / factor;
}

export function buildExportSummaryRowsFromSessions(
  sessions: ResearchSessionRecord[]
): Array<Record<string, unknown>> {
  return sessions.map((s) => {
    const blocks: Array<{ key: string; data?: BlockResultRecord }> = [
      { key: 'block_1', data: s.block_results?.block_1 },
      { key: 'block_2', data: s.block_results?.block_2 },
    ];

    const enriched = blocks.map(({ key, data }) => {
      if (!data) {
        return { key, data: null, prePct: null, postPct: null, hake: null, rtlx: null };
      }
      const prePct = s.pre_test_answers?.topic_scores?.[data.topic_id] ?? null;
      const postPct = data.post_recall_score ?? null;
      const hake = computeHakeGain(prePct, postPct);
      const rtlx = computeMicroTlxMean(data.micro_tlx);
      return { key, data, prePct, postPct, hake, rtlx };
    });

    const pdfBlocks = enriched.filter((b) => b.data?.modality === 'pdf');
    const mmBlocks = enriched.filter((b) => b.data?.modality === 'mindmap');

    const row: Record<string, unknown> = {
      participant_id: s.participant_id,
      counterbalance_group: s.counterbalance_group,
      assigned_persona: s.assigned_persona,
      current_step: s.current_step,
      pre_test_total_pct: s.pre_test_answers?.total_pct ?? null,
      overall_mean_hake_gain: avg(enriched.map((b) => b.hake), 4),
      overall_mean_rtlx: avg(enriched.map((b) => b.rtlx), 2),
      pdf_mean_pre_pct: avg(pdfBlocks.map((b) => b.prePct), 2),
      pdf_mean_post_recall_pct: avg(pdfBlocks.map((b) => b.postPct), 2),
      pdf_mean_post_application_pct: avg(pdfBlocks.map((b) => b.data?.post_application_score), 2),
      pdf_mean_hake_gain: avg(pdfBlocks.map((b) => b.hake), 4),
      pdf_mean_rtlx: avg(pdfBlocks.map((b) => b.rtlx), 2),
      pdf_mean_ttfa_ms: avg(pdfBlocks.map((b) => b.data?.ttfa_ms), 0),
      pdf_mean_active_study_ms: avg(pdfBlocks.map((b) => b.data?.active_study_ms), 0),
      mindmap_mean_pre_pct: avg(mmBlocks.map((b) => b.prePct), 2),
      mindmap_mean_post_recall_pct: avg(mmBlocks.map((b) => b.postPct), 2),
      mindmap_mean_post_application_pct: avg(mmBlocks.map((b) => b.data?.post_application_score), 2),
      mindmap_mean_hake_gain: avg(mmBlocks.map((b) => b.hake), 4),
      mindmap_mean_rtlx: avg(mmBlocks.map((b) => b.rtlx), 2),
      mindmap_mean_ttfa_ms: avg(mmBlocks.map((b) => b.data?.ttfa_ms), 0),
      mindmap_mean_active_study_ms: avg(mmBlocks.map((b) => b.data?.active_study_ms), 0),
      sus_total_score: s.sus_total_score ?? (s.sus_responses ? computeSusScore(s.sus_responses) : null),
      persona_fit_rating: s.persona_reflection?.persona_fit_rating ?? null,
      modality_preference: s.persona_reflection?.modality_preference ?? null,
      open_feedback: s.persona_reflection?.open_feedback ?? null,
    };

    for (const b of enriched) {
      row[`${b.key}_topic`] = b.data?.topic_id ?? null;
      row[`${b.key}_modality`] = b.data?.modality ?? null;
      row[`${b.key}_post_recall_pct`] = b.postPct;
      row[`${b.key}_hake_gain`] = b.hake;
      row[`${b.key}_rtlx`] = b.rtlx;
    }

    row.completed_at = s.completed_at ?? null;
    row.created_at = s.created_at ?? null;
    row.updated_at = s.updated_at ?? null;
    return row;
  });
}

export function rowsToCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvCell(row[h])).join(','));
  }
  return lines.join('\r\n');
}
