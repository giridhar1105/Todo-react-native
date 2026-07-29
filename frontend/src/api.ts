// Thin fetch wrapper around the FastAPI backend.
// All endpoints are prefixed with /api to match the Kubernetes ingress.

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL as string;

export type User = {
  id: string;
  email: string;
  name?: string | null;
  created_at: string;
};

export type Task = {
  id: string;
  user_id: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  category: string;
  scheduled_at: string | null;
  deadline: string | null;
  completed: boolean;
  created_at: string;
  updated_at: string;
};

export type AuthResponse = {
  access_token: string;
  token_type: string;
  user: User;
};

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}/api${path}`, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const detail =
      typeof body === 'string'
        ? body
        : body?.detail || body?.message || 'Request failed';
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
  }
  return body as T;
}

// ------------------ Auth ------------------
export const api = {
  register: (email: string, password: string, name?: string) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    }),
  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: (token: string) => request<User>('/auth/me', {}, token),

  // ------------------ Tasks ------------------
  listTasks: (token: string) => request<Task[]>('/tasks', {}, token),
  createTask: (token: string, task: Partial<Task>) =>
    request<Task>('/tasks', { method: 'POST', body: JSON.stringify(task) }, token),
  updateTask: (token: string, id: string, task: Partial<Task>) =>
    request<Task>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(task) }, token),
  toggleTask: (token: string, id: string) =>
    request<Task>(`/tasks/${id}/toggle`, { method: 'POST' }, token),
  deleteTask: (token: string, id: string) =>
    request<{ success: boolean }>(`/tasks/${id}`, { method: 'DELETE' }, token),
  stats: (token: string) =>
    request<{ total: number; completed: number; active: number; high_priority_active: number; completion_rate: number }>(
      '/tasks/stats',
      {},
      token
    ),
};
