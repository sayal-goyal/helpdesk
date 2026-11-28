import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import express, { Router, type IRouter } from 'express';
import helmet from 'helmet';

let localSwaggerPath: string | null = null;
let swaggerDistVersion = '5.36.0';

try {
  const req = createRequire(import.meta.url);
  const swaggerExpressEntry = req.resolve('swagger-ui-express');
  const reqFromExpress = createRequire(swaggerExpressEntry);
  const getAbsoluteSwaggerFsPath = reqFromExpress('swagger-ui-dist/absolute-path') as () => string;
  const distPkg = reqFromExpress('swagger-ui-dist/package.json') as { version?: string };
  if (distPkg.version) swaggerDistVersion = distPkg.version;
  const candidate = getAbsoluteSwaggerFsPath();
  if (fs.existsSync(path.join(candidate, 'swagger-ui-bundle.js'))) {
    localSwaggerPath = candidate;
  }
} catch {
  localSwaggerPath = null;
}

const SWAGGER_CDN_BASE = `https://cdn.jsdelivr.net/npm/swagger-ui-dist@${swaggerDistVersion}`;

function useCdnAssets(): boolean {
  return process.env.VERCEL === '1' || !localSwaggerPath;
}

function renderSwaggerHtml(assetBase: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Helpdesk API Documentation</title>
  <link rel="stylesheet" type="text/css" href="${assetBase}/swagger-ui.css" />
  <link rel="icon" type="image/png" href="${assetBase}/favicon-32x32.png" sizes="32x32" />
  <link rel="icon" type="image/png" href="${assetBase}/favicon-16x16.png" sizes="16x16" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${assetBase}/swagger-ui-bundle.js"></script>
  <script src="${assetBase}/swagger-ui-standalone-preset.js"></script>
  <script src="/api/docs/swagger-ui-init.js"></script>
</body>
</html>
`;
}

const SWAGGER_INIT_JS = `window.onload = function () {
  window.ui = SwaggerUIBundle({
    url: '/api/docs.json',
    dom_id: '#swagger-ui',
    deepLinking: true,
    presets: [
      SwaggerUIBundle.presets.apis,
      SwaggerUIStandalonePreset,
    ],
    plugins: [
      SwaggerUIBundle.plugins.DownloadUrl,
    ],
    layout: 'StandaloneLayout',
  });
};
`;

// Route-scoped CSP for Swagger UI: permits local & CDN Swagger assets, SVG/styles,
// and disables upgrade-insecure-requests so HTTP localhost docs work cleanly without
// relaxing global Helmet CSP on API routes.
const docsCspMiddleware = helmet.contentSecurityPolicy({
  directives: {
    defaultSrc: ["'self'"],
    baseUri: ["'self'"],
    fontSrc: ["'self'", 'data:', 'https://cdn.jsdelivr.net'],
    formAction: ["'self'"],
    frameAncestors: ["'self'"],
    imgSrc: ["'self'", 'data:', 'https://validator.swagger.io', 'https://cdn.jsdelivr.net'],
    objectSrc: ["'none'"],
    scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
    scriptSrcAttr: ["'none'"],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
    connectSrc: ["'self'"],
    upgradeInsecureRequests: null,
  },
}) as unknown as express.RequestHandler;

const router: IRouter = Router();

router.use(docsCspMiddleware);

router.get('/', (req, res) => {
  const pathname = req.originalUrl.split('?')[0] ?? '';
  if (pathname === '/api/docs') {
    const queryIdx = req.originalUrl.indexOf('?');
    const qs = queryIdx >= 0 ? req.originalUrl.slice(queryIdx) : '';
    return res.redirect(301, `/api/docs/${qs}`);
  }

  const assetBase = useCdnAssets() ? SWAGGER_CDN_BASE : '.';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(renderSwaggerHtml(assetBase));
});

router.get('/swagger-ui-init.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  return res.send(SWAGGER_INIT_JS);
});

if (localSwaggerPath) {
  router.use(express.static(localSwaggerPath, { index: false }));
}

export default router;
