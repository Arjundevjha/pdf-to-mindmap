-- Migration: Redesign /research study to 2 topics (S1 Physics, H2 Social Studies),
-- 3 tracks (G1 All-Static Control, G2A/G2B Crossover), 2 personas (CONTROL, ADHD),
-- 8 steps (0..7), and self-service username/password auth via pgcrypto RPCs with
-- server-verified session tokens.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Add self-service credential & session token columns to research_sessions
ALTER TABLE public.research_sessions
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS session_token_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_research_sessions_username_lower
  ON public.research_sessions (LOWER(username))
  WHERE username IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_research_sessions_token_hash
  ON public.research_sessions (session_token_hash)
  WHERE session_token_hash IS NOT NULL;

-- 2. Update CHECK constraints on research_sessions (NOT VALID preserves any archived v1 rows
--    while strictly enforcing v2 constraints on all new inserts and updates)
ALTER TABLE public.research_sessions
  DROP CONSTRAINT IF EXISTS research_sessions_counterbalance_group_check,
  DROP CONSTRAINT IF EXISTS research_sessions_assigned_persona_check,
  DROP CONSTRAINT IF EXISTS research_sessions_current_step_check;

ALTER TABLE public.research_sessions
  ADD CONSTRAINT research_sessions_counterbalance_group_check
    CHECK (counterbalance_group IN ('G1', 'G2A', 'G2B')) NOT VALID,
  ADD CONSTRAINT research_sessions_assigned_persona_check
    CHECK (assigned_persona IN ('CONTROL', 'ADHD')) NOT VALID,
  ADD CONSTRAINT research_sessions_current_step_check
    CHECK (current_step >= 0 AND current_step <= 7) NOT VALID;

-- 3. Update CHECK constraints on research_events for 2 blocks and 2 topics
ALTER TABLE public.research_events
  DROP CONSTRAINT IF EXISTS research_events_block_number_check,
  DROP CONSTRAINT IF EXISTS research_events_topic_id_check;

ALTER TABLE public.research_events
  ADD CONSTRAINT research_events_block_number_check
    CHECK (block_number IS NULL OR (block_number >= 1 AND block_number <= 2)) NOT VALID,
  ADD CONSTRAINT research_events_topic_id_check
    CHECK (topic_id IS NULL OR topic_id IN ('S1', 'H2')) NOT VALID;

-- 4. Atomic self-service Sign-Up RPC (pgcrypto bcrypt + advisory lock + weighted balancing + session token)
-- Target distribution: 50% G1 (25% CONTROL, 25% ADHD), 25% G2A (12.5% C, 12.5% A), 25% G2B (12.5% C, 12.5% A)
CREATE OR REPLACE FUNCTION public.research_signup(
  p_username TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_username TEXT := LOWER(BTRIM(COALESCE(p_username, '')));
  v_password TEXT := COALESCE(p_password, '');
  v_next_num INTEGER;
  v_participant_id TEXT;
  v_group TEXT;
  v_persona TEXT;
  v_token TEXT;
  v_token_hash TEXT;
  v_row public.research_sessions%ROWTYPE;
BEGIN
  IF v_username !~ '^[a-z0-9_.-]{3,32}$' THEN
    RAISE EXCEPTION 'INVALID_USERNAME: Username must be 3-32 characters (letters, numbers, _, ., -).'
      USING ERRCODE = '22023';
  END IF;

  IF LENGTH(v_password) < 4 OR OCTET_LENGTH(v_password) > 72 THEN
    RAISE EXCEPTION 'INVALID_PASSWORD: Password must be between 4 and 72 characters.'
      USING ERRCODE = '22023';
  END IF;

  -- Serialize concurrent classroom sign-ups for atomic P-ID + balanced cell assignment
  PERFORM pg_advisory_xact_lock(26007001);

  IF EXISTS (
    SELECT 1 FROM public.research_sessions WHERE LOWER(username) = v_username
  ) THEN
    RAISE EXCEPTION 'USERNAME_TAKEN: That username is already taken.'
      USING ERRCODE = '23505';
  END IF;

  SELECT COALESCE(MAX(SUBSTRING(participant_id FROM '^P([0-9]{1,8})$')::INTEGER), 0) + 1
    INTO v_next_num
    FROM public.research_sessions;

  v_participant_id := 'P' || LPAD(v_next_num::TEXT, 2, '0');

  -- Pick the cell minimizing (current_count / target_weight) with deterministic alternating tie-breaker
  WITH cells(grp, persona, weight, tie_order) AS (
    VALUES
      ('G1',  'CONTROL', 2.0::NUMERIC, 1),
      ('G2A', 'ADHD',    1.0::NUMERIC, 2),
      ('G1',  'ADHD',    2.0::NUMERIC, 3),
      ('G2B', 'CONTROL', 1.0::NUMERIC, 4),
      ('G2A', 'CONTROL', 1.0::NUMERIC, 5),
      ('G2B', 'ADHD',    1.0::NUMERIC, 6)
  ),
  counts AS (
    SELECT
      counterbalance_group AS grp,
      assigned_persona AS persona,
      COUNT(*)::NUMERIC AS cnt
    FROM public.research_sessions
    WHERE counterbalance_group IN ('G1', 'G2A', 'G2B')
      AND assigned_persona IN ('CONTROL', 'ADHD')
    GROUP BY counterbalance_group, assigned_persona
  )
  SELECT c.grp, c.persona
    INTO v_group, v_persona
    FROM cells c
    LEFT JOIN counts cnt
      ON cnt.grp = c.grp AND cnt.persona = c.persona
    ORDER BY (COALESCE(cnt.cnt, 0) / c.weight) ASC, c.tie_order ASC
    LIMIT 1;

  v_token := encode(gen_random_bytes(24), 'hex');
  v_token_hash := encode(digest(v_token, 'sha256'), 'hex');

  INSERT INTO public.research_sessions (
    participant_id,
    username,
    password_hash,
    session_token_hash,
    access_code,
    counterbalance_group,
    assigned_persona,
    current_step,
    pre_test_answers,
    block_results,
    sus_responses,
    sus_total_score,
    persona_reflection,
    completed_at
  )
  VALUES (
    v_participant_id,
    v_username,
    crypt(v_password, gen_salt('bf')),
    v_token_hash,
    NULL,
    v_group,
    v_persona,
    1,
    '{}'::jsonb,
    '{}'::jsonb,
    NULL,
    NULL,
    '{}'::jsonb,
    NULL
  )
  RETURNING * INTO v_row;

  RETURN (to_jsonb(v_row) - 'password_hash' - 'session_token_hash' - 'username')
    || jsonb_build_object('session_token', v_token);
END;
$$;

-- 5. Self-service Sign-In RPC (verifies bcrypt hash server-side, issues fresh session token)
CREATE OR REPLACE FUNCTION public.research_signin(
  p_username TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_username TEXT := LOWER(BTRIM(COALESCE(p_username, '')));
  v_password TEXT := COALESCE(p_password, '');
  v_token TEXT;
  v_token_hash TEXT;
  v_row public.research_sessions%ROWTYPE;
BEGIN
  IF v_username = '' OR v_password = '' THEN
    RAISE EXCEPTION 'INVALID_LOGIN: Invalid username or password.'
      USING ERRCODE = '28000';
  END IF;

  SELECT *
    INTO v_row
    FROM public.research_sessions
    WHERE LOWER(username) = v_username
    LIMIT 1;

  IF NOT FOUND OR v_row.password_hash IS NULL OR v_row.password_hash <> crypt(v_password, v_row.password_hash) THEN
    RAISE EXCEPTION 'INVALID_LOGIN: Invalid username or password.'
      USING ERRCODE = '28000';
  END IF;

  v_token := encode(gen_random_bytes(24), 'hex');
  v_token_hash := encode(digest(v_token, 'sha256'), 'hex');

  UPDATE public.research_sessions
    SET current_step = CASE WHEN current_step = 0 THEN 1 ELSE current_step END,
        session_token_hash = v_token_hash
    WHERE participant_id = v_row.participant_id
    RETURNING * INTO v_row;

  RETURN (to_jsonb(v_row) - 'password_hash' - 'session_token_hash' - 'username')
    || jsonb_build_object('session_token', v_token);
END;
$$;

-- 6. Session-Token Authenticated Fetch & Update RPCs (prevents cross-row tampering)
CREATE OR REPLACE FUNCTION public.research_get_session(
  p_session_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token TEXT := COALESCE(p_session_token, '');
  v_token_hash TEXT;
  v_row public.research_sessions%ROWTYPE;
BEGIN
  IF v_token = '' THEN
    RAISE EXCEPTION 'INVALID_SESSION: Session token required.'
      USING ERRCODE = '28000';
  END IF;

  v_token_hash := encode(digest(v_token, 'sha256'), 'hex');

  SELECT *
    INTO v_row
    FROM public.research_sessions
    WHERE session_token_hash = v_token_hash
    LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_SESSION: Session expired or superseded by another sign-in.'
      USING ERRCODE = '28000';
  END IF;

  RETURN (to_jsonb(v_row) - 'password_hash' - 'session_token_hash' - 'username')
    || jsonb_build_object('session_token', v_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.research_update_session(
  p_session_token TEXT,
  p_patch JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token TEXT := COALESCE(p_session_token, '');
  v_token_hash TEXT;
  v_row public.research_sessions%ROWTYPE;
  v_sus INTEGER[];
BEGIN
  IF v_token = '' THEN
    RAISE EXCEPTION 'INVALID_SESSION: Session token required.'
      USING ERRCODE = '28000';
  END IF;

  v_token_hash := encode(digest(v_token, 'sha256'), 'hex');

  SELECT *
    INTO v_row
    FROM public.research_sessions
    WHERE session_token_hash = v_token_hash
    LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_SESSION: Session expired or superseded by another sign-in.'
      USING ERRCODE = '28000';
  END IF;

  IF p_patch ? 'sus_responses' THEN
    IF p_patch->'sus_responses' IS NULL OR jsonb_typeof(p_patch->'sus_responses') = 'null' THEN
      v_sus := NULL;
    ELSE
      SELECT ARRAY(SELECT jsonb_array_elements_text(p_patch->'sus_responses')::INTEGER)
        INTO v_sus;
    END IF;
  ELSE
    v_sus := v_row.sus_responses;
  END IF;

  UPDATE public.research_sessions
    SET current_step = COALESCE((p_patch->>'current_step')::INTEGER, v_row.current_step),
        pre_test_answers = COALESCE(p_patch->'pre_test_answers', v_row.pre_test_answers),
        block_results = COALESCE(p_patch->'block_results', v_row.block_results),
        sus_responses = v_sus,
        persona_reflection = COALESCE(p_patch->'persona_reflection', v_row.persona_reflection),
        completed_at = CASE
          WHEN p_patch ? 'completed_at' THEN NULLIF(p_patch->>'completed_at', '')::TIMESTAMPTZ
          ELSE v_row.completed_at
        END
    WHERE participant_id = v_row.participant_id
    RETURNING * INTO v_row;

  RETURN (to_jsonb(v_row) - 'password_hash' - 'session_token_hash' - 'username')
    || jsonb_build_object('session_token', v_token);
END;
$$;

REVOKE ALL ON FUNCTION public.research_signup(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.research_signin(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.research_get_session(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.research_update_session(TEXT, JSONB) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.research_signup(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.research_signin(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.research_get_session(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.research_update_session(TEXT, JSONB) TO anon, authenticated;

-- 7. Lock down direct table access: all writes go through SECURITY DEFINER RPCs,
--    and anon/authenticated can never read username, password_hash, or session_token_hash.
DROP POLICY IF EXISTS "Allow research session insert" ON public.research_sessions;
DROP POLICY IF EXISTS "Allow research session update" ON public.research_sessions;

REVOKE SELECT, INSERT, UPDATE ON public.research_sessions FROM anon, authenticated;
GRANT SELECT (
  participant_id,
  counterbalance_group,
  assigned_persona,
  current_step,
  pre_test_answers,
  block_results,
  sus_responses,
  sus_total_score,
  persona_reflection,
  completed_at,
  created_at,
  updated_at
) ON public.research_sessions TO anon, authenticated;

-- 8. Rebuild research_export_summary for 2 blocks (block_1, block_2), anonymized (no username/hashes)
DROP VIEW IF EXISTS public.research_export_summary;

CREATE VIEW public.research_export_summary
WITH (security_invoker = true) AS
WITH block_entries AS (
  SELECT
    rs.participant_id,
    b.block_key,
    (b.block_data->>'topic_id') AS topic_id,
    (b.block_data->>'modality') AS modality,
    NULLIF(b.block_data->>'ttfa_ms', '')::NUMERIC AS ttfa_ms,
    NULLIF(b.block_data->>'active_study_ms', '')::NUMERIC AS active_study_ms,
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
      ('block_2', rs.block_results->'block_2')
  ) AS b(block_key, block_data)
    ON jsonb_typeof(b.block_data) = 'object'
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
    -- PDF Averages (2 blocks for G1, 1 block for G2A/G2B)
    ROUND(AVG(pre_pct) FILTER (WHERE modality = 'pdf')::numeric, 2) AS pdf_mean_pre_pct,
    ROUND(AVG(post_recall_pct) FILTER (WHERE modality = 'pdf')::numeric, 2) AS pdf_mean_post_recall_pct,
    ROUND(AVG(post_application_pct) FILTER (WHERE modality = 'pdf')::numeric, 2) AS pdf_mean_post_application_pct,
    ROUND(AVG(hake_gain) FILTER (WHERE modality = 'pdf')::numeric, 4) AS pdf_mean_hake_gain,
    ROUND(AVG(block_rtlx_mean) FILTER (WHERE modality = 'pdf')::numeric, 2) AS pdf_mean_rtlx,
    ROUND(AVG(ttfa_ms) FILTER (WHERE modality = 'pdf')::numeric, 0) AS pdf_mean_ttfa_ms,
    ROUND(AVG(active_study_ms) FILTER (WHERE modality = 'pdf')::numeric, 0) AS pdf_mean_active_study_ms,
    -- Mind-Map Averages (NULL for G1, 1 block for G2A/G2B)
    ROUND(AVG(pre_pct) FILTER (WHERE modality = 'mindmap')::numeric, 2) AS mindmap_mean_pre_pct,
    ROUND(AVG(post_recall_pct) FILTER (WHERE modality = 'mindmap')::numeric, 2) AS mindmap_mean_post_recall_pct,
    ROUND(AVG(post_application_pct) FILTER (WHERE modality = 'mindmap')::numeric, 2) AS mindmap_mean_post_application_pct,
    ROUND(AVG(hake_gain) FILTER (WHERE modality = 'mindmap')::numeric, 4) AS mindmap_mean_hake_gain,
    ROUND(AVG(block_rtlx_mean) FILTER (WHERE modality = 'mindmap')::numeric, 2) AS mindmap_mean_rtlx,
    ROUND(AVG(ttfa_ms) FILTER (WHERE modality = 'mindmap')::numeric, 0) AS mindmap_mean_ttfa_ms,
    ROUND(AVG(active_study_ms) FILTER (WHERE modality = 'mindmap')::numeric, 0) AS mindmap_mean_active_study_ms,
    -- Per-block flattened columns (2 blocks)
    MAX(topic_id) FILTER (WHERE block_key = 'block_1') AS block_1_topic,
    MAX(modality) FILTER (WHERE block_key = 'block_1') AS block_1_modality,
    MAX(post_recall_pct) FILTER (WHERE block_key = 'block_1') AS block_1_post_recall_pct,
    MAX(hake_gain) FILTER (WHERE block_key = 'block_1') AS block_1_hake_gain,
    ROUND(MAX(block_rtlx_mean) FILTER (WHERE block_key = 'block_1')::numeric, 2) AS block_1_rtlx,
    MAX(topic_id) FILTER (WHERE block_key = 'block_2') AS block_2_topic,
    MAX(modality) FILTER (WHERE block_key = 'block_2') AS block_2_modality,
    MAX(post_recall_pct) FILTER (WHERE block_key = 'block_2') AS block_2_post_recall_pct,
    MAX(hake_gain) FILTER (WHERE block_key = 'block_2') AS block_2_hake_gain,
    ROUND(MAX(block_rtlx_mean) FILTER (WHERE block_key = 'block_2')::numeric, 2) AS block_2_rtlx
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
  rs.completed_at,
  rs.created_at,
  rs.updated_at
FROM public.research_sessions rs
LEFT JOIN per_participant_agg agg
  ON agg.participant_id = rs.participant_id;

GRANT SELECT ON public.research_export_summary TO anon, authenticated;
