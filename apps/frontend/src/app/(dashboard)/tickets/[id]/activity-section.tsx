import React from 'react';
import type { ActivityLogResponse, PaginationMeta } from '@helpdesk/contracts';
import { Activity } from 'lucide-react';
import { timeAgo } from '@/lib/date-utils';
import { EmptyState } from '@/components/ui/empty-state';

interface ActivitySectionProps {
  logs: ActivityLogResponse[];
  meta: PaginationMeta;
  ticketId: string;
  currentPage: number;
}

function eventLabel(eventType: string): string {
  return eventType
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

export function ActivitySection({ logs, meta, ticketId, currentPage }: ActivitySectionProps) {
  function pageHref(page: number) {
    return `/tickets/${ticketId}?actPage=${page}`;
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-foreground">Activity ({meta.totalCount})</h2>

      {logs.length === 0 ? (
        <EmptyState icon={Activity} title="No activity yet" />
      ) : (
        <div className="flex flex-col">
          {logs.map((log, i) => (
            <div key={log.id} className="flex gap-3">
              {/* Timeline line */}
              <div className="flex flex-col items-center">
                <div className="size-2 rounded-full bg-primary mt-1 shrink-0" />
                {i < logs.length - 1 && (
                  <div className="w-px flex-1 bg-border mt-1" />
                )}
              </div>
              <div className="flex flex-col gap-0.5 pb-4 min-w-0">
                <span className="text-sm font-medium text-foreground">
                  {eventLabel(log.eventType)}
                </span>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {log.actor && <span>by {log.actor.name}</span>}
                  <span>{timeAgo(log.createdAt)}</span>
                </div>
                {log.metadata && Object.keys(log.metadata).length > 0 && (
                  <div className="mt-1 rounded bg-muted px-2 py-1 text-xs text-muted-foreground font-mono">
                    {JSON.stringify(log.metadata)}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          {meta.hasPreviousPage ? (
            <a href={pageHref(currentPage - 1)} className="btn-secondary py-1 px-2 text-xs">
              Prev
            </a>
          ) : (
            <span className="btn-secondary py-1 px-2 text-xs opacity-40 cursor-not-allowed">
              Prev
            </span>
          )}
          <span className="text-xs text-muted-foreground">
            {currentPage} / {meta.totalPages}
          </span>
          {meta.hasNextPage ? (
            <a href={pageHref(currentPage + 1)} className="btn-secondary py-1 px-2 text-xs">
              Next
            </a>
          ) : (
            <span className="btn-secondary py-1 px-2 text-xs opacity-40 cursor-not-allowed">
              Next
            </span>
          )}
        </div>
      )}
    </div>
  );
}
