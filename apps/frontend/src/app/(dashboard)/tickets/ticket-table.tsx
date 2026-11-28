'use client';

import React from 'react';
import Link from 'next/link';
import type { TicketResponse, PaginationMeta } from '@helpdesk/contracts';
import { StatusBadge, PriorityBadge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Ticket, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDate } from '@/lib/date-utils';

interface TicketTableProps {
  tickets: TicketResponse[];
  meta: PaginationMeta;
  isAdmin: boolean;
  currentPage: number;
  baseHref: string;
}

export function TicketTable({ tickets, meta, isAdmin, currentPage, baseHref }: TicketTableProps) {
  if (tickets.length === 0) {
    return (
      <EmptyState
        icon={Ticket}
        title="No tickets found"
        description="Create your first support ticket to get started."
        action={
          <Link href="/tickets/new" className="btn-primary text-sm">
            New ticket
          </Link>
        }
      />
    );
  }

  function pageHref(page: number) {
    const url = new URL(baseHref, 'http://x');
    url.searchParams.set('page', String(page));
    return `${url.pathname}?${url.searchParams.toString()}`;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Table (desktop) */}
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
              <Link href={pageHref(currentPage - 1)} className="btn-secondary py-1 px-2">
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
              <Link href={pageHref(currentPage + 1)} className="btn-secondary py-1 px-2">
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
