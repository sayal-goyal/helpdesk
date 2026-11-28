'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { TicketResponse, UserResponse } from '@helpdesk/contracts';
import { TicketStatus, TicketPriority, ALLOWED_STATUS_TRANSITIONS } from '@helpdesk/contracts';
import { StatusBadge, PriorityBadge } from '@/components/ui/badge';
import { Loader2, Trash2, Edit, ChevronDown } from 'lucide-react';
import { extractApiErrorMessage } from '@/lib/error-utils';

interface TicketActionsProps {
  ticket: TicketResponse;
  user: UserResponse;
}

export function TicketActions({ ticket, user }: TicketActionsProps) {
  const router = useRouter();
  const isAdmin = user.role === 'ADMIN';
  const isOwner = ticket.userId === user.id;
  const isOpen = ticket.status === TicketStatus.OPEN;

  const [statusLoading, setStatusLoading] = useState(false);
  const [priorityLoading, setPriorityLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [error, setError] = useState('');

  const allowedNextStatuses = ALLOWED_STATUS_TRANSITIONS[ticket.status as TicketStatus] ?? [];

  async function handleStatusChange(newStatus: string) {
    setStatusLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/api/tickets/${ticket.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: unknown };
        setError(extractApiErrorMessage(data, 'Failed to update status'));
      } else {
        router.refresh();
      }
    } catch {
      setError('Something went wrong');
    } finally {
      setStatusLoading(false);
    }
  }

  async function handlePriorityChange(newPriority: string) {
    setPriorityLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/api/tickets/${ticket.id}/priority`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priority: newPriority }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: unknown };
        setError(extractApiErrorMessage(data, 'Failed to update priority'));
      } else {
        router.refresh();
      }
    } catch {
      setError('Something went wrong');
    } finally {
      setPriorityLoading(false);
    }
  }

  async function handleDelete() {
    if (!confirm('Delete this ticket? This cannot be undone.')) return;
    setDeleteLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/api/tickets/${ticket.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = (await res.json()) as { error?: unknown };
        setError(extractApiErrorMessage(data, 'Failed to delete ticket'));
      } else {
        router.push('/tickets');
      }
    } catch {
      setError('Something went wrong');
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <div className="card flex flex-col gap-4 p-4">
      <h2 className="text-sm font-medium text-foreground">Actions</h2>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Status */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Status</span>
          <StatusBadge status={ticket.status} />
        </div>
        {isAdmin && allowedNextStatuses.length > 0 && (
          <div className="relative">
            <select
              aria-label="Change ticket status"
              className="input-base text-xs pr-8 appearance-none"
              defaultValue=""
              onChange={(e) => { if (e.target.value) handleStatusChange(e.target.value); }}
              disabled={statusLoading}
            >
              <option value="" disabled>Change status…</option>
              {allowedNextStatuses.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            {statusLoading ? (
              <Loader2 className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 size-3 animate-spin text-muted-foreground" />
            ) : (
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
            )}
          </div>
        )}
      </div>

      {/* Priority */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Priority</span>
          <PriorityBadge priority={ticket.priority} />
        </div>
        {isAdmin && (
          <div className="relative">
            <select
              aria-label="Change ticket priority"
              className="input-base text-xs pr-8 appearance-none"
              value={ticket.priority}
              onChange={(e) => handlePriorityChange(e.target.value)}
              disabled={priorityLoading}
            >
              {Object.values(TicketPriority).map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0) + p.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
            {priorityLoading ? (
              <Loader2 className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 size-3 animate-spin text-muted-foreground" />
            ) : (
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
            )}
          </div>
        )}
      </div>

      {/* Edit / Delete (owner of OPEN ticket) */}
      {isOwner && isOpen && !isAdmin && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <a href={`/tickets/${ticket.id}/edit`} className="btn-secondary text-xs justify-center">
            <Edit className="size-3" />
            Edit ticket
          </a>
          <button
            onClick={handleDelete}
            disabled={deleteLoading}
            className="flex items-center justify-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors disabled:opacity-50"
          >
            {deleteLoading ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Trash2 className="size-3" />
            )}
            Delete ticket
          </button>
        </div>
      )}
    </div>
  );
}
