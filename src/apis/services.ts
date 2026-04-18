const BASE = '/service';

async function request<T = any>(url: string, options?: RequestInit): Promise<{ code: number; data: T; message: string }> {
  const token = localStorage.getItem('afun_token');
  const headers: any = { 'Content-Type': 'application/json', ...options?.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const resp = await fetch(`${BASE}${url}`, { ...options, headers });
  if (resp.status === 401) {
    localStorage.removeItem('afun_token');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }
  return resp.json();
}

/**
 * Multipart POST — body is a FormData instance so the browser sets the
 * correct multipart/form-data boundary. Do NOT set Content-Type manually.
 * Used for KYC image uploads where JSON-encoding the bytes would be
 * wasteful (+33% base64 overhead) and blow the 5MB cap.
 */
async function postForm<T = any>(url: string, form: FormData): Promise<{ code: number; data: T; message: string }> {
  const token = localStorage.getItem('afun_token');
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const resp = await fetch(`${BASE}${url}`, { method: 'POST', headers, body: form });
  if (resp.status === 401) {
    localStorage.removeItem('afun_token');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }
  return resp.json();
}

export default {
  get: <T = any>(url: string) => request<T>(url),
  post: <T = any>(url: string, data?: any) => request<T>(url, { method: 'POST', body: JSON.stringify(data) }),
  postForm: <T = any>(url: string, form: FormData) => postForm<T>(url, form),
};
