import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_PRETEST_QUESTIONS,
  COUNTERBALANCE_MATRIX,
  RESEARCH_PERSONAS,
  RESEARCH_TOPICS,
  SUS_ITEMS,
  type CounterbalanceGroup,
  type PersonaId,
  type TopicId,
} from '../data/researchTopics.ts';
import {
  TOTAL_RESEARCH_STEPS,
  buildExportSummaryRowsFromSessions,
  buildPreTestPayload,
  computeHakeGain,
  computeMicroTlxMean,
  computeSusScore,
  formatDurationMmSs,
  getStepMetadata,
  gradeMcqSet,
  groupUsesMindmap,
  normalizeParticipantId,
  normalizeUsername,
  pickBalancedAssignment,
  rowsToCsv,
  simplifyTextDeterministically,
  validateCredentials,
} from './researchUtils.ts';
import type { ResearchSessionRecord } from './researchTypes.ts';

test('COUNTERBALANCE_MATRIX enforces exact 2-block Control/Crossover sequences for G1, G2A, G2B', () => {
  const expected: Record<CounterbalanceGroup, Array<[TopicId, 'pdf' | 'mindmap']>> = {
    G1: [
      ['H2', 'pdf'],
      ['S1', 'pdf'],
    ],
    G2A: [
      ['H2', 'pdf'],
      ['S1', 'mindmap'],
    ],
    G2B: [
      ['S1', 'pdf'],
      ['H2', 'mindmap'],
    ],
  };

  for (const group of ['G1', 'G2A', 'G2B'] as CounterbalanceGroup[]) {
    const seq = COUNTERBALANCE_MATRIX[group];
    assert.equal(seq.length, 2);
    assert.deepEqual(
      seq.map((b) => [b.topicId, b.modality]),
      expected[group]
    );
    // Every group covers both Humanities (H2) and STEM (S1)
    const domains = seq.map((b) => RESEARCH_TOPICS[b.topicId].domain).sort();
    assert.deepEqual(domains, ['Humanities', 'STEM']);
  }

  assert.equal(groupUsesMindmap('G1'), false);
  assert.equal(groupUsesMindmap('G2A'), true);
  assert.equal(groupUsesMindmap('G2B'), true);
});

test('RESEARCH_TOPICS, ALL_PRETEST_QUESTIONS, SUS_ITEMS, and RESEARCH_PERSONAS have valid 2-topic/2-persona schemas', () => {
  assert.equal(ALL_PRETEST_QUESTIONS.length, 4);
  assert.equal(SUS_ITEMS.length, 10);
  assert.deepEqual(Object.keys(RESEARCH_PERSONAS).sort(), ['ADHD', 'CONTROL']);
  assert.deepEqual(Object.keys(RESEARCH_TOPICS).sort(), ['H2', 'S1']);

  for (const id of ['S1', 'H2'] as TopicId[]) {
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

test('pickBalancedAssignment achieves exact 50% G1 / 25% G2A / 25% G2B and 50/50 persona balance at N=8 and N=16', () => {
  const assigned: Array<{ counterbalance_group: CounterbalanceGroup; assigned_persona: PersonaId }> = [];

  for (let i = 0; i < 8; i++) {
    assigned.push(pickBalancedAssignment(assigned));
  }

  const count = (g: CounterbalanceGroup, p: PersonaId) =>
    assigned.filter((x) => x.counterbalance_group === g && x.assigned_persona === p).length;

  assert.equal(count('G1', 'CONTROL'), 2);
  assert.equal(count('G1', 'ADHD'), 2);
  assert.equal(count('G2A', 'CONTROL'), 1);
  assert.equal(count('G2A', 'ADHD'), 1);
  assert.equal(count('G2B', 'CONTROL'), 1);
  assert.equal(count('G2B', 'ADHD'), 1);

  for (let i = 0; i < 8; i++) {
    assigned.push(pickBalancedAssignment(assigned));
  }

  assert.equal(count('G1', 'CONTROL'), 4);
  assert.equal(count('G1', 'ADHD'), 4);
  assert.equal(count('G2A', 'CONTROL'), 2);
  assert.equal(count('G2A', 'ADHD'), 2);
  assert.equal(count('G2B', 'CONTROL'), 2);
  assert.equal(count('G2B', 'ADHD'), 2);
});

test('normalizeUsername and validateCredentials enforce case-insensitive trimming and minimum lengths', () => {
  assert.equal(normalizeUsername('  Alice_01  '), 'alice_01');
  assert.equal(normalizeUsername('ALICE_01'), 'alice_01');
  assert.equal(normalizeUsername('bob.chen-2'), 'bob.chen-2');

  assert.equal(validateCredentials('  Alice_01 ', 'pass1234'), null);
  assert.ok(validateCredentials('ab', 'pass1234')); // too short
  assert.ok(validateCredentials('bad user!', 'pass1234')); // invalid chars
  assert.ok(validateCredentials('alice_01', '123')); // password < 4 chars
  assert.ok(validateCredentials('alice_01', 'a'.repeat(73))); // password > 72 bytes
});

test('computeSusScore matches Brooke (1996) formula and rejects invalid inputs', () => {
  assert.equal(computeSusScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100);
  assert.equal(computeSusScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]), 0);
  assert.equal(computeSusScore([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]), 50);
  assert.equal(computeSusScore([4, 2, 5, 2, 4, 2, 4, 2, 5, 1]), 82.5);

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

test('getStepMetadata maps steps 0..7 accurately for G1, G2A, G2B and clamps out-of-bounds', () => {
  assert.equal(TOTAL_RESEARCH_STEPS, 7);
  assert.equal(getStepMetadata(0).phase, 'login');
  assert.equal(getStepMetadata(1).phase, 'briefing');
  assert.equal(getStepMetadata(2).phase, 'pretest');

  const g1s3 = getStepMetadata(3, 'G1');
  assert.equal(g1s3.phase, 'study');
  assert.equal(g1s3.blockNumber, 1);
  assert.match(g1s3.label, /Static PDF/);

  const g1s4 = getStepMetadata(4, 'G1');
  assert.equal(g1s4.phase, 'postblock');
  assert.equal(g1s4.blockNumber, 1);

  const g1s5 = getStepMetadata(5, 'G1');
  assert.equal(g1s5.phase, 'study');
  assert.equal(g1s5.blockNumber, 2);
  assert.match(g1s5.label, /Static PDF/);

  const g2as5 = getStepMetadata(5, 'G2A');
  assert.equal(g2as5.phase, 'study');
  assert.equal(g2as5.blockNumber, 2);
  assert.match(g2as5.label, /Mind Map/);

  const g2bs5 = getStepMetadata(5, 'G2B');
  assert.equal(g2bs5.phase, 'study');
  assert.equal(g2bs5.blockNumber, 2);
  assert.match(g2bs5.label, /Mind Map/);

  assert.equal(getStepMetadata(6, 'G2A').phase, 'postblock');
  assert.equal(getStepMetadata(6, 'G2A').blockNumber, 2);

  assert.equal(getStepMetadata(7, 'G2A').phase, 'sus');
  assert.equal(getStepMetadata(7, 'G1').phase, 'sus');
  assert.equal(getStepMetadata(-5).step, 0);
  assert.equal(getStepMetadata(99).step, 7);
});

test('buildPreTestPayload and gradeMcqSet compute per-topic (S1, H2) and overall percentages', () => {
  assert.deepEqual(gradeMcqSet([], {}), { correct: 0, total: 0, pct: 0 });

  const allCorrect: Record<string, number> = {};
  for (const q of ALL_PRETEST_QUESTIONS) {
    allCorrect[q.id] = q.correctIndex;
  }
  const payload = buildPreTestPayload(ALL_PRETEST_QUESTIONS, allCorrect);
  assert.equal(payload.total_correct, 4);
  assert.equal(payload.total_pct, 100);
  assert.deepEqual(payload.topic_scores, { S1: 100, H2: 100 });
});

test('buildExportSummaryRowsFromSessions & rowsToCsv handle G1 (all-static, null SUS) and G2A (crossover) with 2 blocks only and no username leak', () => {
  const g1Session: ResearchSessionRecord = {
    participant_id: 'P01',
    username: 'alice_01',
    access_code: null,
    counterbalance_group: 'G1',
    assigned_persona: 'CONTROL',
    current_step: 7,
    pre_test_answers: {
      answers: {},
      topic_scores: { S1: 50, H2: 50 },
      total_pct: 50,
    },
    block_results: {
      block_1: {
        topic_id: 'H2',
        modality: 'pdf',
        loaded_at: '2026-12-29T00:00:00Z',
        first_action_at: '2026-12-29T00:00:05Z',
        ttfa_ms: 5000,
        active_study_ms: 180000,
        micro_tlx: { mental: 60, temporal: 60, frustration: 60 },
        post_recall_score: 66.67,
        post_application_score: 70,
      },
      block_2: {
        topic_id: 'S1',
        modality: 'pdf',
        loaded_at: '2026-12-29T00:10:00Z',
        first_action_at: '2026-12-29T00:10:07Z',
        ttfa_ms: 7000,
        active_study_ms: 200000,
        micro_tlx: { mental: 80, temporal: 70, frustration: 90 },
        post_recall_score: 100,
        post_application_score: 80,
      },
    },
    sus_responses: null,
    sus_total_score: null,
    persona_reflection: {
      persona_fit_rating: 4,
      open_feedback: 'Dense text on both passages.',
    },
    completed_at: '2026-12-29T00:25:00Z',
  };

  const g2aSession: ResearchSessionRecord = {
    participant_id: 'P02',
    username: 'bob_02',
    access_code: null,
    counterbalance_group: 'G2A',
    assigned_persona: 'ADHD',
    current_step: 7,
    pre_test_answers: {
      answers: {},
      topic_scores: { S1: 50, H2: 50 },
      total_pct: 50,
    },
    block_results: {
      block_1: {
        topic_id: 'H2',
        modality: 'pdf',
        loaded_at: '2026-12-29T00:00:00Z',
        first_action_at: '2026-12-29T00:00:06Z',
        ttfa_ms: 6000,
        active_study_ms: 190000,
        micro_tlx: { mental: 80, temporal: 70, frustration: 90 },
        post_recall_score: 66.67,
        post_application_score: 65,
      },
      block_2: {
        topic_id: 'S1',
        modality: 'mindmap',
        loaded_at: '2026-12-29T00:15:00Z',
        first_action_at: '2026-12-29T00:15:02Z',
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
    completed_at: '2026-12-29T00:35:00Z',
  };

  const rows = buildExportSummaryRowsFromSessions([g1Session, g2aSession]);
  assert.equal(rows.length, 2);

  // G1 row: 2 PDF blocks, null Mind-Map metrics, null SUS, no block_3/block_4, no username
  const r1 = rows[0];
  assert.equal(r1.participant_id, 'P01');
  assert.equal('username' in r1, false);
  assert.equal('block_3_topic' in r1, false);
  assert.equal('block_4_topic' in r1, false);
  assert.equal(r1.pdf_mean_rtlx, 70);
  assert.equal(r1.pdf_mean_ttfa_ms, 6000);
  assert.equal(r1.mindmap_mean_rtlx, null);
  assert.equal(r1.mindmap_mean_hake_gain, null);
  assert.equal(r1.sus_total_score, null);

  // G2A row: 1 PDF block + 1 Mind-Map block
  const r2 = rows[1];
  assert.equal(r2.pdf_mean_rtlx, 80);
  assert.equal(r2.mindmap_mean_rtlx, 30);
  assert.equal(r2.mindmap_mean_hake_gain, 1);
  assert.equal(r2.sus_total_score, 100);

  const csv = rowsToCsv(rows);
  assert.ok(!csv.includes('alice_01'));
  assert.ok(!csv.includes('bob_02'));
  assert.ok(!csv.includes('NaN'));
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
