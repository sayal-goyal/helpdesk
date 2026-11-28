import React from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getToken, getAuthUser } from '@/lib/auth';
import { apiListTickets } from '@/lib/api';
import { PageHeader } from '@/components/layout/sidebar-layout';
import { TicketTable } from './ticket-table';
import { TicketFilters } from './ticket-filters';
import { SORTABLE_TICKET_FIELDS, type TicketResponse, type PaginationMeta } from '@helpdesk/contracts';

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getString(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function getInt(v: string | string[] | undefined, fallback: number): number {
  const s = getString(v);
  if (!s) return fallback;
  const n = parseInt(s, 10);
  return isNaN(n) || n < 1 ? fallback : n;
}

const EMPTY_META: PaginationMeta = {
  page: 1,
  pageSize: 20,
  totalCount: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

export default async function TicketsPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const page = getInt(sp['page'], 1);
  const limitParam = getString(sp['limit']);
  const limit = limitParam ? Math.min(getInt(limitParam, 20), 100) : undefined;
  const search = getString(sp['search']);
  const status = getString(sp['status']);
  const priority = getString(sp['priority']);
  const rawSortBy = getString(sp['sortBy']);
  const sortBy = (SORTABLE_TICKET_FIELDS as readonly string[]).includes(rawSortBy ?? '')
    ? rawSortBy!
    : 'createdAt';
  const sortOrder: 'asc' | 'desc' = getString(sp['sortOrder']) === 'asc' ? 'asc' : 'desc';

  const [token, user] = await Promise.all([getToken(), getAuthUser()]);
  const isAdmin = user?.role === 'ADMIN';

  let tickets: { tickets: TicketResponse[]; meta: PaginationMeta } = { tickets: [], meta: EMPTY_META };
  let error = '';

  if (token) {
    try {
      tickets = await apiListTickets(token, { page, limit, search, status, priority, sortBy, sortOrder });
    } catch {
      error = 'Failed to load tickets.';
    }
  }

  return (
    <React.Fragment>
      <PageHeader
        title={isAdmin ? 'All Tickets' : 'My Tickets'}
        description={
          isAdmin
            ? 'Manage all support tickets across the system'
            : 'View and manage your support tickets'
        }
        action={
          !isAdmin ? (
            <Link href="/tickets/new" className="btn-primary text-sm">
              <Plus className="size-4" />
              New ticket
            </Link>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-4">
        <TicketFilters
          search={search}
          status={status}
          priority={priority}
          sortBy={sortBy}
          sortOrder={sortOrder}
        />

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <TicketTable
          tickets={tickets.tickets}
          meta={tickets.meta}
          isAdmin={isAdmin}
          currentPage={page}
          baseHref="/tickets"
          query={{ search, status, priority, sortBy, sortOrder, limit }}
        />
      </div>
    </React.Fragment>
  );
}
