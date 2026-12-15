import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_PRETEST_QUESTIONS,
  COUNTERBALANCE_MATRIX,
  RESEARCH_PERSONAS,
  RESEARCH_TOPICS,
  SUS_ITEMS,
  type CounterbalanceGroup,
  type TopicId,
} from '../data/researchTopics.ts';
import {
  buildExportSummaryRowsFromSessions,
  buildPreTestPayload,
  computeHakeGain,
  computeMicroTlxMean,
  computeSusScore,
  formatDurationMmSs,
  getStepMetadata,
  gradeMcqSet,
  normalizeParticipantId,
  rowsToCsv,
  simplifyTextDeterministically,
} from './researchUtils.ts';
import type { ResearchSessionRecord } from './researchTypes.ts';

test('COUNTERBALANCE_MATRIX enforces exact 2x2 Latin-square sequences for G1-G4', () => {
  const expected: Record<CounterbalanceGroup, Array<[TopicId, 'pdf' | 'mindmap']>> = {
    G1: [
      ['S1', 'pdf'],
      ['H1', 'pdf'],
      ['S2', 'mindmap'],
      ['H2', 'mindmap'],
    ],
    G2: [
      ['S2', 'pdf'],
      ['H2', 'pdf'],
      ['S1', 'mindmap'],
      ['H1', 'mindmap'],
    ],
    G3: [
      ['S1', 'mindmap'],
      ['H1', 'mindmap'],
      ['S2', 'pdf'],
      ['H2', 'pdf'],
    ],
    G4: [
      ['S2', 'mindmap'],
      ['H2', 'mindmap'],
      ['S1', 'pdf'],
      ['H1', 'pdf'],
    ],
  };

  for (const group of ['G1', 'G2', 'G3', 'G4'] as CounterbalanceGroup[]) {
    const seq = COUNTERBALANCE_MATRIX[group];
    assert.equal(seq.length, 4);
    assert.deepEqual(
      seq.map((b) => [b.topicId, b.modality]),
      expected[group]
    );

    // Every group must have 1 STEM + 1 Humanities on pdf, and 1 STEM + 1 Humanities on mindmap
    for (const mod of ['pdf', 'mindmap'] as const) {
      const domains = seq
        .filter((b) => b.modality === mod)
        .map((b) => RESEARCH_TOPICS[b.topicId].domain)
        .sort();
      assert.deepEqual(domains, ['Humanities', 'STEM']);
    }
  }
});

test('RESEARCH_TOPICS, ALL_PRETEST_QUESTIONS, SUS_ITEMS, and RESEARCH_PERSONAS have complete valid schemas', () => {
  assert.equal(ALL_PRETEST_QUESTIONS.length, 8);
  assert.equal(SUS_ITEMS.length, 10);
  assert.deepEqual(Object.keys(RESEARCH_PERSONAS).sort(), ['P1', 'P2', 'P3']);

  for (const id of ['S1', 'S2', 'H1', 'H2'] as TopicId[]) {
    const topic = RESEARCH_TOPICS[id];
    assert.equal(topic.id, id);
    assert.equal(topic.preTestQuestions.length, 2);
    assert.equal(topic.postTestQuestions.recallMcqs.length, 3);
    assert.equal(topic.postTestQuestions.applicationQuestions.length, 2);
    assert.equal(topic.mindMapGraph.id, 'root');
    assert.ok(topic.pdfContent.sections.length >= 2);

    for (const q of [...topic.preTestQuestions, ...topic.postTestQuestions.recallMcqs]) {
      assert.equal(q.options.length, 4);
      assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3);
    }
  }
});

test('computeSusScore matches Brooke (1996) formula and rejects invalid inputs', () => {
  // Best possible: odd=5, even=1 => 2.5 * (5*4 + 5*4) = 100
  assert.equal(computeSusScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100);
  // Worst possible: odd=1, even=5 => 0
  assert.equal(computeSusScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]), 0);
  // All neutral (3) => 2.5 * (5*2 + 5*2) = 50
  assert.equal(computeSusScore([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]), 50);
  // Mixed known case: [4, 2, 5, 2, 4, 2, 4, 2, 5, 1]
  // Odd (q-1): 3+4+3+3+4 = 17; Even (5-q): 3+3+3+3+4 = 16; Total = 33 * 2.5 = 82.5
  assert.equal(computeSusScore([4, 2, 5, 2, 4, 2, 4, 2, 5, 1]), 82.5);

  // Edge / invalid inputs
  assert.equal(computeSusScore([]), null);
  assert.equal(computeSusScore([5, 1, 5]), null);
  assert.equal(computeSusScore([0, 1, 5, 1, 5, 1, 5, 1, 5, 1]), null);
  assert.equal(computeSusScore([6, 1, 5, 1, 5, 1, 5, 1, 5, 1]), null);
  assert.equal(computeSusScore([4.5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), null);
});

test('computeHakeGain handles normal, negative, ceiling (pre=100), and null cases', () => {
  assert.equal(computeHakeGain(50, 75), 0.5);
  assert.equal(computeHakeGain(0, 100), 1);
  assert.equal(computeHakeGain(50, 50), 0);
  assert.equal(computeHakeGain(60, 40), -0.5);
  // Ceiling case: division by zero prevented
  assert.equal(computeHakeGain(100, 100), null);
  assert.equal(computeHakeGain(null, 80), null);
  assert.equal(computeHakeGain(50, undefined), null);
});

test('computeMicroTlxMean averages 3 dimensions accurately', () => {
  assert.equal(computeMicroTlxMean({ mental: 60, temporal: 30, frustration: 90 }), 60);
  assert.equal(computeMicroTlxMean({ mental: 0, temporal: 0, frustration: 0 }), 0);
  assert.equal(computeMicroTlxMean({ mental: 100, temporal: 100, frustration: 100 }), 100);
  assert.equal(computeMicroTlxMean(null), null);
});

test('getStepMetadata maps steps 0..11 accurately and clamps out-of-bounds', () => {
  assert.equal(getStepMetadata(0).phase, 'login');
  assert.equal(getStepMetadata(1).phase, 'briefing');
  assert.equal(getStepMetadata(2).phase, 'pretest');

  const s3 = getStepMetadata(3, 'G1');
  assert.equal(s3.phase, 'study');
  assert.equal(s3.blockNumber, 1);
  assert.match(s3.label, /Static PDF/);

  const s4 = getStepMetadata(4, 'G1');
  assert.equal(s4.phase, 'postblock');
  assert.equal(s4.blockNumber, 1);

  const s7 = getStepMetadata(7, 'G1');
  assert.equal(s7.phase, 'study');
  assert.equal(s7.blockNumber, 3);
  assert.match(s7.label, /Mind Map/);

  assert.equal(getStepMetadata(11).phase, 'sus');
  assert.equal(getStepMetadata(-5).step, 0);
  assert.equal(getStepMetadata(99).step, 11);
});

test('buildPreTestPayload and gradeMcqSet compute per-topic and overall percentages', () => {
  assert.deepEqual(gradeMcqSet([], {}), { correct: 0, total: 0, pct: 0 });

  const allCorrect: Record<string, number> = {};
  for (const q of ALL_PRETEST_QUESTIONS) {
    allCorrect[q.id] = q.correctIndex;
  }
  const payload = buildPreTestPayload(ALL_PRETEST_QUESTIONS, allCorrect);
  assert.equal(payload.total_correct, 8);
  assert.equal(payload.total_pct, 100);
  assert.deepEqual(payload.topic_scores, { S1: 100, S2: 100, H1: 100, H2: 100 });
});

test('buildExportSummaryRowsFromSessions & rowsToCsv compute paired PDF vs Mind-Map stats and escape RFC 4180 CSV', () => {
  const sampleSession: ResearchSessionRecord = {
    participant_id: 'P01',
    access_code: '1234',
    counterbalance_group: 'G1',
    assigned_persona: 'P1',
    current_step: 11,
    pre_test_answers: {
      answers: {},
      topic_scores: { S1: 50, H1: 50, S2: 50, H2: 50 },
      total_pct: 50,
    },
    block_results: {
      block_1: {
        topic_id: 'S1',
        modality: 'pdf',
        loaded_at: '2026-04-20T00:00:00Z',
        first_action_at: '2026-04-20T00:00:05Z',
        ttfa_ms: 5000,
        active_study_ms: 180000,
        micro_tlx: { mental: 80, temporal: 70, frustration: 90 },
        post_recall_score: 66.67,
        post_application_score: 60,
      },
      block_2: {
        topic_id: 'H1',
        modality: 'pdf',
        loaded_at: '2026-04-20T00:10:00Z',
        first_action_at: '2026-04-20T00:10:07Z',
        ttfa_ms: 7000,
        active_study_ms: 200000,
        micro_tlx: { mental: 60, temporal: 60, frustration: 60 },
        post_recall_score: 66.67,
        post_application_score: 80,
      },
      block_3: {
        topic_id: 'S2',
        modality: 'mindmap',
        loaded_at: '2026-04-20T00:20:00Z',
        first_action_at: '2026-04-20T00:20:02Z',
        ttfa_ms: 2000,
        active_study_ms: 150000,
        micro_tlx: { mental: 30, temporal: 30, frustration: 30 },
        post_recall_score: 100,
        post_application_score: 90,
      },
      block_4: {
        topic_id: 'H2',
        modality: 'mindmap',
        loaded_at: '2026-04-20T00:30:00Z',
        first_action_at: '2026-04-20T00:30:02Z',
        ttfa_ms: 2000,
        active_study_ms: 150000,
        micro_tlx: { mental: 30, temporal: 30, frustration: 30 },
        post_recall_score: 100,
        post_application_score: 95,
      },
    },
    sus_responses: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1],
    sus_total_score: 100,
    persona_reflection: {
      persona_fit_rating: 5,
      modality_preference: 'mindmap',
      open_feedback: 'Loved "Focus Mode", very clear!\nNo wall of text.',
    },
    completed_at: '2026-04-20T00:45:00Z',
  };

  const rows = buildExportSummaryRowsFromSessions([sampleSession]);
  assert.equal(rows.length, 1);
  const r = rows[0];
  assert.equal(r.pdf_mean_rtlx, 70);
  assert.equal(r.mindmap_mean_rtlx, 30);
  assert.equal(r.pdf_mean_ttfa_ms, 6000);
  assert.equal(r.mindmap_mean_ttfa_ms, 2000);
  assert.equal(r.mindmap_mean_hake_gain, 1);
  assert.equal(r.pdf_mean_post_application_pct, 70);
  assert.equal(r.mindmap_mean_post_application_pct, 92.5);
  assert.equal(r.sus_total_score, 100);

  const csv = rowsToCsv(rows);
  assert.ok(csv.includes('"Loved ""Focus Mode"", very clear!\nNo wall of text."'));
  assert.equal(rowsToCsv([]), '');
});

test('normalizeParticipantId, formatDurationMmSs, and simplifyTextDeterministically handle edge cases', () => {
  assert.equal(normalizeParticipantId('  p01!@#  '), 'P01');
  assert.equal(normalizeParticipantId('p_02-a'), 'P_02-A');
  assert.equal(formatDurationMmSs(0), '00:00');
  assert.equal(formatDurationMmSs(-500), '00:00');
  assert.equal(formatDurationMmSs(65_000), '01:05');

  const simplified = simplifyTextDeterministically(
    'First sentence here. Second sentence here. Third sentence. Fourth sentence. Fifth sentence.'
  );
  assert.equal(simplified.split('\n').length, 4);
  assert.ok(simplified.startsWith('- First sentence here.'));
});
