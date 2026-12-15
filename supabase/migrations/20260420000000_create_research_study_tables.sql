-- Migration: SRP Persona A/B Crossover Study (/research evaluation mode)
-- Tables: research_sessions, research_events
-- View: research_export_summary

-- 1. Participant Sessions Table
CREATE TABLE IF NOT EXISTS public.research_sessions (
  participant_id TEXT PRIMARY KEY,
  access_code TEXT,
  counterbalance_group TEXT NOT NULL CHECK (counterbalance_group IN ('G1', 'G2', 'G3', 'G4')),
  assigned_persona TEXT NOT NULL CHECK (assigned_persona IN ('P1', 'P2', 'P3')),
  current_step INTEGER NOT NULL DEFAULT 0 CHECK (current_step >= 0 AND current_step <= 11),
  pre_test_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  block_results JSONB NOT NULL DEFAULT '{}'::jsonb,
  sus_responses INTEGER[] CHECK (
    sus_responses IS NULL OR (
      array_ndims(sus_responses) = 1
      AND array_length(sus_responses, 1) = 10
      AND sus_responses <@ ARRAY[1, 2, 3, 4, 5]
      AND NOT (NULL = ANY(sus_responses))
    )
  ),
  sus_total_score NUMERIC,
  persona_reflection JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Append-Only Telemetry Events Table
CREATE TABLE IF NOT EXISTS public.research_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id TEXT NOT NULL REFERENCES public.research_sessions(participant_id) ON DELETE CASCADE,
  block_number INTEGER CHECK (block_number IS NULL OR (block_number >= 1 AND block_number <= 4)),
  topic_id TEXT CHECK (topic_id IS NULL OR topic_id IN ('S1', 'S2', 'H1', 'H2')),
  modality TEXT CHECK (modality IS NULL OR modality IN ('pdf', 'mindmap')),
  event_type TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_research_events_participant_created
  ON public.research_events (participant_id, created_at);

CREATE INDEX IF NOT EXISTS idx_research_events_participant_block_type
  ON public.research_events (participant_id, block_number, event_type);

-- 3. Auto-compute SUS total score & updated_at trigger on research_sessions
-- Standard SUS formula: 2.5 * (sum_odd(q - 1) + sum_even(5 - q))
CREATE OR REPLACE FUNCTION public.compute_sus_total_score(responses INTEGER[])
RETURNS NUMERIC
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  i INTEGER;
  q INTEGER;
  acc NUMERIC := 0;
BEGIN
  IF responses IS NULL OR array_length(responses, 1) <> 10 THEN
    RETURN NULL;
  END IF;

  FOR i IN 1..10 LOOP
    q := responses[i];
    IF q IS NULL OR q < 1 OR q > 5 THEN
      RETURN NULL;
    END IF;

    IF (i % 2) = 1 THEN
      acc := acc + (q - 1);
    ELSE
      acc := acc + (5 - q);
    END IF;
  END LOOP;

  RETURN ROUND((acc * 2.5)::numeric, 2);
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_research_sessions_before_write()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  IF NEW.sus_responses IS NOT NULL AND array_length(NEW.sus_responses, 1) = 10 THEN
    NEW.sus_total_score := public.compute_sus_total_score(NEW.sus_responses);
  ELSIF NEW.sus_responses IS NULL THEN
    NEW.sus_total_score := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS research_sessions_before_write ON public.research_sessions;
CREATE TRIGGER research_sessions_before_write
  BEFORE INSERT OR UPDATE ON public.research_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_research_sessions_before_write();

-- 4. Flattened CSV-Exportable Summary View with Hake's Normalized Learning Gain,
--    Mean RTLX Workload, and Paired PDF vs. Mind-Map Averages per Participant
CREATE OR REPLACE VIEW public.research_export_summary
WITH (security_invoker = true) AS
WITH block_entries AS (
  SELECT
    rs.participant_id,
    b.block_key,
    (b.block_data->>'topic_id') AS topic_id,
    (b.block_data->>'modality') AS modality,
    NULLIF(b.block_data->>'ttfa_ms', '')::NUMERIC AS ttfa_ms,
    NULLIF(b.block_data->>'active_study_ms', '')::NUMERIC AS active_study_ms,
    NULLIF(b.block_data->'micro_tlx'->>'mental', '')::NUMERIC AS tlx_mental,
    NULLIF(b.block_data->'micro_tlx'->>'temporal', '')::NUMERIC AS tlx_temporal,
    NULLIF(b.block_data->'micro_tlx'->>'frustration', '')::NUMERIC AS tlx_frustration,
    CASE
      WHEN b.block_data->'micro_tlx' IS NOT NULL
        AND NULLIF(b.block_data->'micro_tlx'->>'mental', '') IS NOT NULL
        AND NULLIF(b.block_data->'micro_tlx'->>'temporal', '') IS NOT NULL
        AND NULLIF(b.block_data->'micro_tlx'->>'frustration', '') IS NOT NULL
      THEN (
        (b.block_data->'micro_tlx'->>'mental')::NUMERIC +
        (b.block_data->'micro_tlx'->>'temporal')::NUMERIC +
        (b.block_data->'micro_tlx'->>'frustration')::NUMERIC
      ) / 3.0
      ELSE NULL
    END AS block_rtlx_mean,
    NULLIF(rs.pre_test_answers->'topic_scores'->>(b.block_data->>'topic_id'), '')::NUMERIC AS pre_pct,
    NULLIF(b.block_data->>'post_recall_score', '')::NUMERIC AS post_recall_pct,
    NULLIF(b.block_data->>'post_application_score', '')::NUMERIC AS post_application_pct
  FROM public.research_sessions rs
  LEFT JOIN LATERAL (
    VALUES
      ('block_1', rs.block_results->'block_1'),
      ('block_2', rs.block_results->'block_2'),
      ('block_3', rs.block_results->'block_3'),
      ('block_4', rs.block_results->'block_4')
  ) AS b(block_key, block_data)
    ON b.block_data IS NOT NULL
),
block_with_gain AS (
  SELECT
    be.*,
    CASE
      WHEN be.pre_pct IS NULL OR be.post_recall_pct IS NULL THEN NULL
      WHEN be.pre_pct >= 100 THEN NULL
      ELSE ROUND(((be.post_recall_pct - be.pre_pct) / (100.0 - be.pre_pct))::numeric, 4)
    END AS hake_gain
  FROM block_entries be
),
per_participant_agg AS (
  SELECT
    participant_id,
    ROUND(AVG(block_rtlx_mean)::numeric, 2) AS overall_mean_rtlx,
    ROUND(AVG(hake_gain)::numeric, 4) AS overall_mean_hake_gain,
    -- Paired PDF Averages
    ROUND(AVG(pre_pct) FILTER (WHERE modality = 'pdf')::numeric, 2) AS pdf_mean_pre_pct,
    ROUND(AVG(post_recall_pct) FILTER (WHERE modality = 'pdf')::numeric, 2) AS pdf_mean_post_recall_pct,
    ROUND(AVG(post_application_pct) FILTER (WHERE modality = 'pdf')::numeric, 2) AS pdf_mean_post_application_pct,
    ROUND(AVG(hake_gain) FILTER (WHERE modality = 'pdf')::numeric, 4) AS pdf_mean_hake_gain,
    ROUND(AVG(block_rtlx_mean) FILTER (WHERE modality = 'pdf')::numeric, 2) AS pdf_mean_rtlx,
    ROUND(AVG(ttfa_ms) FILTER (WHERE modality = 'pdf')::numeric, 0) AS pdf_mean_ttfa_ms,
    ROUND(AVG(active_study_ms) FILTER (WHERE modality = 'pdf')::numeric, 0) AS pdf_mean_active_study_ms,
    -- Paired Mind-Map Averages
    ROUND(AVG(pre_pct) FILTER (WHERE modality = 'mindmap')::numeric, 2) AS mindmap_mean_pre_pct,
    ROUND(AVG(post_recall_pct) FILTER (WHERE modality = 'mindmap')::numeric, 2) AS mindmap_mean_post_recall_pct,
    ROUND(AVG(post_application_pct) FILTER (WHERE modality = 'mindmap')::numeric, 2) AS mindmap_mean_post_application_pct,
    ROUND(AVG(hake_gain) FILTER (WHERE modality = 'mindmap')::numeric, 4) AS mindmap_mean_hake_gain,
    ROUND(AVG(block_rtlx_mean) FILTER (WHERE modality = 'mindmap')::numeric, 2) AS mindmap_mean_rtlx,
    ROUND(AVG(ttfa_ms) FILTER (WHERE modality = 'mindmap')::numeric, 0) AS mindmap_mean_ttfa_ms,
    ROUND(AVG(active_study_ms) FILTER (WHERE modality = 'mindmap')::numeric, 0) AS mindmap_mean_active_study_ms,
    -- Per-block flattened columns
    MAX(topic_id) FILTER (WHERE block_key = 'block_1') AS block_1_topic,
    MAX(modality) FILTER (WHERE block_key = 'block_1') AS block_1_modality,
    MAX(post_recall_pct) FILTER (WHERE block_key = 'block_1') AS block_1_post_recall_pct,
    MAX(hake_gain) FILTER (WHERE block_key = 'block_1') AS block_1_hake_gain,
    ROUND(MAX(block_rtlx_mean) FILTER (WHERE block_key = 'block_1')::numeric, 2) AS block_1_rtlx,
    MAX(topic_id) FILTER (WHERE block_key = 'block_2') AS block_2_topic,
    MAX(modality) FILTER (WHERE block_key = 'block_2') AS block_2_modality,
    MAX(post_recall_pct) FILTER (WHERE block_key = 'block_2') AS block_2_post_recall_pct,
    MAX(hake_gain) FILTER (WHERE block_key = 'block_2') AS block_2_hake_gain,
    ROUND(MAX(block_rtlx_mean) FILTER (WHERE block_key = 'block_2')::numeric, 2) AS block_2_rtlx,
    MAX(topic_id) FILTER (WHERE block_key = 'block_3') AS block_3_topic,
    MAX(modality) FILTER (WHERE block_key = 'block_3') AS block_3_modality,
    MAX(post_recall_pct) FILTER (WHERE block_key = 'block_3') AS block_3_post_recall_pct,
    MAX(hake_gain) FILTER (WHERE block_key = 'block_3') AS block_3_hake_gain,
    ROUND(MAX(block_rtlx_mean) FILTER (WHERE block_key = 'block_3')::numeric, 2) AS block_3_rtlx,
    MAX(topic_id) FILTER (WHERE block_key = 'block_4') AS block_4_topic,
    MAX(modality) FILTER (WHERE block_key = 'block_4') AS block_4_modality,
    MAX(post_recall_pct) FILTER (WHERE block_key = 'block_4') AS block_4_post_recall_pct,
    MAX(hake_gain) FILTER (WHERE block_key = 'block_4') AS block_4_hake_gain,
    ROUND(MAX(block_rtlx_mean) FILTER (WHERE block_key = 'block_4')::numeric, 2) AS block_4_rtlx
  FROM block_with_gain
  GROUP BY participant_id
)
SELECT
  rs.participant_id,
  rs.counterbalance_group,
  rs.assigned_persona,
  rs.current_step,
  NULLIF(rs.pre_test_answers->>'total_pct', '')::NUMERIC AS pre_test_total_pct,
  agg.overall_mean_hake_gain,
  agg.overall_mean_rtlx,
  agg.pdf_mean_pre_pct,
  agg.pdf_mean_post_recall_pct,
  agg.pdf_mean_post_application_pct,
  agg.pdf_mean_hake_gain,
  agg.pdf_mean_rtlx,
  agg.pdf_mean_ttfa_ms,
  agg.pdf_mean_active_study_ms,
  agg.mindmap_mean_pre_pct,
  agg.mindmap_mean_post_recall_pct,
  agg.mindmap_mean_post_application_pct,
  agg.mindmap_mean_hake_gain,
  agg.mindmap_mean_rtlx,
  agg.mindmap_mean_ttfa_ms,
  agg.mindmap_mean_active_study_ms,
  rs.sus_total_score,
  rs.persona_reflection->>'persona_fit_rating' AS persona_fit_rating,
  rs.persona_reflection->>'modality_preference' AS modality_preference,
  rs.persona_reflection->>'open_feedback' AS open_feedback,
  agg.block_1_topic,
  agg.block_1_modality,
  agg.block_1_post_recall_pct,
  agg.block_1_hake_gain,
  agg.block_1_rtlx,
  agg.block_2_topic,
  agg.block_2_modality,
  agg.block_2_post_recall_pct,
  agg.block_2_hake_gain,
  agg.block_2_rtlx,
  agg.block_3_topic,
  agg.block_3_modality,
  agg.block_3_post_recall_pct,
  agg.block_3_hake_gain,
  agg.block_3_rtlx,
  agg.block_4_topic,
  agg.block_4_modality,
  agg.block_4_post_recall_pct,
  agg.block_4_hake_gain,
  agg.block_4_rtlx,
  rs.completed_at,
  rs.created_at,
  rs.updated_at
FROM public.research_sessions rs
LEFT JOIN per_participant_agg agg
  ON agg.participant_id = rs.participant_id;

-- 5. Row Level Security (RLS) Policies
-- Participants authenticate via anonymized participant_id + access_code rather than Supabase Auth,
-- so anon/authenticated roles are granted scoped CRUD on the research study tables.
ALTER TABLE public.research_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow research session read" ON public.research_sessions;
CREATE POLICY "Allow research session read"
  ON public.research_sessions FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow research session insert" ON public.research_sessions;
CREATE POLICY "Allow research session insert"
  ON public.research_sessions FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow research session update" ON public.research_sessions;
CREATE POLICY "Allow research session update"
  ON public.research_sessions FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow research event insert" ON public.research_events;
CREATE POLICY "Allow research event insert"
  ON public.research_events FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow research event read" ON public.research_events;
CREATE POLICY "Allow research event read"
  ON public.research_events FOR SELECT
  TO anon, authenticated
  USING (true);

GRANT SELECT, INSERT, UPDATE ON public.research_sessions TO anon, authenticated;
GRANT SELECT, INSERT ON public.research_events TO anon, authenticated;
GRANT SELECT ON public.research_export_summary TO anon, authenticated;
