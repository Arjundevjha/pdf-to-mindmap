# Research Study Redesign: 2-Topic Control/Crossover & Self-Service Auth

**Date:** 2026-12-29  
**Scope:** `/research` evaluation mode (`frontend/src/data/researchTopics.ts`, `frontend/src/research/`, `frontend/src/components/research/`, `supabase/migrations/`)

---

## 1. Intent & Why

Running the original 4-topic, 4-group (`G1`–`G4`), 3-persona (`P1`–`P3`) study required too many balanced cells for a realistic secondary/JC recruitment size ($N \approx 16$) and put unnecessary logistical burden on the researcher to manually assign Participant IDs, groups, and personas before each session.

This redesign simplifies the experiment into a tighter **2-topic, 3-track (Control + Crossover), 2-persona** study with **self-service username + password sign-up/sign-in**, so:
1. Participants sign up themselves and immediately receive their assigned **group, persona, and instructions** with zero manual coordination.
2. Groups and personas stay automatically balanced across classroom sign-up bursts, making downstream statistical analysis clean.
3. Participants can close the browser and **sign back in hours or days later** (even on another device) to continue from their exact saved step.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **2 Topics (1 Humanities + 1 Science):** Keep existing O-Level **Social Studies (`H2`)** and O-Level **Physics (`S1`)** passages, mind-map graphs, and pre/post questions; remove `S2` (Math) and `H1` (Geography) from the active study.
- **3 Schedule Tracks (8 steps total, Steps 0–7):**
  - `G1` *(Control — All Static PDF)*: Block 1 Social Studies (PDF) → Block 2 Physics (PDF)
  - `G2A` *(Treatment — Crossover A)*: Block 1 Social Studies (PDF) → Block 2 Physics (Mind-Map)
  - `G2B` *(Treatment — Crossover B)*: Block 1 Physics (PDF) → Block 2 Social Studies (Mind-Map)
- **2 Personas:**
  - `CONTROL` — *Standard Student*: Study normally as yourself (no ADHD roleplay).
  - `ADHD` — *Unified ADHD Learner*: Synthesizes the three core ADHD executive-function traits (wall-of-text initiation friction, impulsive skimming, and working-memory overload) into one cohesive persona card.
- **Weighted Balanced Auto-Assignment (50% `G1` / 25% `G2A` / 25% `G2B`, split 50/50 across `CONTROL` / `ADHD`):**
  - Target cell weights across the 6 `(group, persona)` cells:
    - `('G1', 'CONTROL')`: weight 2 (25%)
    - `('G1', 'ADHD')`: weight 2 (25%)
    - `('G2A', 'CONTROL')`: weight 1 (12.5%)
    - `('G2A', 'ADHD')`: weight 1 (12.5%)
    - `('G2B', 'CONTROL')`: weight 1 (12.5%)
    - `('G2B', 'ADHD')`: weight 1 (12.5%)
  - Each new sign-up picks the cell minimizing `current_count / weight` (deterministic alternating tie-breaker), guaranteeing at $N=16$: 8 in `G1` (4 Control, 4 ADHD), 4 in `G2A` (2 Control, 2 ADHD), 4 in `G2B` (2 Control, 2 ADHD).
- **Username + Password Sign-Up / Sign-In:**
  - Step 0 has two clean tabs: **Sign Up** (new participant: username + password + confirm password) and **Sign In** (returning participant: username + password).
  - No manual Participant ID, group selector, or persona selector.
  - On Sign Up, the system auto-generates a sequential anonymized `participant_id` (`P01`, `P02`, ...), assigns `(group, persona)`, persists the session, and lands the participant directly on **Step 1 (Assigned Group, Persona & Study Instructions)**.
  - CSV exports remain keyed by anonymized `participant_id`, `counterbalance_group`, and `assigned_persona` (usernames and password hashes are excluded from exports).
- **Step 7 Conditional SUS:**
  - `G2A` and `G2B` complete the 10-item Mind-Map SUS + persona/modality reflection.
  - `G1` (all static PDF) skips the Mind-Map SUS (since they never use the Mind-Map) and completes the study reflection + completion screen; `sus_responses` and `sus_total_score` remain `null` for `G1`.

### Non-Goals
- Replacing the placeholder Social Studies (`H2`) or Physics (`S1`) passages, mind-map graphs, or assessment questions (kept as-is for now).
- Updating `paper/srp_paper.tex` in this change.
- Changing the main app's `/` authentication or mind-map generation pipeline.

### Anti-Goals
- Storing plaintext passwords or exposing password hashes to the client browser.
- Allowing concurrent classroom sign-ups to produce duplicate `participant_id` values or skewed group counts.
- Requiring email confirmation or external email addresses for student participants.

---

## 3. Constraints

- `/research` talks directly to Supabase from the frontend (via `@supabase/supabase-js`) with a `localStorage` fallback when offline.
- Existing Supabase tables (`research_sessions`, `research_events`) and view (`research_export_summary`) must be updated via a clean, forward Supabase migration.
- All frontend unit tests (`node --test`), TypeScript build (`npm run build`), ESLint, and backend unit tests must pass.

---

## 4. Approaches Considered

### Approach A — Supabase Postgres RPCs with `pgcrypto` *(Selected)*
- Add a new Supabase migration enabling `pgcrypto`, adding `username` (unique, lowercased) and `password_hash` to `research_sessions`, updating check constraints for `G1`/`G2A`/`G2B`, `CONTROL`/`ADHD`, `current_step` (`0..7`), `block_number` (`1..2`), and `topic_id` (`S1`, `H2`), and updating `research_export_summary` for 2 blocks.
- Provide two `SECURITY DEFINER` Postgres RPC functions:
  - `research_signup(p_username TEXT, p_password TEXT)`: acquires an advisory transaction lock (`pg_advisory_xact_lock`), validates username uniqueness & password length, computes the next `P01`/`P02` ID, selects the least-filled weighted `(group, persona)` cell, hashes password with `crypt(..., gen_salt('bf'))`, inserts the row, and returns the sanitized session record (without `password_hash`).
  - `research_signin(p_username TEXT, p_password TEXT)`: verifies `password_hash = crypt(p_password, password_hash)` and returns the sanitized session record.
- **Trade-offs:** Slightly more SQL in the migration, but keeps `/research` completely self-contained on Supabase, guarantees atomic concurrency-safe assignment during classroom sign-up bursts, and never leaks password hashes to the browser.

### Approach B — FastAPI Auth Endpoints (`backend/main.py`)
- Route sign-up/sign-in through FastAPI using Python password hashing and Supabase REST API calls.
- **Trade-offs:** Less SQL, but couples `/research` login to the FastAPI backend being live and lacks atomic DB locking for concurrent sign-ups without extra Postgres plumbing.

**Decision:** **Approach A** (selected by user).

---

## 5. Step-by-Step Participant Flow (Steps 0–7)

| Step | Phase | Description |
| :--- | :--- | :--- |
| 0 | `login` | Username + Password Sign Up (new) or Sign In (returning). Auto-assigns `participant_id`, `group`, and `persona` on Sign Up. |
| 1 | `briefing` | Shows assigned Participant ID, Group schedule summary, Persona card (`CONTROL` or `ADHD`), and study instructions with acknowledgment checkbox. |
| 2 | `pretest` | 4-MCQ baseline pre-test (2 Physics `S1` + 2 Social Studies `H2`). |
| 3 | `study` | Block 1 Study (Static PDF for all groups: `H2` for `G1`/`G2A`, `S1` for `G2B`). |
| 4 | `postblock` | Block 1 Micro NASA-TLX + 3 Recall MCQs + 2 Application short-answer questions. |
| 5 | `study` | Block 2 Study (`S1` PDF for `G1`, `S1` Mind-Map for `G2A`, `H2` Mind-Map for `G2B`). |
| 6 | `postblock` | Block 2 Micro NASA-TLX + 3 Recall MCQs + 2 Application short-answer questions. |
| 7 | `sus` | Final Survey & Completion: `G2A`/`G2B` complete 10-item Mind-Map SUS + reflection; `G1` completes reflection only. Includes admin CSV export. |

---

## 6. Left to the Builder

- Exact offline/local-cache fallback behavior in `researchApi.ts` when Supabase is unreachable (client-side SHA-256 hash + local weighted assignment).
- Exact copy and layout polish for the Unified `ADHD` and `CONTROL` persona cards, Step 0 Sign Up / Sign In tabs, and `G1` Step 7 reflection-only view.
- Updating `research_export_summary` and `buildExportSummaryRowsFromSessions` for 2 blocks (`b1_*`, `b2_*`) plus paired PDF/Mind-Map metrics (gracefully `null` for Mind-Map columns on `G1` rows).
- Updating and expanding unit tests in `frontend/src/research/researchUtils.test.ts` to cover the 8-step state machine, weighted auto-assignment algorithm, 2-topic pre-test grading, and `G1`/`G2A`/`G2B` export rows.
