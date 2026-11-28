/**
 * Reusable badge components for status, priority, and role.
 */

import React from 'react';
import { clsx } from 'clsx';

interface BadgeProps {
  label: string;
  className?: string;
}

function Badge({ label, className }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded px-2 py-0.5 text-xs font-medium',
        className,
      )}
    >
      {label}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    OPEN: 'bg-blue-50 text-blue-700 border border-blue-200',
    IN_PROGRESS: 'bg-amber-50 text-amber-700 border border-amber-200',
    RESOLVED: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    CLOSED: 'bg-gray-100 text-gray-600 border border-gray-200',
  };

  const labels: Record<string, string> = {
    OPEN: 'Open',
    IN_PROGRESS: 'In Progress',
    RESOLVED: 'Resolved',
    CLOSED: 'Closed',
  };

  return (
    <Badge
      label={labels[status] ?? status}
      className={styles[status] ?? 'bg-gray-100 text-gray-600 border border-gray-200'}
    />
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const styles: Record<string, string> = {
    LOW: 'bg-slate-50 text-slate-600 border border-slate-200',
    MEDIUM: 'bg-sky-50 text-sky-700 border border-sky-200',
    HIGH: 'bg-orange-50 text-orange-700 border border-orange-200',
    URGENT: 'bg-red-50 text-red-700 border border-red-200',
  };

  const labels: Record<string, string> = {
    LOW: 'Low',
    MEDIUM: 'Medium',
    HIGH: 'High',
    URGENT: 'Urgent',
  };

  return (
    <Badge
      label={labels[priority] ?? priority}
      className={styles[priority] ?? 'bg-gray-100 text-gray-600'}
    />
  );
}

export function RoleBadge({ role }: { role: string }) {
  return (
    <Badge
      label={role === 'ADMIN' ? 'Admin' : 'User'}
      className={
        role === 'ADMIN'
          ? 'bg-violet-50 text-violet-700 border border-violet-200'
          : 'bg-gray-100 text-gray-600 border border-gray-200'
      }
    />
  );
}
