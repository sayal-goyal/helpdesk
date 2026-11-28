import React from 'react';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { getToken, getAuthUser } from '@/lib/auth';
import { apiGetTicket, ApiError } from '@/lib/api';
import { PageHeader } from '@/components/layout/sidebar-layout';
import { EditTicketForm } from './edit-ticket-form';
import { TicketStatus } from '@helpdesk/contracts';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditTicketPage({ params }: PageProps) {
  const { id } = await params;
  const [token, user] = await Promise.all([getToken(), getAuthUser()]);

  if (!token || !user) redirect('/login');

  let ticket;
  try {
    ticket = await apiGetTicket(token, id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return notFound();
    throw err;
  }

  // Only the ticket owner can edit OPEN tickets (not admins)
  if (user.role === 'ADMIN' || ticket.userId !== user.id || ticket.status !== TicketStatus.OPEN) {
    redirect(`/tickets/${id}`);
  }

  return (
    <React.Fragment>
      <div className="mb-4">
        <Link
          href={`/tickets/${id}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" />
          Back to ticket
        </Link>
      </div>
      <PageHeader title="Edit Ticket" description="Update ticket details" />
      <EditTicketForm ticket={ticket} />
    </React.Fragment>
  );
}
