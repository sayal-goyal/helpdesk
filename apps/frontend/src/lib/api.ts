/**
 * Server-side BFF API client.
 * Runs only in Next.js server components and Route Handlers.
 * Never imported in client components.
 */

import type {
  ApiResponse,
  LoginResponse,
  UserResponse,
  TicketResponse,
  TicketListResponse,
  CommentResponse,
  ActivityLogResponse,
  DashboardStats,
  PaginationMeta,
} from '@helpdesk/contracts';

import { getApiBaseUrl } from './security';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string } = {},
): Promise<ApiResponse<T>> {
  const apiBase = getApiBaseUrl({ allowDevFallback: true });
  if (!apiBase) {
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'API_BASE_URL is not configured for production');
  }

  const { token, ...fetchOptions } = options;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${apiBase}/api${path}`, {
    ...fetchOptions,
    headers,
    cache: 'no-store',
  });

  const body = (await res.json()) as ApiResponse<T>;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      body.error?.code ?? 'UNKNOWN_ERROR',
      body.error?.message ?? 'An error occurred',
    );
  }

  return body;
}

// ─── Auth ─────────────────────────────────────────────

export async function apiLogin(email: string, password: string): Promise<LoginResponse> {
  const res = await request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return res.data!;
}

export async function apiRegister(
  name: string,
  email: string,
  password: string,
): Promise<{ user: UserResponse }> {
  const res = await request<{ user: UserResponse }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  return res.data!;
}

export async function apiGetMe(token: string): Promise<UserResponse> {
  const res = await request<UserResponse>('/auth/me', { token });
  return res.data!;
}

// ─── Tickets ───────────────────────────────────────────

export type TicketQueryParams = {
  search?: string;
  status?: string;
  priority?: string;
  category?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
};

export async function apiListTickets(
  token: string,
  params: TicketQueryParams = {},
): Promise<TicketListResponse> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v));
  }
  const res = await request<TicketResponse[]>(`/tickets?${qs.toString()}`, { token });
  return { tickets: res.data ?? [], meta: res.meta as PaginationMeta };
}

export async function apiGetTicket(token: string, id: string): Promise<TicketResponse> {
  const res = await request<TicketResponse>(`/tickets/${id}`, { token });
  return res.data!;
}

export async function apiCreateTicket(
  token: string,
  data: { title: string; description: string; category: string; priority: string },
): Promise<TicketResponse> {
  const res = await request<TicketResponse>('/tickets', {
    method: 'POST',
    body: JSON.stringify(data),
    token,
  });
  return res.data!;
}

export async function apiUpdateTicket(
  token: string,
  id: string,
  data: { title?: string; description?: string; category?: string },
): Promise<TicketResponse> {
  const res = await request<TicketResponse>(`/tickets/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
    token,
  });
  return res.data!;
}

export async function apiDeleteTicket(token: string, id: string): Promise<void> {
  await request(`/tickets/${id}`, { method: 'DELETE', token });
}

export async function apiUpdateTicketStatus(
  token: string,
  id: string,
  status: string,
): Promise<TicketResponse> {
  const res = await request<TicketResponse>(`/tickets/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
    token,
  });
  return res.data!;
}

export async function apiUpdateTicketPriority(
  token: string,
  id: string,
  priority: string,
): Promise<TicketResponse> {
  const res = await request<TicketResponse>(`/tickets/${id}/priority`, {
    method: 'PATCH',
    body: JSON.stringify({ priority }),
    token,
  });
  return res.data!;
}

// ─── Comments ──────────────────────────────────────────

export async function apiListComments(
  token: string,
  ticketId: string,
  page = 1,
): Promise<{ comments: CommentResponse[]; meta: PaginationMeta }> {
  const res = await request<CommentResponse[]>(`/tickets/${ticketId}/comments?page=${page}`, {
    token,
  });
  return { comments: res.data ?? [], meta: res.meta as PaginationMeta };
}

export async function apiCreateComment(
  token: string,
  ticketId: string,
  message: string,
): Promise<CommentResponse> {
  const res = await request<CommentResponse>(`/tickets/${ticketId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ message }),
    token,
  });
  return res.data!;
}

// ─── Activity ──────────────────────────────────────────

export async function apiGetActivity(
  token: string,
  ticketId: string,
  page = 1,
): Promise<{ logs: ActivityLogResponse[]; meta: PaginationMeta }> {
  const res = await request<ActivityLogResponse[]>(
    `/tickets/${ticketId}/activity?page=${page}`,
    { token },
  );
  return { logs: res.data ?? [], meta: res.meta as PaginationMeta };
}

// ─── Dashboard ─────────────────────────────────────────

export async function apiGetDashboard(token: string): Promise<DashboardStats> {
  const res = await request<DashboardStats>('/dashboard/stats', { token });
  return res.data!;
}
