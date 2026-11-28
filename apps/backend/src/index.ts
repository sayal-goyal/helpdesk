/**
 * Vercel serverless entry point for the Express app.
 * Exports the Express app so Vercel can call it as a serverless function.
 *
 * Note: bcrypt uses native bindings. Set runtime to nodejs20.x in vercel.json.
 * Note: Prisma requires PRISMA_GENERATE_DATAPROXY=true or bundled query engine.
 */
export { default } from './app.js';
