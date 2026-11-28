import React from 'react';
import { redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/auth';
import { PageHeader } from '@/components/layout/sidebar-layout';
import { CreateTicketForm } from './create-ticket-form';

export default async function NewTicketPage() {
  const user = await getAuthUser();
  if (user?.role === 'ADMIN') redirect('/tickets');

  return (
    <React.Fragment>
      <PageHeader title="New Ticket" description="Submit a new support request" />
      <CreateTicketForm />
    </React.Fragment>
  );
}
