# Research Study Redesign (2-Topic Control/Crossover & Self-Service Auth) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the `/research` evaluation mode into a 2-topic (Social Studies `H2` + Physics `S1`), 3-track (`G1` Control All-Static, `G2A`/`G2B` Crossover), 2-persona (`CONTROL` vs. `ADHD`), 8-step study with self-service username + password sign-up/sign-in and atomic weighted balanced auto-assignment.

**Architecture:** All participant authentication and balanced `(Group, Persona)` assignment run server-side inside Supabase via `pgcrypto` `SECURITY DEFINER` RPCs (`research_signup`, `research_signin`) guarded by an advisory transaction lock, keeping `/research` self-contained on Supabase with an offline `localStorage` fallback. The frontend state machine, data fixtures, utilities, and completion survey shrink cleanly from 12 steps (4 blocks) to 8 steps (2 blocks), with `G1` bypassing the Mind-Map SUS on Step 7.

**Tech Stack:** TypeScript, React 19, Vite, Node built-in test runner (`node --test`), Supabase PostgreSQL (`pgcrypto` RPCs + SQL views).

**Spec:** [2026-12-29-research-study-2topic-auth-design.md](file:///Users/abc/Desktop/Projects/pdf-to-mindmap/docs/superpowers/specs/2026-12-29-research-study-2topic-auth-design.md)

## Global Constraints

- Only 2 active topics: `S1` (Physics) and `H2` (Social Studies); keep existing passages, mind-map graphs, and questions unchanged.
- 3 schedule tracks: `G1` (`H2` PDF → `S1` PDF), `G2A` (`H2` PDF → `S1` Mind-Map), `G2B` (`S1` PDF → `H2` Mind-Map).
- 2 personas: `CONTROL` (Standard Student) and `ADHD` (Unified ADHD Learner).
- Weighted auto-assignment target: 50% `G1` / 25% `G2A` / 25% `G2B`, split 50/50 across `CONTROL` and `ADHD` (cell weights: `G1` = 2 per persona, `G2A` = 1 per persona, `G2B` = 1 per persona).
- 8 steps total (`0..7`). `G1` skips the 10-item Mind-Map SUS on Step 7 (`sus_responses = null`, `sus_total_score = null`).
- Never store plaintext passwords, never return `password_hash` to the client, and never include `username` or `password_hash` in CSV exports.
- Do not modify `paper/srp_paper.tex` or main `/` app auth in this change.

## Review Focus

1. **Case-insensitive / whitespace usernames:** Signing up as `"  Alice_01 "` and later signing in as `"alice_01"` must resolve to the same account, and duplicate sign-up with `"ALICE_01"` must be rejected cleanly.
2. **Weighted balance over 16+ sign-ups:** After 8 sign-ups, counts must be `G1=4 (2C/2A)`, `G2A=2 (1C/1A)`, `G2B=2 (1C/1A)`; after 16 sign-ups, `G1=8 (4C/4A)`, `G2A=4 (2C/2A)`, `G2B=4 (2C/2A)`.
3. **G1 (All-Static) CSV export & Step 7 submission:** `G1` has zero mind-map blocks and `sus_responses = null`; export rows must produce `null` (blank CSV cells, never `NaN`) for all `mindmap_mean_*` and `sus_total_score` columns.
4. **Cross-device / late resume at any step (1..7):** Signing in after completing Step 3 or Step 7 must restore the exact `current_step`, `pre_test_answers`, `block_results`, and `completed_at` without resetting progress.
5. **Invalid credentials & short passwords:** Usernames shorter than 3 chars, invalid characters, or passwords shorter than 4 chars must fail validation before hitting the network; wrong password on Sign In must return a generic invalid-credentials error.

---

### Task 1: Supabase Migration (`pgcrypto`, Auth RPCs, 2-Topic/3-Track Constraints & 2-Block View)

**Files:**
- Create: `supabase/migrations/20261229000000_update_research_study_2topic_auth.sql`

**Interfaces:**
- Produces SQL RPCs:
  - `public.research_signup(p_username TEXT, p_password TEXT) RETURNS JSONB` — returns sanitized `ResearchSessionRecord` (no `password_hash`) with `current_step = 1`, auto-assigned `participant_id` (`P01`, `P02`, ...), `counterbalance_group` (`G1`/`G2A`/`G2B`), and `assigned_persona` (`CONTROL`/`ADHD`). Raises `USERNAME_TAKEN` or `INVALID_CREDENTIALS` on error.
  - `public.research_signin(p_username TEXT, p_password TEXT) RETURNS JSONB` — verifies `crypt(p_password, password_hash)` and returns sanitized `ResearchSessionRecord` (advancing `current_step` from `0` to `1` if needed). Raises `INVALID_LOGIN` on mismatch.
- Produces updated view `public.research_export_summary` (2 blocks: `block_1_*`, `block_2_*`; no `username` or `password_hash`).

- [ ] **Step 1: Write `supabase/migrations/20261229000000_update_research_study_2topic_auth.sql`**

Include:
1. `CREATE EXTENSION IF NOT EXISTS pgcrypto;`
2. `ALTER TABLE public.research_sessions` adding `username TEXT` (with unique index on `LOWER(username)` where `username IS NOT NULL`) and `password_hash TEXT`.
3. Drop and recreate `CHECK` constraints on `research_sessions` (`counterbalance_group IN ('G1', 'G2A', 'G2B')`, `assigned_persona IN ('CONTROL', 'ADHD')`, `current_step >= 0 AND current_step <= 7`) and `research_events` (`block_number BETWEEN 1 AND 2`, `topic_id IN ('S1', 'H2')`).
4. `SECURITY DEFINER` function `public.research_signup(p_username TEXT, p_password TEXT) RETURNS JSONB`:
   - Normalize `v_username := LOWER(BTRIM(p_username))`, validate `v_username ~ '^[a-z0-9_.-]{3,32}$'` and `LENGTH(p_password) >= 4`.
   - Acquire `PERFORM pg_advisory_xact_lock(26007001);` to serialize concurrent classroom sign-ups.
   - Check uniqueness on `LOWER(username) = v_username`; raise exception `'USERNAME_TAKEN'` if exists.
   - Generate next sequential ID: `v_next_num := COALESCE(MAX(SUBSTRING(participant_id FROM '^P([0-9]+)$')::INTEGER), 0) + 1`, formatted as `'P' || LPAD(v_next_num::TEXT, 2, '0')`.
   - Select `(counterbalance_group, assigned_persona)` minimizing `cell_count::NUMERIC / weight` across the 6 cells with deterministic tie-breaker order:
     1. `('G1', 'CONTROL', 2, 1)`
     2. `('G2A', 'ADHD', 1, 2)`
     3. `('G1', 'ADHD', 2, 3)`
     4. `('G2B', 'CONTROL', 1, 4)`
     5. `('G2A', 'CONTROL', 1, 5)`
     6. `('G2B', 'ADHD', 1, 6)`
   - Insert row with `password_hash := crypt(p_password, gen_salt('bf'))`, `current_step := 1`, and return `to_jsonb(row) - 'password_hash'`.
5. `SECURITY DEFINER` function `public.research_signin(p_username TEXT, p_password TEXT) RETURNS JSONB`:
   - Lookup by `LOWER(username) = LOWER(BTRIM(p_username))`, verify `password_hash IS NOT NULL AND password_hash = crypt(p_password, password_hash)`, advance `current_step` from `0` to `1` if needed, return `to_jsonb(row) - 'password_hash'`.
6. `GRANT EXECUTE ON FUNCTION public.research_signup(TEXT, TEXT) TO anon, authenticated;` and same for `research_signin`.
7. `CREATE OR REPLACE VIEW public.research_export_summary WITH (security_invoker = true)` updated to 2 blocks (`block_1`, `block_2`), excluding `username` and `password_hash`.

- [ ] **Step 2: Sanity-check SQL syntax and inspect migration file**

Verify balanced quotes, `$$` blocks, constraint names, and column references against `supabase/migrations/20260420000000_create_research_study_tables.sql`.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20261229000000_update_research_study_2topic_auth.sql
git commit -m "feat(research): add 2-topic auth migration with pgcrypto RPCs and balanced assignment"
```

---

### Task 2: Research Topics, Personas, Schedule Matrix & Types

**Files:**
- Modify: `frontend/src/data/researchTopics.ts`
- Modify: `frontend/src/research/researchTypes.ts`

**Interfaces:**
- Produces in `frontend/src/data/researchTopics.ts`:
  - `export type TopicId = 'S1' | 'H2';`
  - `export type CounterbalanceGroup = 'G1' | 'G2A' | 'G2B';`
  - `export type PersonaId = 'CONTROL' | 'ADHD';`
  - `export interface BlockScheduleItem { blockNumber: 1 | 2; topicId: TopicId; modality: Modality; }`
  - `export const COUNTERBALANCE_MATRIX: Record<CounterbalanceGroup, BlockScheduleItem[]>`
  - `export const RESEARCH_PERSONAS: Record<PersonaId, ResearchPersonaProfile>`
  - `export const RESEARCH_TOPICS: Record<TopicId, ResearchTopic>` (keeps `S1` Physics and `H2` Social Studies intact; removes `S2` and `H1`)
  - `export const ALL_PRETEST_QUESTIONS: ResearchMcqQuestion[]` (4 MCQs: 2 `S1` + 2 `H2`)
- Produces in `frontend/src/research/researchTypes.ts`:
  - `ResearchSessionRecord` with optional `username?: string | null` (never `password_hash`).

- [ ] **Step 1: Update `frontend/src/data/researchTopics.ts`**

- Narrow `TopicId`, `CounterbalanceGroup`, `PersonaId`, and `BlockScheduleItem.blockNumber` to `1 | 2`.
- Replace `COUNTERBALANCE_MATRIX`:
  - `G1`: `[{ blockNumber: 1, topicId: 'H2', modality: 'pdf' }, { blockNumber: 2, topicId: 'S1', modality: 'pdf' }]`
  - `G2A`: `[{ blockNumber: 1, topicId: 'H2', modality: 'pdf' }, { blockNumber: 2, topicId: 'S1', modality: 'mindmap' }]`
  - `G2B`: `[{ blockNumber: 1, topicId: 'S1', modality: 'pdf' }, { blockNumber: 2, topicId: 'H2', modality: 'mindmap' }]`
- Replace `RESEARCH_PERSONAS` with `CONTROL` (Standard Student — study normally as yourself, no ADHD roleplay) and `ADHD` (Unified ADHD Learner — combines wall-of-text initiation friction, impulsive skimming, and working-memory overload).
- Remove `S2` and `H1` entries from `RESEARCH_TOPICS` and update `ALL_PRETEST_QUESTIONS` to aggregate `['S1', 'H2']`.

- [ ] **Step 2: Update `frontend/src/research/researchTypes.ts`**

Add `username?: string | null;` to `ResearchSessionRecord`.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/data/researchTopics.ts frontend/src/research/researchTypes.ts
git commit -m "feat(research): narrow topics to S1/H2, add G1/G2A/G2B tracks and CONTROL/ADHD personas"
```

---

### Task 3: Research Utilities, Weighted Assignment & Unit Tests (TDD)

**Files:**
- Modify: `frontend/src/research/researchUtils.ts`
- Modify: `frontend/src/research/researchUtils.test.ts`

**Interfaces:**
- Consumes: `COUNTERBALANCE_MATRIX`, `CounterbalanceGroup`, `PersonaId`, `TopicId` from `../data/researchTopics.ts`.
- Produces in `frontend/src/research/researchUtils.ts`:
  - `export const TOTAL_RESEARCH_STEPS = 7;`
  - `export function getStepMetadata(step: number, group?: CounterbalanceGroup): StepMetadata` (clamped `0..7`, `blockNumber?: 1 | 2`)
  - `export function normalizeUsername(raw: string): string`
  - `export function validateCredentials(username: string, password: string): string | null`
  - `export function pickBalancedAssignment(existing: Array<{ counterbalance_group: CounterbalanceGroup; assigned_persona: PersonaId }>): { counterbalance_group: CounterbalanceGroup; assigned_persona: PersonaId }`
  - `export function groupUsesMindmap(group: CounterbalanceGroup): boolean`
  - Updated `buildPreTestPayload` (`['S1', 'H2']`) and `buildExportSummaryRowsFromSessions` (`block_1`, `block_2` only).

- [ ] **Step 1: Update `frontend/src/research/researchUtils.test.ts` with failing tests**

Cover:
- `getStepMetadata` across `0..7` for `G1`, `G2A`, `G2B` (including clamping `< 0` and `> 7`, and verifying Step 5 is `Static PDF` for `G1` vs `Mind Map` for `G2A`/`G2B`).
- `normalizeUsername` and `validateCredentials` (whitespace/case normalization, `< 3` char username rejection, invalid character rejection, `< 4` char password rejection).
- `pickBalancedAssignment` over 8 and 16 sequential sign-ups: asserts exact distribution `G1=8 (4 CONTROL, 4 ADHD)`, `G2A=4 (2 CONTROL, 2 ADHD)`, `G2B=4 (2 CONTROL, 2 ADHD)`.
- `groupUsesMindmap`: `false` for `G1`, `true` for `G2A` and `G2B`.
- `buildPreTestPayload` for 2-topic (`S1`, `H2`) 4-MCQ set.
- `buildExportSummaryRowsFromSessions` for both a `G1` (all-PDF, `sus_responses: null` → all `mindmap_mean_*` and `sus_total_score` are `null`, no `NaN`) and a `G2A` participant, confirming only `block_1_*` and `block_2_*` columns and no `username` column.
- Existing `computeSusScore`, `computeMicroTlxMean`, `computeHakeGain`, `simplifyTextDeterministically`, `rowsToCsv` tests preserved.

- [ ] **Step 2: Run tests to confirm failure**

Run: `cd frontend && node --test src/research/researchUtils.test.ts`
Expected: FAIL (missing exports / updated step counts).

- [ ] **Step 3: Implement updates in `frontend/src/research/researchUtils.ts`**

Implement `TOTAL_RESEARCH_STEPS`, `getStepMetadata` (`0..7`), `normalizeUsername`, `validateCredentials`, `pickBalancedAssignment` (matching SQL tie-breaker order and weights exactly), `groupUsesMindmap`, 2-topic `buildPreTestPayload`, and 2-block `buildExportSummaryRowsFromSessions`.

- [ ] **Step 4: Run tests to verify all pass**

Run: `cd frontend && node --test src/research/researchUtils.test.ts`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/research/researchUtils.ts frontend/src/research/researchUtils.test.ts
git commit -m "feat(research): update utilities for 8-step flow, weighted assignment, and 2-block export"
```

---

### Task 4: Self-Service Auth API Layer (`researchApi.ts`)

**Files:**
- Modify: `frontend/src/research/researchApi.ts`

**Interfaces:**
- Consumes: `normalizeUsername`, `validateCredentials`, `pickBalancedAssignment`, `buildExportSummaryRowsFromSessions`, `rowsToCsv` from `./researchUtils`.
- Produces in `frontend/src/research/researchApi.ts`:
  - `export interface AuthSessionResult { session: ResearchSessionRecord; resumed: boolean; syncedToCloud: boolean; }`
  - `export async function signUpResearchParticipant(username: string, password: string): Promise<AuthSessionResult>`
  - `export async function signInResearchParticipant(username: string, password: string): Promise<AuthSessionResult>`
  - `export async function updateResearchSession(currentSession: ResearchSessionRecord, patch: Partial<ResearchSessionRecord>): Promise<{ session: ResearchSessionRecord; syncedToCloud: boolean }>` (updates progress columns only via `.update(...)` on `participant_id` so `username`/`password_hash` are never overwritten or exposed).

- [ ] **Step 1: Implement `signUpResearchParticipant`, `signInResearchParticipant`, and update `updateResearchSession` in `frontend/src/research/researchApi.ts`**

- Remove `lookupExistingParticipant` and `loginOrResumeResearchSession`.
- `signUpResearchParticipant`:
  - Validate with `validateCredentials(username, password)`.
  - Call `client.rpc('research_signup', { p_username: normalized, p_password: password })` when Supabase is available.
  - Surface clear user-facing errors for `USERNAME_TAKEN` ("That username is already taken — try another or switch to Sign In.") and `INVALID_CREDENTIALS`.
  - Offline fallback: hash password with Web Crypto `SHA-256` (scoped to local cache), check local username map, compute next `P01`/`P02` ID and `pickBalancedAssignment` from local sessions, save locally.
- `signInResearchParticipant`:
  - Validate non-empty username/password.
  - Call `client.rpc('research_signin', { p_username: normalized, p_password: password })` when Supabase is available.
  - Surface clear generic error on `INVALID_LOGIN` ("Invalid username or password.").
  - Offline fallback: check local username map + SHA-256 hash and resume exact `current_step`.
- `updateResearchSession`:
  - Use `.update({ current_step, pre_test_answers, block_results, sus_responses, sus_total_score, persona_reflection, completed_at }).eq('participant_id', merged.participant_id)` and `.select('participant_id, username, access_code, counterbalance_group, assigned_persona, current_step, pre_test_answers, block_results, sus_responses, sus_total_score, persona_reflection, completed_at, created_at, updated_at').single()` so `password_hash` is never fetched or clobbered.

- [ ] **Step 2: Run typecheck on research module**

Run: `cd frontend && npx tsc --noEmit` (may still have errors in `ResearchPage.tsx`/`SusCompletionView.tsx` until Task 5 — verify zero errors in `researchApi.ts`).

- [ ] **Step 3: Commit**

```bash
git add frontend/src/research/researchApi.ts
git commit -m "feat(research): replace manual login with username/password RPC auth and local fallback"
```

---

### Task 5: Research UI Updates (`ResearchPage.tsx`, `SusCompletionView.tsx`) & Full Verification

**Files:**
- Modify: `frontend/src/components/research/ResearchPage.tsx`
- Modify: `frontend/src/components/research/SusCompletionView.tsx`

**Interfaces:**
- Consumes: `signUpResearchParticipant`, `signInResearchParticipant`, `updateResearchSession` from `../../research/researchApi`; `TOTAL_RESEARCH_STEPS`, `groupUsesMindmap`, `getStepMetadata` from `../../research/researchUtils`.

- [ ] **Step 1: Update `frontend/src/components/research/ResearchPage.tsx`**

- Step 0: Replace Participant ID / PIN / Group / Persona form with **Sign Up** and **Sign In** tabs:
  - Sign Up: Username, Password, Confirm Password → calls `signUpResearchParticipant`, lands immediately on Step 1.
  - Sign In: Username, Password → calls `signInResearchParticipant`, resumes at exact saved `current_step` (`1..7`) with toast showing step progress.
- Step 1 (Assigned Group, Persona & Instructions):
  - Display auto-assigned Participant ID (`session.participant_id`), Track badge (`Group 1 — Control (Static PDF)` vs. `Group 2A/2B — Crossover`), 2-block schedule preview (Block 1 and Block 2 topics & modalities), Persona card (`CONTROL` or `ADHD` with triggers/guidelines), and clear study instructions + acknowledgment checkbox.
- Header & progress bar:
  - Replace all hardcoded `11` / `12` step references with `TOTAL_RESEARCH_STEPS` (`7`, i.e., `Step X of 7` after login).
  - Step 2 Pre-Test: displays the 4 MCQs (`ALL_PRETEST_QUESTIONS`).
  - Steps 3–6: Block 1 (`3`/`4`) and Block 2 (`5`/`6`) study + post-block assessment.
  - Step 7: Renders `<SusCompletionView />`.
  - Allow `onSubmitSus` to accept `sus_responses: number[] | null` and `sus_total_score: number | null` (for `G1`).

- [ ] **Step 2: Update `frontend/src/components/research/SusCompletionView.tsx`**

- Check `const usesMindmap = groupUsesMindmap(session.counterbalance_group);`.
- When `usesMindmap` is `true` (`G2A`/`G2B`): render the 10-item Mind-Map SUS + persona-fit rating + modality preference + open feedback (unchanged behavior).
- When `usesMindmap` is `false` (`G1`): hide the 10-item Mind-Map SUS and modality preference selector; render only the Study/Persona Reflection (persona-fit rating + open feedback) and submit `{ sus_responses: null, sus_total_score: null, persona_reflection, completed_at }`.
- On the Completed summary card: show `N/A (Control — Static PDF)` for SUS when `session.sus_total_score === null`.
- Keep Admin CSV Export panel unchanged.

- [ ] **Step 3: Run full verification suite**

Run:
```bash
cd frontend && node --test src/research/researchUtils.test.ts && npm run build && npx eslint src/AppRouter.tsx src/data/researchTopics.ts src/research/ src/components/research/
cd ../backend && python3 -m unittest test_graph_generation.py
```
Expected: All frontend unit tests pass, `tsc -b && vite build` succeeds with 0 errors, ESLint reports 0 errors/0 warnings, backend unit tests pass.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/research/ResearchPage.tsx frontend/src/components/research/SusCompletionView.tsx
git commit -m "feat(research): update ResearchPage and SusCompletionView for 8-step flow and self-service auth"
```
