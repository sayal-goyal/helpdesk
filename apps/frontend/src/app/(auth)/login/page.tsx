import React from 'react';
import { redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/auth';
import { LoginForm } from './login-form';
import { AuthProvider } from '@/lib/auth-context';

export default async function LoginPage() {
  const user = await getAuthUser();
  if (user) redirect('/dashboard');

  return (
    <AuthProvider initialUser={null}>
      <LoginForm />
    </AuthProvider>
  );
}
