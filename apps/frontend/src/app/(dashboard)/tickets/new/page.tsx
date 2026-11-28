import React from 'react';
import { PageHeader } from '@/components/layout/sidebar-layout';
import { CreateTicketForm } from './create-ticket-form';

export default function NewTicketPage() {
  return (
    <React.Fragment>
      <PageHeader title="New Ticket" description="Submit a new support request" />
      <CreateTicketForm />
    </React.Fragment>
  );
}
