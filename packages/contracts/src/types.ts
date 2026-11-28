// ─── Standard API response types ────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: PaginationMeta;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, string[]>;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

// ─── Auth types ─────────────────────────────────────────

export interface AuthTokenPayload {
  userId: string;
  email: string;
  role: string;
}

export interface LoginResponse {
  token: string;
  user: UserResponse;
}

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

// ─── Ticket types ───────────────────────────────────────

export interface TicketResponse {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  userId: string;
  user?: { id: string; name: string; email: string };
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  _count?: { comments: number };
}

export interface TicketListResponse {
  tickets: TicketResponse[];
  meta: PaginationMeta;
}

// ─── Comment types ──────────────────────────────────────

export interface CommentResponse {
  id: string;
  ticketId: string;
  userId: string;
  message: string;
  user?: { id: string; name: string; role?: string };
  createdAt: string;
  updatedAt: string;
}

// ─── Activity Log types ─────────────────────────────────

export interface ActivityLogResponse {
  id: string;
  ticketId: string;
  actorId: string;
  eventType: string;
  metadata: Record<string, unknown> | null;
  actor?: { id: string; name: string };
  createdAt: string;
}

// ─── Dashboard types ────────────────────────────────────

export interface DashboardStats {
  totalTickets: number;
  openTickets: number;
  inProgressTickets: number;
  resolvedTickets: number;
  closedTickets: number;
  byPriority: Record<string, number>;
  byCategory: Record<string, number>;
  recentActivity: ActivityLogResponse[];
  myTickets?: {
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
    closed: number;
  };
}
