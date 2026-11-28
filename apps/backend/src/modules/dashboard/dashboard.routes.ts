import { Router, type IRouter } from 'express';
import { authenticate } from '../../middlewares/index.js';
import { getDashboardHandler } from './dashboard.controller.js';

const router: IRouter = Router();

/**
 * @openapi
 * /dashboard/stats:
 *   get:
 *     summary: Get helpdesk statistics (admin sees all, user sees their own)
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Aggregated helpdesk statistics
 *       401:
 *         description: Not authenticated
 */
router.get('/stats', authenticate, getDashboardHandler);

export default router;
