import path from 'node:path';
import { fileURLToPath } from 'node:url';
import swaggerJsdoc from 'swagger-jsdoc';
import { openapiSpec } from './openapi.generated.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const swaggerDefinition: swaggerJsdoc.OAS3Definition = {
  openapi: '3.0.3',
  info: {
    title: 'Helpdesk API',
    version: '0.1.0',
    description: 'A mini helpdesk support ticket system API',
  },
  servers: [
    {
      url: '/api',
      description: 'API base path',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ApiError: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              details: { type: 'object' },
            },
          },
        },
      },
      HealthResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              status: { type: 'string', example: 'healthy' },
              timestamp: { type: 'string', format: 'date-time' },
              uptime: { type: 'number' },
              environment: { type: 'string' },
            },
          },
        },
      },
    },
  },
};

/**
 * Generates the OpenAPI specification dynamically from @openapi JSDoc annotations.
 * Used by `docs:generate` and tests to verify static spec stays in sync.
 */
export function buildSwaggerSpec(): Record<string, unknown> {
  const srcRoot = path.resolve(__dirname, '..');
  const options: swaggerJsdoc.Options = {
    definition: swaggerDefinition,
    apis: [path.join(srcRoot, 'app.ts'), path.join(srcRoot, 'modules/**/*.ts')],
  };
  return swaggerJsdoc(options) as Record<string, unknown>;
}

/**
 * Pre-generated static OpenAPI specification so runtime execution works
 * identically in local dev, compiled dist/, and Vercel serverless bundles
 * without filesystem globbing.
 */
export const swaggerSpec = openapiSpec;
