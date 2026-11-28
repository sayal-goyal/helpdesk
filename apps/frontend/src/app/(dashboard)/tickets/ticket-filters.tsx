'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { TicketPriority, TicketStatus } from '@helpdesk/contracts';

interface TicketFiltersProps {
  search?: string;
  status?: string;
  priority?: string;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

const SORT_LABELS: Record<string, string> = {
  createdAt: 'Created date',
  updatedAt: 'Updated date',
  priority: 'Priority',
  status: 'Status',
  title: 'Title',
};

export function TicketFilters({
  search = '',
  status = '',
  priority = '',
  sortBy,
  sortOrder,
}: TicketFiltersProps) {
  const router = useRouter();
  const [searchValue, setSearchValue] = useState(search);

  function navigateWith(overrides: Partial<TicketFiltersProps>) {
    const next = {
      search: overrides.search ?? searchValue,
      status: overrides.status ?? status,
      priority: overrides.priority ?? priority,
      sortBy: overrides.sortBy ?? sortBy,
      sortOrder: overrides.sortOrder ?? sortOrder,
    };

    const qs = new URLSearchParams();
    if (next.search.trim()) qs.set('search', next.search.trim());
    if (next.status) qs.set('status', next.status);
    if (next.priority) qs.set('priority', next.priority);
    if (next.sortBy && next.sortBy !== 'createdAt') qs.set('sortBy', next.sortBy);
    if (next.sortOrder && next.sortOrder !== 'desc') qs.set('sortOrder', next.sortOrder);

    const queryString = qs.toString();
    router.push(queryString ? `/tickets?${queryString}` : '/tickets');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    navigateWith({ search: searchValue });
  }

  function handleReset() {
    setSearchValue('');
    router.push('/tickets');
  }

  const hasActiveFilters = Boolean(
    search || status || priority || sortBy !== 'createdAt' || sortOrder !== 'desc',
  );

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:items-center"
    >
      <input
        name="search"
        type="search"
        aria-label="Search tickets"
        placeholder="Search tickets…"
        className="input-base sm:col-span-2 lg:col-span-1 lg:min-w-48"
        value={searchValue}
        onChange={(e) => setSearchValue(e.target.value)}
      />

      <select
        name="status"
        aria-label="Filter by status"
        className="input-base"
        value={status}
        onChange={(e) => navigateWith({ status: e.target.value })}
      >
        <option value="">All statuses</option>
        {Object.values(TicketStatus).map((s) => (
          <option key={s} value={s}>
            {s.replace(/_/g, ' ')}
          </option>
        ))}
      </select>

      <select
        name="priority"
        aria-label="Filter by priority"
        className="input-base"
        value={priority}
        onChange={(e) => navigateWith({ priority: e.target.value })}
      >
        <option value="">All priorities</option>
        {Object.values(TicketPriority).map((p) => (
          <option key={p} value={p}>
            {p.charAt(0) + p.slice(1).toLowerCase()}
          </option>
        ))}
      </select>

      <select
        name="sortBy"
        aria-label="Sort tickets"
        className="input-base"
        value={sortBy}
        onChange={(e) => navigateWith({ sortBy: e.target.value })}
      >
        {Object.entries(SORT_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            Sort: {label}
          </option>
        ))}
      </select>

      <select
        name="sortOrder"
        aria-label="Sort order"
        className="input-base"
        value={sortOrder}
        onChange={(e) => navigateWith({ sortOrder: e.target.value as 'asc' | 'desc' })}
      >
        <option value="desc">Newest / High first</option>
        <option value="asc">Oldest / Low first</option>
      </select>

      <button type="submit" className="btn-secondary shrink-0">
        Search
      </button>

      {hasActiveFilters && (
        <button type="button" onClick={handleReset} className="btn-ghost shrink-0">
          Reset
        </button>
      )}
    </form>
  );
}
