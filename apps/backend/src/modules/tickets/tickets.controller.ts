import type { Request, Response } from 'express';
import { UserRole } from '@helpdesk/contracts';
import type { AuthenticatedRequest } from '../../middlewares/index.js';
import { sendSuccess } from '../../utils/index.js';
import * as ticketsService from './tickets.service.js';

export async function listTicketsHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  const query = (req as unknown as Record<string, unknown>).validatedQuery as {
    search?: string;
    status?: string;
    priority?: string;
    category?: string;
    page: number;
    limit: number;
    sortBy: string;
    sortOrder: 'asc' | 'desc';
  };

  const result = await ticketsService.listTickets({
    userId: authReq.user.id,
    isAdmin: authReq.user.role === UserRole.ADMIN,
    ...query,
  });

  sendSuccess(res, result.tickets, 200, result.meta);
}

export async function createTicketHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  const ticket = await ticketsService.createTicket(
    authReq.user.id,
    authReq.user.role === UserRole.ADMIN,
    req.body,
  );
  sendSuccess(res, ticket, 201);
}

export async function getTicketHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  const ticket = await ticketsService.getTicketById(
    String(req.params['id']),
    authReq.user.id,
    authReq.user.role === UserRole.ADMIN,
  );
  sendSuccess(res, ticket);
}

export async function updateTicketHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  const ticket = await ticketsService.updateTicket(
    String(req.params['id']),
    authReq.user.id,
    authReq.user.role === UserRole.ADMIN,
    req.body,
  );
  sendSuccess(res, ticket);
}

export async function deleteTicketHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  await ticketsService.deleteTicket(
    String(req.params['id']),
    authReq.user.id,
    authReq.user.role === UserRole.ADMIN,
  );
  sendSuccess(res, { message: 'Ticket deleted successfully' });
}

export async function updateStatusHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  const ticket = await ticketsService.updateTicketStatus(
    String(req.params['id']),
    authReq.user.id,
    req.body.status,
  );
  sendSuccess(res, ticket);
}

export async function updatePriorityHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  const ticket = await ticketsService.updateTicketPriority(
    String(req.params['id']),
    authReq.user.id,
    req.body.priority,
  );
  sendSuccess(res, ticket);
}
