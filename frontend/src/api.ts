import type {
  AdvisorChatResponse,
  AuthResponse,
  ChatMessage,
  ChatSession,
  CropDiaryEntry,
  DiaryEventType,
  ExtensionSummaryResponse,
  Farmer,
  FollowUpTask,
  HealthStatus,
  Language,
  MemoryInspectResponse,
  Plot,
  WeatherResponse,
} from './types';

const TOKEN_KEY = 'krishisathi_access_token';
const ROLE_KEY = 'krishisathi_role';
const API_BASE_OVERRIDE_KEY = 'krishisathi_api_base_url';

export function getApiBaseUrl(): string {
  const override = (localStorage.getItem(API_BASE_OVERRIDE_KEY) || '').trim();
  if (override) {
    return override.replace(/\/+$/, '');
  }
  const envBase = (import.meta.env.VITE_API_BASE_URL || '').trim();
  return envBase.replace(/\/+$/, '');
}

export function setApiBaseUrlOverride(url: string): void {
  const clean = url.trim().replace(/\/+$/, '');
  if (clean) {
    localStorage.setItem(API_BASE_OVERRIDE_KEY, clean);
  } else {
    localStorage.removeItem(API_BASE_OVERRIDE_KEY);
  }
}

export function buildApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredRole(): 'farmer' | 'extension_worker' | null {
  const val = localStorage.getItem(ROLE_KEY);
  return val === 'farmer' || val === 'extension_worker' ? val : null;
}

export function saveAuthSession(token: string, role: 'farmer' | 'extension_worker'): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(ROLE_KEY, role);
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(buildApiUrl(path), { ...init, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      detail = errBody.detail || detail;
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => request<HealthStatus>('/api/health'),
  listDemoFarmers: () => request<Farmer[]>('/api/demo/farmers'),
  demoLogin: (payload: { farmer_id?: string; role?: 'farmer' | 'extension_worker' }) =>
    request<AuthResponse>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  registerFarmer: (payload: {
    farmer_id: string;
    display_name: string;
    village: string;
    district: string;
    preferred_language: Language;
    memory_consent: boolean;
  }) =>
    request<AuthResponse>('/api/farmers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => request<Farmer>('/api/farmers/me'),
  updateMe: (payload: Partial<Pick<Farmer, 'display_name' | 'village' | 'district' | 'preferred_language' | 'memory_consent'>>) =>
    request<Farmer>('/api/farmers/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listPlots: () => request<Plot[]>('/api/plots'),
  createPlot: (payload: {
    plot_id?: string;
    name: string;
    area_bigha: number;
    soil_type: string;
    village_location: string;
    current_crop: string;
    crop_variety: string;
    sowing_date: string;
    expected_harvest_date: string;
    irrigation_method: string;
  }) =>
    request<Plot>('/api/plots', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePlot: (plotId: string, payload: Partial<Omit<Plot, 'id' | 'farmer_id' | 'created_at' | 'updated_at'>>) =>
    request<Plot>(`/api/plots/${encodeURIComponent(plotId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deletePlot: (plotId: string) =>
    request<{ ok: boolean }>(`/api/plots/${encodeURIComponent(plotId)}`, {
      method: 'DELETE',
    }),

  listChatSessions: () => request<ChatSession[]>('/api/advisor/sessions'),
  createFreshSession: (payload: { title?: string; demo_stage?: number }) =>
    request<ChatSession>('/api/advisor/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getSessionMessages: (sessionId: string) =>
    request<ChatMessage[]>(`/api/advisor/sessions/${encodeURIComponent(sessionId)}/messages`),
  chat: (payload: {
    message: string;
    session_id?: string;
    plot_id?: string;
    language?: Language;
    demo_stage?: number;
  }) =>
    request<AdvisorChatResponse>('/api/advisor/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  inspectMemory: (query?: string) =>
    request<MemoryInspectResponse>(
      `/api/memory${query ? `?query=${encodeURIComponent(query)}` : ''}`
    ),
  correctMemory: (memory_id: number, corrected_text: string) =>
    request<{ ok: boolean; mode: string; memory_id: number; corrected_text: string; detail: string }>(
      '/api/memory/correct',
      {
        method: 'POST',
        body: JSON.stringify({ memory_id, corrected_text }),
      }
    ),
  forgetMemory: () =>
    request<{ ok: boolean; space: string; mode: string; erased_local_records: number; message: string }>(
      '/api/memory',
      { method: 'DELETE' }
    ),
  resetDemoState: () => request<{ ok: boolean; message: string }>('/api/demo/reset', { method: 'POST' }),

  listDiary: (eventType?: string, plotId?: string) => {
    const params = new URLSearchParams();
    if (eventType) params.set('event_type', eventType);
    if (plotId) params.set('plot_id', plotId);
    const qs = params.toString();
    return request<CropDiaryEntry[]>(`/api/crop-diary${qs ? `?${qs}` : ''}`);
  },
  addDiaryEntry: (payload: {
    plot_id?: string | null;
    event_date: string;
    event_type: DiaryEventType;
    description: string;
    outcome_status?: string;
  }) =>
    request<CropDiaryEntry>('/api/crop-diary', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getWeather: (simulateFailure = false) =>
    request<WeatherResponse>(`/api/weather${simulateFailure ? '?simulate_failure=true' : ''}`),

  listFollowups: (status?: 'pending' | 'completed') =>
    request<FollowUpTask[]>(`/api/followups${status ? `?status=${status}` : ''}`),
  createFollowup: (payload: { plot_id?: string | null; title: string; description: string; due_date: string }) =>
    request<FollowUpTask>('/api/followups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateFollowup: (id: number, status: 'pending' | 'completed') =>
    request<FollowUpTask>(`/api/followups/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getExtensionSummary: () => request<ExtensionSummaryResponse>('/api/extension/summary'),
};
