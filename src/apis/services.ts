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

export default {
  get: <T = any>(url: string) => request<T>(url),
  post: <T = any>(url: string, data?: any) => request<T>(url, { method: 'POST', body: JSON.stringify(data) }),
};
