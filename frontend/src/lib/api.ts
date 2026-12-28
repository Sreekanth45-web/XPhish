import type {
  AlertItem,
  BatchResponse,
  BenchmarkData,
  ExplanationMethod,
  GlobalImportanceItem,
  LocalDataset,
  ModelInfo,
  ScanResult,
  TelemetrySummary,
  UserProfile,
} from '../types';

const TOKEN_KEY = 'xphish_token';
const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) detail = String(data.detail);
    } catch {
      // ignore json parse errors
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; model: string; features: number; threshold: number }>('/api/health'),
  getModelInfo: () => request<ModelInfo>('/api/model/info'),
  getGlobalImportance: () => request<{ features: GlobalImportanceItem[] }>('/api/model/global-importance'),
  analyzeUrl: (url: string, method: ExplanationMethod = 'exact_gnb') =>
    request<ScanResult>('/api/analyze', {
      method: 'POST',
      body: JSON.stringify({ url, method, save: true }),
    }),
  analyzeBatch: (urls: string[]) =>
    request<BatchResponse>('/api/analyze/batch', {
      method: 'POST',
      body: JSON.stringify({ urls, method: 'exact_gnb' }),
    }),
  listScans: (params?: { search?: string; label?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.label) qs.set('label', params.label);
    if (params?.limit) qs.set('limit', String(params.limit));
    const q = qs.toString();
    return request<{ scans: ScanResult[] }>(`/api/scans${q ? `?${q}` : ''}`);
  },
  deleteScan: (id: number) => request<{ deleted: boolean }>(`/api/scans/${id}`, { method: 'DELETE' }),
  getExportUrl: (params?: { search?: string; label?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.label) qs.set('label', params.label);
    const q = qs.toString();
    return `${API_BASE}/api/scans/export${q ? `?${q}` : ''}`;
  },
  getTelemetry: () => request<TelemetrySummary>('/api/dashboard/telemetry'),
  getBenchmarks: () => request<BenchmarkData>('/api/dashboard/benchmarks'),
  getDatasets: () => request<{ datasets: LocalDataset[] }>('/api/datasets'),
  getAlerts: () => request<{ alerts: AlertItem[]; unread_count: number }>('/api/alerts'),
  markAlertsRead: () => request<{ ok: boolean }>('/api/alerts/read', { method: 'POST' }),
  submitContact: (payload: {
    name: string;
    email: string;
    subject: string;
    category: string;
    message: string;
  }) =>
    request<{ submitted: boolean; ticket: { id: number; status: string } }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  register: (payload: { full_name: string; email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request<{ user: UserProfile }>('/api/auth/me'),
};
