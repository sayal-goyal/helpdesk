'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import type { CommentResponse, PaginationMeta, UserResponse } from '@helpdesk/contracts';
import { Loader2, MessageSquare, ChevronLeft, ChevronRight } from 'lucide-react';
import { timeAgo } from '@/lib/date-utils';
import { RoleBadge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { extractApiErrorMessage } from '@/lib/error-utils';

interface CommentSectionProps {
  comments: CommentResponse[];
  meta: PaginationMeta;
  ticketId: string;
  currentUser: UserResponse;
  currentPage: number;
  canComment: boolean;
}

export function CommentSection({
  comments,
  meta,
  ticketId,
  currentUser,
  currentPage,
  canComment,
}: CommentSectionProps) {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`/api/proxy/api/tickets/${ticketId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: message.trim() }),
      });

      const data = (await res.json()) as { error?: unknown };
      if (!res.ok) {
        setError(extractApiErrorMessage(data, 'Failed to post comment'));
      } else {
        setMessage('');
        router.refresh();
      }
    } catch {
      setError('Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  function pageHref(page: number) {
    return `/tickets/${ticketId}?page=${page}`;
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-sm font-semibold text-foreground">
        Comments ({meta.totalCount})
      </h2>

      {comments.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No comments yet"
          description={canComment ? 'Be the first to reply.' : undefined}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {comments.map((comment) => (
            <div key={comment.id} className="card p-4 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  {comment.user?.name ?? 'Unknown'}
                </span>
                {comment.user?.role && <RoleBadge role={comment.user.role} />}
                <span className="ml-auto">{timeAgo(comment.createdAt)}</span>
              </div>
              <p className="text-sm text-foreground whitespace-pre-wrap">{comment.message}</p>
            </div>
          ))}

          {/* Comment pagination */}
          {meta.totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 text-sm">
              {meta.hasPreviousPage ? (
                <a href={pageHref(currentPage - 1)} className="btn-secondary py-1 px-2">
                  <ChevronLeft className="size-4" />
                </a>
              ) : (
                <span className="btn-secondary py-1 px-2 opacity-40 cursor-not-allowed">
                  <ChevronLeft className="size-4" />
                </span>
              )}
              <span className="text-muted-foreground">
                {currentPage} / {meta.totalPages}
              </span>
              {meta.hasNextPage ? (
                <a href={pageHref(currentPage + 1)} className="btn-secondary py-1 px-2">
                  <ChevronRight className="size-4" />
                </a>
              ) : (
                <span className="btn-secondary py-1 px-2 opacity-40 cursor-not-allowed">
                  <ChevronRight className="size-4" />
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Reply form */}
      {canComment && (
        <form onSubmit={handleSubmit} className="card flex flex-col gap-3 p-4">
          <label htmlFor="comment" className="label">
            Reply
          </label>
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          <textarea
            id="comment"
            ref={textareaRef}
            rows={3}
            required
            minLength={1}
            maxLength={2000}
            className="input-base resize-none"
            placeholder="Write a comment…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <div className="flex justify-end">
            <button type="submit" disabled={loading || !message.trim()} className="btn-primary text-sm">
              {loading && <Loader2 className="size-4 animate-spin" />}
              Post comment
            </button>
          </div>
        </form>
      )}
    </div>
  );
}


