import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ResearchEventPayload,
  ResearchSessionRecord,
} from './researchTypes';
import {
  buildExportSummaryRowsFromSessions,
  normalizeParticipantId,
  normalizeUsername,
  pickBalancedAssignment,
  rowsToCsv,
  validateCredentials,
} from './researchUtils';

let cachedSupabaseClient: SupabaseClient | null = null;
let clientInitPromise: Promise<SupabaseClient | null> | null = null;

const LOCAL_CACHE_PREFIX = 'research_session_cache_v2_';
const LOCAL_AUTH_PREFIX = 'research_local_auth_v2_';
const ACTIVE_SESSION_KEY = 'research_active_participant_v2';

const SESSION_SELECT_COLUMNS =
  'participant_id, counterbalance_group, assigned_persona, current_step, pre_test_answers, block_results, sus_responses, sus_total_score, persona_reflection, completed_at, created_at, updated_at';

interface LocalAuthEntry {
  participant_id: string;
  salt: string;
  hash: string;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isNonRetryableSupabaseError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: unknown }).code || '');
  // Do not retry deterministic Postgres constraint/auth/permission/schema/RPC errors
  return (
    code.startsWith('22') ||
    code.startsWith('23') ||
    code === '28000' ||
    code === '42501' ||
    code === '42883' ||
    code === '42P01' ||
    code === 'PGRST202'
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

async function hashLocalPassword(salt: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateLocalSalt(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function getResearchSupabaseClient(): Promise<SupabaseClient | null> {
  if (cachedSupabaseClient) return cachedSupabaseClient;
  if (clientInitPromise) return clientInitPromise;

  clientInitPromise = (async () => {
    try {
      const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
      const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
      if (envUrl && envKey) {
        cachedSupabaseClient = createClient(envUrl, envKey);
        return cachedSupabaseClient;
      }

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

function getAllLocalSessions(): ResearchSessionRecord[] {
  const sessions: ResearchSessionRecord[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(LOCAL_CACHE_PREFIX)) {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || '') as ResearchSessionRecord;
        if (parsed?.participant_id) sessions.push(parsed);
      } catch {
        // ignore malformed entry
      }
    }
  }
  return sessions;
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

export interface AuthSessionResult {
  session: ResearchSessionRecord;
  resumed: boolean;
  syncedToCloud: boolean;
}

function extractAuthErrorMessage(err: unknown, fallback: string): string | null {
  if (!(err instanceof Error)) return null;
  const code = String((err as Error & { code?: string }).code || '');
  const msg = err.message || '';
  if (code === '23505' || msg.includes('USERNAME_TAKEN')) {
    return 'That username is already taken. Try another username or switch to Sign In.';
  }
  if (code === '28000' || msg.includes('INVALID_LOGIN')) {
    return 'Invalid username or password.';
  }
  if (msg.includes('INVALID_SESSION')) {
    return 'Your session expired or was signed in on another device. Please sign in again.';
  }
  if (code === '22023' || msg.includes('INVALID_USERNAME') || msg.includes('INVALID_PASSWORD')) {
    return msg.replace(/^INVALID_(USERNAME|PASSWORD):\s*/i, '') || fallback;
  }
  if (code === 'PGRST202' || code === '42883') {
    return 'Study database migration has not been applied yet. Please contact the researcher.';
  }
  return null;
}

export async function signUpResearchParticipant(
  rawUsername: string,
  password: string
): Promise<AuthSessionResult> {
  const validationError = validateCredentials(rawUsername, password);
  if (validationError) {
    throw new Error(validationError);
  }

  const username = normalizeUsername(rawUsername);
  const client = await getResearchSupabaseClient();

  if (client) {
    try {
      const data = await querySupabaseWithRetry(() =>
        client.rpc('research_signup', {
          p_username: username,
          p_password: password,
        })
      );

      if (data && typeof data === 'object') {
        const session = data as ResearchSessionRecord;
        saveLocalSessionCache(session);
        return { session, resumed: false, syncedToCloud: true };
      }
      throw new Error('Unexpected empty response from study server.');
    } catch (err) {
      const explicitError = extractAuthErrorMessage(err, 'Unable to create account.');
      if (explicitError) {
        throw new Error(explicitError, { cause: err });
      }
      throw new Error(
        'Unable to reach the study database right now. Please check your connection and try again.',
        { cause: err }
      );
    }
  }

  // Offline / Unconfigured local-only fallback (prefixed LOCAL- so it can never collide with cloud P01)
  if (!globalThis.crypto?.subtle) {
    throw new Error('Offline sign-up requires a secure context (HTTPS or localhost).');
  }
  const existingAuth = localStorage.getItem(`${LOCAL_AUTH_PREFIX}${username}`);
  if (existingAuth) {
    throw new Error('That username is already taken. Try another username or switch to Sign In.');
  }

  const localSessions = getAllLocalSessions();
  let maxNum = 0;
  for (const s of localSessions) {
    const match = /^LOCAL-(\d+)$/.exec(s.participant_id);
    if (match) {
      maxNum = Math.max(maxNum, Number.parseInt(match[1], 10));
    }
  }
  const participantId = `LOCAL-${String(maxNum + 1).padStart(2, '0')}`;
  const assignment = pickBalancedAssignment(localSessions);
  const salt = generateLocalSalt();
  const hash = await hashLocalPassword(salt, password);

  const localSession: ResearchSessionRecord = {
    participant_id: participantId,
    local_only: true,
    access_code: null,
    counterbalance_group: assignment.counterbalance_group,
    assigned_persona: assignment.assigned_persona,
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

  try {
    const authEntry: LocalAuthEntry = { participant_id: participantId, salt, hash };
    localStorage.setItem(`${LOCAL_AUTH_PREFIX}${username}`, JSON.stringify(authEntry));
  } catch {
    // ignore storage quota errors
  }

  saveLocalSessionCache(localSession);
  return { session: localSession, resumed: false, syncedToCloud: false };
}

export async function signInResearchParticipant(
  rawUsername: string,
  password: string
): Promise<AuthSessionResult> {
  const username = normalizeUsername(rawUsername);
  if (!username || !password) {
    throw new Error('Please enter both your username and password.');
  }

  const client = await getResearchSupabaseClient();
  if (client) {
    try {
      const data = await querySupabaseWithRetry(() =>
        client.rpc('research_signin', {
          p_username: username,
          p_password: password,
        })
      );

      if (data && typeof data === 'object') {
        const session = data as ResearchSessionRecord;
        saveLocalSessionCache(session);
        return { session, resumed: true, syncedToCloud: true };
      }
      throw new Error('Invalid username or password.');
    } catch (err) {
      const explicitError = extractAuthErrorMessage(err, 'Invalid username or password.');
      if (explicitError) {
        throw new Error(explicitError, { cause: err });
      }
      throw new Error(
        'Unable to reach the study database right now. Please check your connection and try again.',
        { cause: err }
      );
    }
  }

  // Offline / Unconfigured local-only fallback
  if (!globalThis.crypto?.subtle) {
    throw new Error('Offline sign-in requires a secure context (HTTPS or localhost).');
  }
  const rawAuth = localStorage.getItem(`${LOCAL_AUTH_PREFIX}${username}`);
  if (!rawAuth) {
    throw new Error('Invalid username or password.');
  }

  try {
    const authEntry = JSON.parse(rawAuth) as LocalAuthEntry;
    const candidateHash = await hashLocalPassword(authEntry.salt, password);
    if (candidateHash !== authEntry.hash) {
      throw new Error('Invalid username or password.');
    }

    const cached = loadLocalSessionCache(authEntry.participant_id);
    if (!cached) {
      throw new Error('Session data not found on this device. Please connect to the internet to resume.');
    }

    const resumed: ResearchSessionRecord = {
      ...cached,
      current_step: cached.current_step === 0 ? 1 : cached.current_step,
    };
    saveLocalSessionCache(resumed);
    return { session: resumed, resumed: true, syncedToCloud: false };
  } catch (err) {
    if (err instanceof Error) throw err;
    throw new Error('Invalid username or password.', { cause: err });
  }
}

export async function refreshResearchSession(
  currentSession: ResearchSessionRecord
): Promise<{ session: ResearchSessionRecord; syncedToCloud: boolean; expired?: boolean }> {
  if (currentSession.local_only || !currentSession.session_token) {
    return { session: currentSession, syncedToCloud: false };
  }

  const client = await getResearchSupabaseClient();
  if (!client) {
    return { session: currentSession, syncedToCloud: false };
  }

  try {
    const data = await querySupabaseWithRetry(() =>
      client.rpc('research_get_session', {
        p_session_token: currentSession.session_token,
      })
    );
    if (data && typeof data === 'object') {
      const cloudSession = data as ResearchSessionRecord;
      saveLocalSessionCache(cloudSession);
      return { session: cloudSession, syncedToCloud: true };
    }
  } catch (err) {
    const code = String((err as { code?: unknown })?.code || '');
    if (code === '28000' || (err instanceof Error && err.message.includes('INVALID_SESSION'))) {
      return { session: currentSession, syncedToCloud: false, expired: true };
    }
    console.warn('[researchApi] Failed to refresh session from Supabase:', err);
  }
  return { session: currentSession, syncedToCloud: false };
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

  if (merged.local_only || !merged.session_token) {
    return { session: merged, syncedToCloud: false };
  }

  const client = await getResearchSupabaseClient();
  if (!client) {
    return { session: merged, syncedToCloud: false };
  }

  try {
    const data = await querySupabaseWithRetry(() =>
      client.rpc('research_update_session', {
        p_session_token: merged.session_token,
        p_patch: {
          current_step: merged.current_step,
          pre_test_answers: merged.pre_test_answers,
          block_results: merged.block_results,
          sus_responses: merged.sus_responses,
          persona_reflection: merged.persona_reflection,
          completed_at: merged.completed_at,
        },
      })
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
          .select(SESSION_SELECT_COLUMNS)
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
  const flattened = buildExportSummaryRowsFromSessions(getAllLocalSessions());
  return {
    csv: rowsToCsv(flattened),
    rowCount: flattened.length,
    source: 'local',
  };
}
