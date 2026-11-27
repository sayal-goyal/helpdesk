import { Router, type IRouter } from 'express';
import { uuidSchema } from '@helpdesk/contracts';
import { z } from 'zod/v4';
import { validate, authenticate } from '../../middlewares/index.js';
import { getActivityLogsHandler } from './activity.controller.js';

const ticketIdParamSchema = z.object({ ticketId: uuidSchema });

const router: IRouter = Router({ mergeParams: true });

router.use(authenticate);

/**
 * @openapi
 * /tickets/{ticketId}/activity:
 *   get:
 *     summary: Get activity log for a ticket
 *     tags: [Activity]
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
 *         description: Activity log entries
 *       404:
 *         description: Ticket not found
 */
router.get('/', validate({ params: ticketIdParamSchema }), getActivityLogsHandler);

export default router;
