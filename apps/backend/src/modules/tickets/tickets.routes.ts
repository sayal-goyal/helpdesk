import { Router, type IRouter } from 'express';
import {
  createTicketSchema,
  updateTicketSchema,
  updateStatusSchema,
  updatePrioritySchema,
  ticketQuerySchema,
  uuidSchema,
} from '@helpdesk/contracts';
import { z } from 'zod/v4';
import { validate, authenticate, authorize } from '../../middlewares/index.js';
import {
  listTicketsHandler,
  createTicketHandler,
  getTicketHandler,
  updateTicketHandler,
  deleteTicketHandler,
  updateStatusHandler,
  updatePriorityHandler,
} from './tickets.controller.js';

const idParamSchema = z.object({ id: uuidSchema });

const router: IRouter = Router();

// All ticket routes require authentication
router.use(authenticate);

/**
 * @openapi
 * /tickets:
 *   get:
 *     summary: List tickets (own for users, all for admins)
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search in title and description
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [OPEN, IN_PROGRESS, RESOLVED, CLOSED]
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *           enum: [LOW, MEDIUM, HIGH, URGENT]
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [TECHNICAL, ACCOUNT, BILLING, GENERAL, OTHER]
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           maximum: 100
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [createdAt, updatedAt, priority, status, title]
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: Paginated ticket list
 */
router.get('/', validate({ query: ticketQuerySchema }), listTicketsHandler);

/**
 * @openapi
 * /tickets:
 *   post:
 *     summary: Create a new support ticket
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, description, category]
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 200
 *               description:
 *                 type: string
 *                 minLength: 10
 *                 maxLength: 5000
 *               category:
 *                 type: string
 *                 enum: [TECHNICAL, ACCOUNT, BILLING, GENERAL, OTHER]
 *               priority:
 *                 type: string
 *                 enum: [LOW, MEDIUM, HIGH, URGENT]
 *                 default: MEDIUM
 *     responses:
 *       201:
 *         description: Ticket created
 *       422:
 *         description: Validation error
 */
// Only USERs can create tickets — admins manage, not submit
router.post('/', authorize('USER'), validate({ body: createTicketSchema }), createTicketHandler);

/**
 * @openapi
 * /tickets/{id}:
 *   get:
 *     summary: Get a ticket by ID
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Ticket details
 *       404:
 *         description: Ticket not found
 */
router.get('/:id', validate({ params: idParamSchema }), getTicketHandler);

/**
 * @openapi
 * /tickets/{id}:
 *   patch:
 *     summary: Update ticket fields (users on own OPEN tickets; admins on any)
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               category:
 *                 type: string
 *     responses:
 *       200:
 *         description: Ticket updated
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Ticket not found
 */
router.patch('/:id', authorize('USER'), validate({ params: idParamSchema, body: updateTicketSchema }), updateTicketHandler);

/**
 * @openapi
 * /tickets/{id}:
 *   delete:
 *     summary: Soft-delete a ticket (users on own OPEN tickets; admins on any)
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Ticket deleted
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Ticket not found
 */
router.delete('/:id', authorize('USER'), validate({ params: idParamSchema }), deleteTicketHandler);

/**
 * @openapi
 * /tickets/{id}/status:
 *   patch:
 *     summary: Update ticket status (admin only)
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [OPEN, IN_PROGRESS, RESOLVED, CLOSED]
 *     responses:
 *       200:
 *         description: Status updated
 *       400:
 *         description: Invalid status transition
 *       403:
 *         description: Admin only
 */
router.patch(
  '/:id/status',
  authorize('ADMIN'),
  validate({ params: idParamSchema, body: updateStatusSchema }),
  updateStatusHandler,
);

/**
 * @openapi
 * /tickets/{id}/priority:
 *   patch:
 *     summary: Update ticket priority (admin only)
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [priority]
 *             properties:
 *               priority:
 *                 type: string
 *                 enum: [LOW, MEDIUM, HIGH, URGENT]
 *     responses:
 *       200:
 *         description: Priority updated
 *       403:
 *         description: Admin only
 */
router.patch(
  '/:id/priority',
  authorize('ADMIN'),
  validate({ params: idParamSchema, body: updatePrioritySchema }),
  updatePriorityHandler,
);

export default router;
