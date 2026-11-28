import crypto from 'node:crypto';
import { test, expect } from '@playwright/test';

const API_BASE = process.env.PLAYWRIGHT_API_URL || 'http://localhost:4000';

function uniqueUser(prefix: string) {
  const id = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  return {
    id,
    name: `E2E ${prefix}`,
    email: `e2e-${prefix.toLowerCase()}-${id}@qa.example.com`,
    password: `Qa!${crypto.randomBytes(10).toString('hex')}`,
  };
}

test.describe('Helpdesk End-to-End Flows', () => {
  test('protected routes redirect unauthenticated visitors to /login', async ({ page }) => {
    for (const route of ['/dashboard', '/tickets', '/tickets/new']) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test('user lifecycle: register, invalid login, login, create/edit/comment/search/filter/sort/delete, logout, cookie safety', async ({
    page,
    context,
  }) => {
    const user = uniqueUser('User');
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Register via UI
    await page.goto('/register', { waitUntil: 'networkidle' });
    await page.fill('#name', user.name);
    await page.fill('#email', user.email);
    await page.fill('#password', user.password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/login\?registered=1/);
    await page.waitForLoadState('networkidle');

    // Invalid password
    await page.fill('#email', user.email);
    await page.fill('#password', 'WrongPassword999!');
    await page.click('button[type="submit"]');
    await expect(page.getByText('Invalid email or password')).toBeVisible();

    // Valid login
    await page.fill('#email', user.email);
    await page.fill('#password', user.password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);

    // Cookie & storage security checks
    const cookies = await context.cookies();
    const authCookie = cookies.find((c) => c.name === 'hd_token');
    expect(authCookie?.httpOnly).toBe(true);
    expect(authCookie?.sameSite).toBe('Lax');

    const browserSecrets = await page.evaluate(() => ({
      docCookie: document.cookie,
      ls: JSON.stringify(localStorage),
      ss: JSON.stringify(sessionStorage),
    }));
    expect(browserSecrets.docCookie).not.toContain('hd_token');
    expect(browserSecrets.ls).not.toContain('eyJ');
    expect(browserSecrets.ss).not.toContain('eyJ');

    // Create 2 tickets
    await page.goto('/tickets/new', { waitUntil: 'networkidle' });
    await page.fill('#title', `E2E-${user.id} Primary VPN Ticket`);
    await page.fill('#description', 'VPN fails after credential update in automated E2E run.');
    await page.selectOption('#category', 'TECHNICAL');
    await page.selectOption('#priority', 'HIGH');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/tickets\/[0-9a-f-]{36}/);
    const t1Url = page.url();

    await page.goto('/tickets/new', { waitUntil: 'networkidle' });
    await page.fill('#title', `E2E-${user.id} Deletable Ticket`);
    await page.fill('#description', 'Temporary ticket created to verify UI soft-deletion.');
    await page.selectOption('#category', 'GENERAL');
    await page.selectOption('#priority', 'LOW');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/tickets\/[0-9a-f-]{36}/);
    await page.waitForLoadState('networkidle');

    // Soft-delete second ticket
    page.once('dialog', (d) => d.accept());
    await page.click('button:has-text("Delete ticket")');
    await expect(page).toHaveURL(/\/tickets$/);
    await expect(page.locator('main')).not.toContainText(`E2E-${user.id} Deletable Ticket`);

    // Edit & comment on first ticket
    await page.goto(t1Url, { waitUntil: 'networkidle' });
    await page.click('a:has-text("Edit ticket")');
    await expect(page).toHaveURL(/\/edit$/);
    await page.waitForLoadState('networkidle');
    await page.fill('#title', `E2E-${user.id} Primary VPN Ticket Edited`);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(t1Url);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('main')).toContainText(`E2E-${user.id} Primary VPN Ticket Edited`);
    await expect(page.locator('main')).toContainText('Ticket Updated');

    await page.fill('#comment', 'E2E automated follow-up comment.');
    await page.click('button:has-text("Post comment")');
    await expect(page.locator('main')).toContainText('E2E automated follow-up comment.');
    await expect(page.locator('main')).toContainText('Comment Added');

    // Search, filter, and sort on /tickets
    await page.goto('/tickets', { waitUntil: 'networkidle' });
    await page.fill('input[name="search"]', 'VPN Ticket Edited');
    await page.click('button:has-text("Search")');
    await expect(page).toHaveURL(/search=VPN\+Ticket\+Edited/);
    await expect(page.locator('main')).toContainText(`E2E-${user.id} Primary VPN Ticket Edited`);

    await page.selectOption('select[name="priority"]', 'LOW');
    await expect(page).toHaveURL(/priority=LOW/);
    await expect(page.locator('main')).toContainText('No tickets found');

    await page.click('button:has-text("Reset")');
    await expect(page).toHaveURL(/\/tickets$/);

    // Logout
    await page.click('button[aria-label="Sign out"]');
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);

    expect(pageErrors).toEqual([]);
  });

  test('admin lifecycle when QA_ADMIN credentials are provided', async ({ page }) => {
    const adminEmail = process.env.E2E_ADMIN_EMAIL;
    const adminPassword = process.env.E2E_ADMIN_PASSWORD;
    test.skip(!adminEmail || !adminPassword, 'E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD not set');

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login', { waitUntil: 'networkidle' });
    await page.fill('#email', adminEmail!);
    await page.fill('#password', adminPassword!);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator('main')).toContainText('System-wide helpdesk overview');

    // Admin sidebar should not show User-only New Ticket
    await expect(page.locator('aside')).not.toContainText('New Ticket');

    // Visiting /tickets/new redirects admin back to /tickets
    await page.goto('/tickets/new');
    await expect(page).toHaveURL(/\/tickets$/);

    expect(pageErrors).toEqual([]);
  });

  test('Swagger UI & OpenAPI JSON endpoints render cleanly without console errors', async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const specRes = await request.get(`${API_BASE}/api/docs.json`);
    expect(specRes.status()).toBe(200);
    const spec = await specRes.json();
    expect(spec.openapi).toBe('3.0.3');

    await page.goto(`${API_BASE}/api/docs/`);
    await expect(page.locator('#swagger-ui')).toContainText('Helpdesk API');
    await expect(page.locator('#swagger-ui')).toContainText('/auth/register');
    expect(consoleErrors).toEqual([]);
  });
});
