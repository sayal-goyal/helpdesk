import { Router, type IRouter } from 'express';
import { authenticate, authorize } from '../../middlewares/index.js';
import { getDashboardHandler } from './dashboard.controller.js';

const router: IRouter = Router();

/**
 * @openapi
 * /dashboard/stats:
 *   get:
 *     summary: Get overall helpdesk statistics (admin only)
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Aggregated helpdesk statistics
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Admin access required
 */
router.get('/stats', authenticate, authorize('ADMIN'), getDashboardHandler);

export default router;
