import React from 'react';
import { redirect } from 'next/navigation';
import { getAuthUser, getToken } from '@/lib/auth';
import { AuthProvider } from '@/lib/auth-context';
import { SidebarLayout } from '@/components/layout/sidebar-layout';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser();
  if (!user) {
    const token = await getToken();
    if (!token) redirect('/login');
    // Token exists but me failed — session likely expired
    redirect('/login');
  }

  return (
    <AuthProvider initialUser={user}>
      <SidebarLayout>{children}</SidebarLayout>
    </AuthProvider>
  );
}
