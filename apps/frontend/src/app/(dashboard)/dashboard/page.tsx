import React from 'react';
import { getToken } from '@/lib/auth';
import { apiGetDashboard } from '@/lib/api';
import { PageHeader } from '@/components/layout/sidebar-layout';
import { getAuthUser } from '@/lib/auth';
import { timeAgo } from '@/lib/date-utils';
import { StatusBadge } from '@/components/ui/badge';

function StatCard({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="card flex flex-col gap-1 p-4">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-2xl font-semibold text-foreground">{value}</span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </div>
  );
}

export default async function DashboardPage() {
  const [token, user] = await Promise.all([getToken(), getAuthUser()]);

  let stats = null;
  let error = '';
  if (token) {
    try {
      stats = await apiGetDashboard(token);
    } catch {
      error = 'Failed to load dashboard statistics.';
    }
  }

  const isAdmin = user?.role === 'ADMIN';

  return (
    <React.Fragment>
      <PageHeader
        title="Dashboard"
        description={isAdmin ? 'System-wide helpdesk overview' : 'Your support ticket overview'}
      />

      {error && (
        <div className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {stats && (
        <div className="flex flex-col gap-6">
          {/* KPI row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Total" value={stats.totalTickets} />
            <StatCard label="Open" value={stats.openTickets} />
            <StatCard label="In Progress" value={stats.inProgressTickets} />
            <StatCard label="Resolved" value={stats.resolvedTickets} />
          </div>

          {/* By priority & by category */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="card p-4">
              <h2 className="mb-3 text-sm font-medium text-foreground">By Priority</h2>
              <div className="flex flex-col gap-2">
                {Object.entries(stats.byPriority).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No data</p>
                ) : (
                  Object.entries(stats.byPriority).map(([p, count]) => (
                    <div key={p} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground capitalize">{p.toLowerCase()}</span>
                      <span className="font-medium text-foreground">{count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="card p-4">
              <h2 className="mb-3 text-sm font-medium text-foreground">By Category</h2>
              <div className="flex flex-col gap-2">
                {Object.entries(stats.byCategory).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No data</p>
                ) : (
                  Object.entries(stats.byCategory).map(([c, count]) => (
                    <div key={c} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground capitalize">{c.toLowerCase()}</span>
                      <span className="font-medium text-foreground">{count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Recent activity */}
          {stats.recentActivity.length > 0 && (
            <div className="card p-4">
              <h2 className="mb-3 text-sm font-medium text-foreground">Recent Activity</h2>
              <div className="flex flex-col gap-3">
                {stats.recentActivity.slice(0, 8).map((a) => (
                  <div key={a.id} className="flex items-start justify-between gap-4 text-sm">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-foreground">
                        {a.eventType.replace(/_/g, ' ')}
                      </span>
                      {a.actor && (
                        <span className="text-xs text-muted-foreground">by {a.actor.name}</span>
                      )}
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {timeAgo(a.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!stats && !error && (
        <div className="text-sm text-muted-foreground">Loading...</div>
      )}
    </React.Fragment>
  );
}

// Suppress unused import
void StatusBadge;
