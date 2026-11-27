import { Router, type IRouter } from 'express';
import { createCommentSchema, uuidSchema } from '@helpdesk/contracts';
import { z } from 'zod/v4';
import { validate, authenticate } from '../../middlewares/index.js';
import { listCommentsHandler, createCommentHandler } from './comments.controller.js';

const ticketIdParamSchema = z.object({ ticketId: uuidSchema });

// mergeParams: true so we can access :ticketId from the parent router
const router: IRouter = Router({ mergeParams: true });

router.use(authenticate);

/**
 * @openapi
 * /tickets/{ticketId}/comments:
 *   get:
 *     summary: List comments for a ticket
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: ticketId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: List of comments
 *       404:
 *         description: Ticket not found
 */
router.get('/', validate({ params: ticketIdParamSchema }), listCommentsHandler);

/**
 * @openapi
 * /tickets/{ticketId}/comments:
 *   post:
 *     summary: Add a comment to a ticket
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: ticketId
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
 *             required: [message]
 *             properties:
 *               message:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 2000
 *     responses:
 *       201:
 *         description: Comment created
 *       404:
 *         description: Ticket not found
 */
router.post('/', validate({ params: ticketIdParamSchema, body: createCommentSchema }), createCommentHandler);

export default router;
