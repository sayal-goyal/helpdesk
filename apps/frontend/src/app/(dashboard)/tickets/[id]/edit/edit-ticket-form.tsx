'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { TicketResponse } from '@helpdesk/contracts';
import { TicketCategory } from '@helpdesk/contracts';
import { Loader2 } from 'lucide-react';
import { extractApiErrorMessage } from '@/lib/error-utils';

const categories = Object.values(TicketCategory);

interface EditTicketFormProps {
  ticket: TicketResponse;
}

export function EditTicketForm({ ticket }: EditTicketFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(ticket.title);
  const [description, setDescription] = useState(ticket.description);
  const [category, setCategory] = useState(ticket.category);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`/api/proxy/api/tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, category }),
      });

      const data = (await res.json()) as { error?: unknown };

      if (!res.ok) {
        setError(extractApiErrorMessage(data, 'Failed to update ticket'));
        return;
      }

      router.push(`/tickets/${ticket.id}`);
      router.refresh();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card flex flex-col gap-5 p-6 max-w-2xl">
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div>
        <label htmlFor="title" className="label">Title</label>
        <input
          id="title"
          type="text"
          required
          minLength={5}
          maxLength={200}
          className="input-base"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="description" className="label">Description</label>
        <textarea
          id="description"
          required
          minLength={10}
          maxLength={5000}
          rows={6}
          className="input-base resize-none"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="category" className="label">Category</label>
        <select
          id="category"
          className="input-base"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c.charAt(0) + c.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={loading} className="btn-primary">
          {loading && <Loader2 className="size-4 animate-spin" />}
          Save changes
        </button>
        <button type="button" onClick={() => router.back()} className="btn-secondary">
          Cancel
        </button>
      </div>
    </form>
  );
}
