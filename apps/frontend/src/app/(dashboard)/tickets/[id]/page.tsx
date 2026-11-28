import React from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { getToken, getAuthUser } from '@/lib/auth';
import {
  apiGetTicket,
  apiListComments,
  apiGetActivity,
  ApiError,
} from '@/lib/api';
import { PageHeader } from '@/components/layout/sidebar-layout';
import { StatusBadge, PriorityBadge } from '@/components/ui/badge';
import { TicketActions } from './ticket-actions';
import { CommentSection } from './comment-section';
import { ActivitySection } from './activity-section';
import { formatDateTime } from '@/lib/date-utils';
import { TicketStatus } from '@helpdesk/contracts';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getInt(v: string | string[] | undefined, fallback: number): number {
  const s = Array.isArray(v) ? v[0] : v;
  if (!s) return fallback;
  const n = parseInt(s, 10);
  return isNaN(n) ? fallback : n;
}

export default async function TicketDetailPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const sp = await searchParams;
  const commentPage = getInt(sp['page'], 1);
  const actPage = getInt(sp['actPage'], 1);

  const [token, user] = await Promise.all([getToken(), getAuthUser()]);
  if (!token || !user) return notFound();

  let ticket;
  try {
    ticket = await apiGetTicket(token, id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return notFound();
    throw err;
  }

  const [commentsResult, activityResult] = await Promise.allSettled([
    apiListComments(token, id, commentPage),
    apiGetActivity(token, id, actPage),
  ]);

  const comments =
    commentsResult.status === 'fulfilled'
      ? commentsResult.value
      : { comments: [], meta: { page: 1, pageSize: 20, totalCount: 0, totalPages: 1, hasNextPage: false, hasPreviousPage: false } };

  const activity =
    activityResult.status === 'fulfilled'
      ? activityResult.value
      : { logs: [], meta: { page: 1, pageSize: 20, totalCount: 0, totalPages: 1, hasNextPage: false, hasPreviousPage: false } };

  const isAdmin = user.role === 'ADMIN';
  const isOwner = ticket.userId === user.id;
  const isClosed = ticket.status === TicketStatus.CLOSED;
  const canComment = !isClosed && (isAdmin || isOwner);

  return (
    <React.Fragment>
      <div className="mb-4">
        <Link
          href="/tickets"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" />
          Back to tickets
        </Link>
      </div>

      <PageHeader title={ticket.title} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
        {/* Main content */}
        <div className="flex flex-col gap-6">
          {/* Ticket metadata */}
          <div className="card p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <span className="capitalize">{ticket.category.toLowerCase()}</span>
              <span>•</span>
              <span>Created {formatDateTime(ticket.createdAt)}</span>
              {ticket.user && <span>by {ticket.user.name}</span>}
            </div>
            <p className="text-sm text-foreground whitespace-pre-wrap">{ticket.description}</p>
            {ticket.resolvedAt && (
              <p className="text-xs text-muted-foreground">
                Resolved {formatDateTime(ticket.resolvedAt)}
              </p>
            )}
          </div>

          {/* Comments */}
          <CommentSection
            comments={comments.comments}
            meta={comments.meta}
            ticketId={id}
            currentUser={user}
            currentPage={commentPage}
            canComment={canComment}
          />

          {/* Activity */}
          <ActivitySection
            logs={activity.logs}
            meta={activity.meta}
            ticketId={id}
            currentPage={actPage}
          />
        </div>

        {/* Sidebar actions */}
        <div>
          <TicketActions ticket={ticket} user={user} />
        </div>
      </div>
    </React.Fragment>
  );
}
