/**
 * Vercel serverless entry point for the Express app.
 * Vercel's Express framework preset detects src/index.ts automatically and
 * bundles it as a Node.js serverless function (Node.js 24.x via package.json engines).
 *
 * Compatibility notes:
 * - bcrypt v6 ships N-API prebuilds for linux-x64 (glibc/musl) compatible with Node 24.x.
 * - Prisma includes `rhel-openssl-3.0.x` in `binaryTargets` and runs `prisma generate` during build.
 */
export { default } from './app.js';
