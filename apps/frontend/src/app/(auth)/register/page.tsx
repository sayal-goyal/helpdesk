import React from 'react';
import { redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/auth';
import { RegisterForm } from './register-form';

export default async function RegisterPage() {
  const user = await getAuthUser();
  if (user) redirect('/dashboard');

  return <RegisterForm />;
}
