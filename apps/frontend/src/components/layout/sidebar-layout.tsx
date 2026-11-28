'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Ticket,
  Plus,
  Menu,
  X,
  LifeBuoy,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '@/lib/auth-context';
import { RoleBadge } from '@/components/ui/badge';

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  adminOnly?: boolean;
  userOnly?: boolean;
}

const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tickets', label: 'My Tickets', icon: Ticket, userOnly: true },
  { href: '/tickets/new', label: 'New Ticket', icon: Plus, userOnly: true },
];

function NavLink({ item, onClick }: { item: NavItem; onClick?: () => void }) {
  const pathname = usePathname();
  const isActive =
    item.href === '/dashboard'
      ? pathname === '/dashboard'
      : pathname.startsWith(item.href);

  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={clsx(
        'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
        isActive
          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
          : 'text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground',
      )}
    >
      <item.icon className="size-4 shrink-0" />
      {item.label}
    </Link>
  );
}

function Sidebar({ onClose }: { onClose?: () => void }) {
  const { user, logout } = useAuth();

  const visibleItems = navItems.filter((item) => {
    if (item.adminOnly && user?.role !== 'ADMIN') return false;
    if (item.userOnly && user?.role === 'ADMIN') return false;
    return true;
  });

  return (
    <div className="flex h-full flex-col bg-sidebar border-r border-sidebar-border">
      {/* Logo */}
      <div className="flex items-center justify-between gap-2 border-b border-sidebar-border px-4 py-3">
        <div className="flex items-center gap-2">
          <LifeBuoy className="size-5 text-primary" strokeWidth={1.5} />
          <span className="text-sm font-semibold text-foreground">Helpdesk</span>
        </div>
        {onClose && (
          <button onClick={onClose} className="btn-ghost p-1 md:hidden" aria-label="Close menu">
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex flex-col gap-1 p-3 flex-1">
        {user?.role === 'ADMIN' && (
          <React.Fragment>
            <p className="mb-1 px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Admin
            </p>
            <Link
              href="/tickets"
              onClick={onClose}
              className={clsx(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                'text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground',
              )}
            >
              <Ticket className="size-4 shrink-0" />
              All Tickets
            </Link>
            <div className="my-2 border-t border-sidebar-border" />
          </React.Fragment>
        )}
        <p className="mb-1 px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Navigation
        </p>
        {visibleItems.map((item) => (
          <NavLink key={item.href} item={item} onClick={onClose} />
        ))}
      </nav>

      {/* User footer */}
      {user && (
        <div className="border-t border-sidebar-border p-3">
          <div className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-medium text-foreground">{user.name}</span>
                <RoleBadge role={user.role} />
              </div>
              <span className="truncate text-xs text-muted-foreground">{user.email}</span>
            </div>
            <button
              onClick={logout}
              className="shrink-0 rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Sign out"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SidebarLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-56 shrink-0 md:block">
        <Sidebar />
      </aside>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 h-full w-56">
            <Sidebar onClose={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Mobile header */}
        <header className="flex items-center justify-between border-b border-border px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <LifeBuoy className="size-5 text-primary" strokeWidth={1.5} />
            <span className="text-sm font-semibold">Helpdesk</span>
          </div>
          <button
            onClick={() => setMobileOpen(true)}
            className="btn-ghost p-1"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

// Re-export for breadcrumbs / page headers
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 mb-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-foreground">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

// Suppress unused import warning for ChevronDown (kept for future use)
void ChevronDown;
