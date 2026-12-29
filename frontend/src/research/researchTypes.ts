import type {
  CounterbalanceGroup,
  Modality,
  PersonaId,
  TopicId,
} from '../data/researchTopics';

export interface MicroTlxRatings {
  mental: number;
  temporal: number;
  frustration: number;
}

export interface PostTestAnswersPayload {
  recallMcqs: Record<string, number>;
  applicationResponses: Record<string, string>;
}

export interface BlockResultRecord {
  topic_id: TopicId;
  modality: Modality;
  loaded_at: string;
  first_action_at: string | null;
  ttfa_ms: number | null;
  active_study_ms: number;
  micro_tlx?: MicroTlxRatings;
  post_test_answers?: PostTestAnswersPayload;
  post_recall_score?: number | null;
  post_application_score?: number | null;
}

export interface PreTestAnswersPayload {
  answers: Record<string, number>;
  topic_scores: Record<TopicId, number>;
  total_correct: number;
  total_questions: number;
  total_pct: number;
  submitted_at: string;
}

export interface PersonaReflectionPayload {
  persona_fit_rating?: number;
  modality_preference?: 'mindmap' | 'pdf' | 'no_preference';
  open_feedback?: string;
}

export interface ResearchSessionRecord {
  participant_id: string;
  username?: string | null;
  session_token?: string | null;
  local_only?: boolean;
  access_code: string | null;
  counterbalance_group: CounterbalanceGroup;
  assigned_persona: PersonaId;
  current_step: number;
  pre_test_answers: Partial<PreTestAnswersPayload>;
  block_results: Record<string, BlockResultRecord>;
  sus_responses: number[] | null;
  sus_total_score: number | null;
  persona_reflection: PersonaReflectionPayload;
  completed_at: string | null;
  created_at?: string;
  updated_at?: string;
}

export type ResearchEventType =
  | 'block_start'
  | 'first_action'
  | 'pdf_scroll'
  | 'node_select'
  | 'node_expand'
  | 'focus_mode_toggle'
  | 'simplify_click'
  | 'micro_quiz_answer'
  | 'tts_play'
  | 'tab_hidden'
  | 'tab_visible'
  | 'block_submit';

export interface ResearchEventPayload {
  participant_id: string;
  block_number: number | null;
  topic_id: TopicId | null;
  modality: Modality | null;
  event_type: ResearchEventType;
  metadata?: Record<string, unknown>;
}
