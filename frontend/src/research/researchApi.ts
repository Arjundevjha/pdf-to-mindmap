import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { CounterbalanceGroup, PersonaId } from '../data/researchTopics';
import type {
  ResearchEventPayload,
  ResearchSessionRecord,
} from './researchTypes';
import {
  buildExportSummaryRowsFromSessions,
  normalizeParticipantId,
  rowsToCsv,
} from './researchUtils';

let cachedSupabaseClient: SupabaseClient | null = null;
let clientInitPromise: Promise<SupabaseClient | null> | null = null;

const LOCAL_CACHE_PREFIX = 'research_session_cache_v1_';
const ACTIVE_SESSION_KEY = 'research_active_participant_v1';

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isNonRetryableSupabaseError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: unknown }).code || '');
  // Do not retry deterministic Postgres constraint/permission/schema errors
  return (
    code.startsWith('22') ||
    code.startsWith('23') ||
    code === '42501' ||
    code === '42P01'
  );
}

async function withRetry<T>(
  operation: () => Promise<T>,
  attempts = 3,
  baseDelayMs = 350
): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (isNonRetryableSupabaseError(err) || i === attempts - 1) {
        throw err;
      }
      await sleep(baseDelayMs * Math.pow(2, i));
    }
  }
  throw lastError;
}

async function querySupabaseWithRetry<T>(
  operation: () => PromiseLike<{ data: T; error: { message: string; code?: string } | null }>,
  attempts = 3,
  baseDelayMs = 350
): Promise<T> {
  return withRetry(
    async () => {
      const { data, error } = await operation();
      if (error) {
        const err = new Error(error.message) as Error & { code?: string };
        err.code = error.code;
        throw err;
      }
      return data;
    },
    attempts,
    baseDelayMs
  );
}

export async function getResearchSupabaseClient(): Promise<SupabaseClient | null> {
  if (cachedSupabaseClient) return cachedSupabaseClient;
  if (clientInitPromise) return clientInitPromise;

  clientInitPromise = (async () => {
    try {
      // 1. Prefer direct VITE env vars if provided
      const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
      const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
      if (envUrl && envKey) {
        cachedSupabaseClient = createClient(envUrl, envKey);
        return cachedSupabaseClient;
      }

      // 2. Otherwise reuse the existing backend /api/auth/config endpoint
      const apiBaseUrl =
        import.meta.env.VITE_API_BASE_URL ||
        (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
          ? ''
          : 'http://localhost:8000');

      const response = await withRetry(
        async () => {
          const res = await fetch(`${apiBaseUrl}/api/auth/config`);
          if (!res.ok) throw new Error(`Config HTTP ${res.status}`);
          return res;
        },
        2,
        300
      );

      const config = await response.json();
      if (config?.supabaseUrl && config?.supabaseKey) {
        cachedSupabaseClient = createClient(config.supabaseUrl, config.supabaseKey);
        return cachedSupabaseClient;
      }
    } catch (err) {
      console.warn('[researchApi] Supabase initialization failed; using local cache fallback.', err);
    }
    return null;
  })();

  const client = await clientInitPromise;
  if (!client) {
    // Allow future retry if backend was temporarily unreachable
    clientInitPromise = null;
  }
  return client;
}

export function saveLocalSessionCache(session: ResearchSessionRecord): void {
  try {
    localStorage.setItem(
      `${LOCAL_CACHE_PREFIX}${session.participant_id}`,
      JSON.stringify(session)
    );
    localStorage.setItem(ACTIVE_SESSION_KEY, session.participant_id);
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalSessionCache(participantId: string): ResearchSessionRecord | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_CACHE_PREFIX}${normalizeParticipantId(participantId)}`);
    return raw ? (JSON.parse(raw) as ResearchSessionRecord) : null;
  } catch {
    return null;
  }
}

export function getLastActiveParticipantId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_SESSION_KEY);
  } catch {
    return null;
  }
}

export function clearLastActiveParticipantId(): void {
  try {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // ignore
  }
}

export interface ExistingParticipantPreview {
  exists: boolean;
  counterbalance_group?: CounterbalanceGroup;
  assigned_persona?: PersonaId;
  current_step?: number;
  has_access_code?: boolean;
}

export async function lookupExistingParticipant(
  rawParticipantId: string
): Promise<ExistingParticipantPreview> {
  const participantId = normalizeParticipantId(rawParticipantId);
  if (!participantId) return { exists: false };

  const client = await getResearchSupabaseClient();
  if (client) {
    try {
      const data = await querySupabaseWithRetry(() =>
        client
          .from('research_sessions')
          .select('participant_id, counterbalance_group, assigned_persona, current_step, access_code')
          .eq('participant_id', participantId)
          .maybeSingle()
      );
      if (data) {
        return {
          exists: true,
          counterbalance_group: data.counterbalance_group as CounterbalanceGroup,
          assigned_persona: data.assigned_persona as PersonaId,
          current_step: data.current_step as number,
          has_access_code: Boolean(data.access_code),
        };
      }
    } catch {
      // Fall through to local cache check
    }
  }

  const cached = loadLocalSessionCache(participantId);
  if (cached) {
    return {
      exists: true,
      counterbalance_group: cached.counterbalance_group,
      assigned_persona: cached.assigned_persona,
      current_step: cached.current_step,
      has_access_code: Boolean(cached.access_code),
    };
  }

  return { exists: false };
}

export interface LoginSessionParams {
  participantId: string;
  accessCode: string;
  counterbalanceGroup: CounterbalanceGroup;
  assignedPersona: PersonaId;
}

export interface LoginSessionResult {
  session: ResearchSessionRecord;
  resumed: boolean;
  syncedToCloud: boolean;
}

export async function loginOrResumeResearchSession(
  params: LoginSessionParams
): Promise<LoginSessionResult> {
  const participantId = normalizeParticipantId(params.participantId);
  const accessCode = params.accessCode.trim();

  if (!participantId) {
    throw new Error('Please enter a valid Participant ID (e.g., P01).');
  }

  const client = await getResearchSupabaseClient();
  if (client) {
    try {
      const existing = await querySupabaseWithRetry(() =>
        client
          .from('research_sessions')
          .select('*')
          .eq('participant_id', participantId)
          .maybeSingle()
      );

      if (existing) {
        const storedPin = (existing.access_code || '').trim();
        if (storedPin && storedPin !== accessCode) {
          throw new Error('Incorrect Access PIN for this Participant ID. Please check your 4-digit PIN.');
        }

        const resumedSession = existing as ResearchSessionRecord;
        // Advance from step 0 -> step 1 if they logged in before advancing
        const nextStep = resumedSession.current_step === 0 ? 1 : resumedSession.current_step;
        if (nextStep !== resumedSession.current_step) {
          const updated = await querySupabaseWithRetry(() =>
            client
              .from('research_sessions')
              .update({ current_step: nextStep })
              .eq('participant_id', participantId)
              .select('*')
              .single()
          );
          const finalSession = (updated as ResearchSessionRecord) || {
            ...resumedSession,
            current_step: nextStep,
          };
          saveLocalSessionCache(finalSession);
          return { session: finalSession, resumed: true, syncedToCloud: true };
        }

        saveLocalSessionCache(resumedSession);
        return { session: resumedSession, resumed: true, syncedToCloud: true };
      }

      // Create new session starting at step 1 (Persona Briefing)
      const newRecord: ResearchSessionRecord = {
        participant_id: participantId,
        access_code: accessCode || null,
        counterbalance_group: params.counterbalanceGroup,
        assigned_persona: params.assignedPersona,
        current_step: 1,
        pre_test_answers: {},
        block_results: {},
        sus_responses: null,
        sus_total_score: null,
        persona_reflection: {},
        completed_at: null,
      };

      const inserted = await querySupabaseWithRetry(() =>
        client
          .from('research_sessions')
          .insert(newRecord)
          .select('*')
          .single()
      );

      const saved = inserted as ResearchSessionRecord;
      saveLocalSessionCache(saved);
      return { session: saved, resumed: false, syncedToCloud: true };
    } catch (err) {
      // Re-throw explicit PIN errors immediately
      if (err instanceof Error && err.message.includes('Incorrect Access PIN')) {
        throw err;
      }
      console.warn('[researchApi] Cloud login failed; falling back to local cache:', err);
    }
  }

  // Offline / Local-only fallback
  const localExisting = loadLocalSessionCache(participantId);
  if (localExisting) {
    if (localExisting.access_code && localExisting.access_code !== accessCode) {
      throw new Error('Incorrect Access PIN for this Participant ID. Please check your 4-digit PIN.');
    }
    const resumed = {
      ...localExisting,
      current_step: localExisting.current_step === 0 ? 1 : localExisting.current_step,
    };
    saveLocalSessionCache(resumed);
    return { session: resumed, resumed: true, syncedToCloud: false };
  }

  const localNew: ResearchSessionRecord = {
    participant_id: participantId,
    access_code: accessCode || null,
    counterbalance_group: params.counterbalanceGroup,
    assigned_persona: params.assignedPersona,
    current_step: 1,
    pre_test_answers: {},
    block_results: {},
    sus_responses: null,
    sus_total_score: null,
    persona_reflection: {},
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  saveLocalSessionCache(localNew);
  return { session: localNew, resumed: false, syncedToCloud: false };
}

export async function updateResearchSession(
  currentSession: ResearchSessionRecord,
  patch: Partial<ResearchSessionRecord>
): Promise<{ session: ResearchSessionRecord; syncedToCloud: boolean }> {
  const merged: ResearchSessionRecord = {
    ...currentSession,
    ...patch,
    updated_at: new Date().toISOString(),
  };

  // Always save locally first so tab close never loses progress
  saveLocalSessionCache(merged);

  const client = await getResearchSupabaseClient();
  if (!client) {
    return { session: merged, syncedToCloud: false };
  }

  try {
    const data = await querySupabaseWithRetry(() =>
      client
        .from('research_sessions')
        .upsert(
          {
            participant_id: merged.participant_id,
            access_code: merged.access_code,
            counterbalance_group: merged.counterbalance_group,
            assigned_persona: merged.assigned_persona,
            current_step: merged.current_step,
            pre_test_answers: merged.pre_test_answers,
            block_results: merged.block_results,
            sus_responses: merged.sus_responses,
            sus_total_score: merged.sus_total_score,
            persona_reflection: merged.persona_reflection,
            completed_at: merged.completed_at,
          },
          { onConflict: 'participant_id' }
        )
        .select('*')
        .single()
    );

    const synced = (data as ResearchSessionRecord) || merged;
    saveLocalSessionCache(synced);
    return { session: synced, syncedToCloud: true };
  } catch (err) {
    console.warn('[researchApi] Failed to sync session update to Supabase:', err);
    return { session: merged, syncedToCloud: false };
  }
}

export async function logResearchEvent(payload: ResearchEventPayload): Promise<void> {
  const client = await getResearchSupabaseClient();
  if (!client) return;

  try {
    await withRetry(
      async () => {
        const { error } = await client.from('research_events').insert({
          participant_id: payload.participant_id,
          block_number: payload.block_number,
          topic_id: payload.topic_id,
          modality: payload.modality,
          event_type: payload.event_type,
          metadata: payload.metadata ?? {},
        });
        if (error) throw new Error(error.message);
      },
      2,
      400
    );
  } catch (err) {
    // Telemetry is non-blocking; never interrupt participant study flow
    console.warn('[researchApi] Failed to log telemetry event:', payload.event_type, err);
  }
}

export async function exportAllResearchDataCsv(): Promise<{
  csv: string;
  rowCount: number;
  source: 'view' | 'sessions' | 'local';
}> {
  const client = await getResearchSupabaseClient();

  if (client) {
    // 1. Prefer the PostgreSQL research_export_summary view
    try {
      const viewRows = await querySupabaseWithRetry(() =>
        client
          .from('research_export_summary')
          .select('*')
          .order('created_at', { ascending: true })
      );

      if (Array.isArray(viewRows) && viewRows.length > 0) {
        return {
          csv: rowsToCsv(viewRows as Array<Record<string, unknown>>),
          rowCount: viewRows.length,
          source: 'view',
        };
      }
    } catch {
      // Fallback to raw sessions query
    }

    // 2. Fallback to research_sessions + client-side aggregation
    try {
      const sessionRows = await querySupabaseWithRetry(() =>
        client
          .from('research_sessions')
          .select('*')
          .order('created_at', { ascending: true })
      );
      if (Array.isArray(sessionRows)) {
        const flattened = buildExportSummaryRowsFromSessions(
          sessionRows as ResearchSessionRecord[]
        );
        return {
          csv: rowsToCsv(flattened),
          rowCount: flattened.length,
          source: 'sessions',
        };
      }
    } catch {
      // Fallback to localStorage
    }
  }

  // 3. Local cache fallback (offline mode)
  const localSessions: ResearchSessionRecord[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(LOCAL_CACHE_PREFIX)) {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || '') as ResearchSessionRecord;
        if (parsed?.participant_id) localSessions.push(parsed);
      } catch {
        // ignore malformed entry
      }
    }
  }
  const flattened = buildExportSummaryRowsFromSessions(localSessions);
  return {
    csv: rowsToCsv(flattened),
    rowCount: flattened.length,
    source: 'local',
  };
}
