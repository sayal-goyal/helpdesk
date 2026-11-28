import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorHandler, requestLogger } from './middlewares/index.js';
import { registerEventHandlers } from './events/index.js';
import { sendSuccess } from './utils/index.js';
import { swaggerSpec } from './config/swagger.js';
import docsRouter from './modules/docs/docs.routes.js';
import { authRouter } from './modules/auth/index.js';
import { ticketsRouter } from './modules/tickets/index.js';
import { commentsRouter } from './modules/comments/index.js';
import { activityRouter } from './modules/activity/index.js';
import { dashboardRouter } from './modules/dashboard/index.js';

// ─── Bootstrap ──────────────────────────────────────────

registerEventHandlers();

const app: Express = express();

// ─── Security & Parsing Middleware ──────────────────────

app.use(helmet() as unknown as express.RequestHandler);
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(requestLogger as unknown as express.RequestHandler);

// ─── API Documentation ─────────────────────────────────

app.get('/api/docs.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.json(swaggerSpec);
});

app.use('/api/docs', docsRouter);

// ─── Health Check ───────────────────────────────────────

/**
 * @openapi
 * /health:
 *   get:
 *     summary: Health check
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthResponse'
 */
app.get('/api/health', (_req, res) => {
  sendSuccess(res, {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// ─── Module Routes ───────────────────────────────────────

app.use('/api/auth', authRouter);
app.use('/api/tickets', ticketsRouter);
app.use('/api/tickets/:ticketId/comments', commentsRouter);
app.use('/api/tickets/:ticketId/activity', activityRouter);
app.use('/api/dashboard', dashboardRouter);

// ─── 404 Handler ────────────────────────────────────────

app.use('/api/{*splat}', (_req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'The requested endpoint does not exist',
    },
  });
});

// ─── Error Handler ──────────────────────────────────────

app.use(errorHandler as unknown as express.ErrorRequestHandler);

export default app;
