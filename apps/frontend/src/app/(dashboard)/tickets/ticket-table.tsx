'use client';

import React from 'react';
import Link from 'next/link';
import type { TicketResponse, PaginationMeta } from '@helpdesk/contracts';
import { StatusBadge, PriorityBadge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Ticket, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDate } from '@/lib/date-utils';

interface TicketTableQuery {
  search?: string;
  status?: string;
  priority?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  limit?: number;
}

interface TicketTableProps {
  tickets: TicketResponse[];
  meta: PaginationMeta;
  isAdmin: boolean;
  currentPage: number;
  baseHref: string;
  query?: TicketTableQuery;
}

export function TicketTable({
  tickets,
  meta,
  isAdmin,
  currentPage,
  baseHref,
  query,
}: TicketTableProps) {
  const hasFilters = Boolean(query?.search || query?.status || query?.priority);

  if (tickets.length === 0) {
    const description = hasFilters
      ? 'No tickets match your current search or filters.'
      : isAdmin
        ? 'No support tickets have been submitted yet.'
        : 'Create your first support ticket to get started.';

    return (
      <EmptyState
        icon={Ticket}
        title="No tickets found"
        description={description}
        action={
          !isAdmin && !hasFilters ? (
            <Link href="/tickets/new" className="btn-primary text-sm">
              New ticket
            </Link>
          ) : undefined
        }
      />
    );
  }

  function pageHref(page: number) {
    const url = new URL(baseHref, 'http://x');
    if (query?.search) url.searchParams.set('search', query.search);
    if (query?.status) url.searchParams.set('status', query.status);
    if (query?.priority) url.searchParams.set('priority', query.priority);
    if (query?.sortBy && query.sortBy !== 'createdAt') url.searchParams.set('sortBy', query.sortBy);
    if (query?.sortOrder && query.sortOrder !== 'desc') {
      url.searchParams.set('sortOrder', query.sortOrder);
    }
    if (query?.limit) url.searchParams.set('limit', String(query.limit));
    url.searchParams.set('page', String(page));
    return `${url.pathname}?${url.searchParams.toString()}`;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Title</th>
                {isAdmin && (
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                    Reporter
                  </th>
                )}
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Priority</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Category</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Created</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                  Comments
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tickets.map((ticket) => (
                <tr key={ticket.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <Link
                      href={`/tickets/${ticket.id}`}
                      className="font-medium text-foreground hover:text-primary line-clamp-1"
                    >
                      {ticket.title}
                    </Link>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-muted-foreground">
                      {ticket.user?.name ?? '—'}
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <StatusBadge status={ticket.status} />
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={ticket.priority} />
                  </td>
                  <td className="px-4 py-3 capitalize text-muted-foreground">
                    {ticket.category.toLowerCase()}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatDate(ticket.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {ticket._count?.comments ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="text-muted-foreground">
            {meta.totalCount} ticket{meta.totalCount !== 1 ? 's' : ''}
          </span>
          <div className="flex items-center gap-2">
            {meta.hasPreviousPage ? (
              <Link href={pageHref(currentPage - 1)} className="btn-secondary py-1 px-2" aria-label="Previous page">
                <ChevronLeft className="size-4" />
              </Link>
            ) : (
              <span className="btn-secondary py-1 px-2 opacity-40 cursor-not-allowed">
                <ChevronLeft className="size-4" />
              </span>
            )}
            <span className="text-muted-foreground">
              {currentPage} / {meta.totalPages}
            </span>
            {meta.hasNextPage ? (
              <Link href={pageHref(currentPage + 1)} className="btn-secondary py-1 px-2" aria-label="Next page">
                <ChevronRight className="size-4" />
              </Link>
            ) : (
              <span className="btn-secondary py-1 px-2 opacity-40 cursor-not-allowed">
                <ChevronRight className="size-4" />
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
