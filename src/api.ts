import type {
  AuditResult,
  QcoUpdateItem,
  StandardItem,
  User,
} from './types';

let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  signup(payload: { name: string; email: string; password: string; confirmPassword: string }) {
    return apiFetch<{ token: string; user: User }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return apiFetch<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  guestLogin() {
    return apiFetch<{ token: string; user: User }>('/api/auth/guest', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  logout() {
    return apiFetch<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  forgotPassword(email: string) {
    return apiFetch<{ ok: boolean; message: string; resetToken: string; expiresAt: string }>(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    );
  },

  resetPassword(payload: { resetToken: string; newPassword: string; confirmPassword: string }) {
    return apiFetch<{ ok: boolean; message: string; token: string; user: User }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  searchStandards(query: string) {
    const qs = new URLSearchParams();
    if (query.trim()) qs.set('q', query.trim());
    return apiFetch<{ query: string; results: StandardItem[] }>(`/api/standards/search?${qs.toString()}`);
  },

  getStandardDetail(id: number) {
    return apiFetch<{ standard: StandardItem }>(`/api/standards/${id}`);
  },

  getSampleReportPreview() {
    return apiFetch<{ fileName: string; productName: string; previewText: string }>('/api/compliance/sample-report');
  },

  runAudit(params: {
    productName: string;
    standardIds: number[];
    useSample: boolean;
    file?: File | null;
    specText?: string;
  }) {
    if (params.file) {
      const fd = new FormData();
      fd.append('productName', params.productName);
      fd.append('standardIds', JSON.stringify(params.standardIds));
      fd.append('useSample', String(params.useSample));
      if (params.specText) fd.append('specText', params.specText);
      fd.append('file', params.file);
      return apiFetch<AuditResult>('/api/compliance/audit', {
        method: 'POST',
        body: fd,
      });
    }

    return apiFetch<AuditResult>('/api/compliance/audit', {
      method: 'POST',
      body: JSON.stringify({
        productName: params.productName,
        standardIds: params.standardIds,
        useSample: params.useSample,
        specText: params.specText || '',
      }),
    });
  },

  getAuditHistory() {
    return apiFetch<{ audits: AuditResult[] }>('/api/compliance/audits');
  },

  chatCopilot(payload: {
    message: string;
    sessionId?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  }) {
    return apiFetch<{ sessionId: string; answer: string; citations: string[] }>('/api/copilot/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getQcoUpdates(params?: { scheme?: string; q?: string }) {
    const qs = new URLSearchParams();
    if (params?.scheme) qs.set('scheme', params.scheme);
    if (params?.q) qs.set('q', params.q);
    return apiFetch<{ updates: QcoUpdateItem[] }>(`/api/updates/qco?${qs.toString()}`);
  },
};
