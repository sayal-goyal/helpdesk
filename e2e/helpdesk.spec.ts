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

  test('user lifecycle: register, invalid login, login, create/edit/comment/search/filter/sort/pagination/delete, logout, cookie safety', async ({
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

    // Cookie & storage security checks (Secure must be true on HTTPS)
    const isHttps = page.url().startsWith('https://');
    const cookies = await context.cookies();
    const authCookie = cookies.find((c) => c.name === 'hd_token');
    expect(authCookie?.httpOnly).toBe(true);
    expect(authCookie?.sameSite).toBe('Lax');
    expect(authCookie?.secure).toBe(isHttps);

    const browserSecrets = await page.evaluate(() => ({
      docCookie: document.cookie,
      ls: JSON.stringify(localStorage),
      ss: JSON.stringify(sessionStorage),
    }));
    expect(browserSecrets.docCookie).not.toContain('hd_token');
    expect(browserSecrets.ls).not.toContain('eyJ');
    expect(browserSecrets.ss).not.toContain('eyJ');

    // Create 3 tickets (Alpha HIGH, Zulu LOW, and Deletable LOW)
    await page.goto('/tickets/new', { waitUntil: 'networkidle' });
    await page.fill('#title', `E2E-${user.id} Alpha VPN Ticket`);
    await page.fill('#description', 'VPN fails after credential update in automated E2E run.');
    await page.selectOption('#category', 'TECHNICAL');
    await page.selectOption('#priority', 'HIGH');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/tickets\/[0-9a-f-]{36}/);
    const t1Url = page.url();

    await page.goto('/tickets/new', { waitUntil: 'networkidle' });
    await page.fill('#title', `E2E-${user.id} Zulu Billing Ticket`);
    await page.fill('#description', 'Secondary ticket for deterministic sorting and pagination assertions.');
    await page.selectOption('#category', 'BILLING');
    await page.selectOption('#priority', 'LOW');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/tickets\/[0-9a-f-]{36}/);

    await page.goto('/tickets/new', { waitUntil: 'networkidle' });
    await page.fill('#title', `E2E-${user.id} Deletable Ticket`);
    await page.fill('#description', 'Temporary ticket created to verify UI soft-deletion.');
    await page.selectOption('#category', 'GENERAL');
    await page.selectOption('#priority', 'LOW');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/tickets\/[0-9a-f-]{36}/);
    await page.waitForLoadState('networkidle');

    // Soft-delete third ticket
    page.once('dialog', (d) => d.accept());
    await page.click('button:has-text("Delete ticket")');
    await expect(page).toHaveURL(/\/tickets$/);
    await expect(page.locator('main')).not.toContainText(`E2E-${user.id} Deletable Ticket`);

    // Edit & comment on first ticket
    await page.goto(t1Url, { waitUntil: 'networkidle' });
    await page.click('a:has-text("Edit ticket")');
    await expect(page).toHaveURL(/\/edit$/);
    await page.waitForLoadState('networkidle');
    await page.fill('#title', `E2E-${user.id} Alpha VPN Ticket Edited`);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(t1Url);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('main')).toContainText(`E2E-${user.id} Alpha VPN Ticket Edited`);
    await expect(page.locator('main')).toContainText('Ticket Updated');

    await page.fill('#comment', 'E2E automated follow-up comment.');
    await page.click('button:has-text("Post comment")');
    await expect(page.locator('main')).toContainText('E2E automated follow-up comment.');
    await expect(page.locator('main')).toContainText('Comment Added');

    // Search & filter assertions
    await page.goto('/tickets', { waitUntil: 'networkidle' });
    await page.fill('input[name="search"]', 'Alpha VPN Ticket Edited');
    await page.click('button:has-text("Search")');
    await expect(page).toHaveURL(/search=Alpha\+VPN\+Ticket\+Edited/);
    await expect(page.locator('main')).toContainText(`E2E-${user.id} Alpha VPN Ticket Edited`);

    await page.selectOption('select[name="priority"]', 'LOW');
    await expect(page).toHaveURL(/priority=LOW/);
    await expect(page.locator('main')).toContainText('No tickets found');

    await page.click('button:has-text("Reset")');
    await expect(page).toHaveURL(/\/tickets$/);

    // Actual sorting assertions (title asc vs title desc)
    await page.selectOption('select[name="sortBy"]', 'title');
    await expect(page).toHaveURL(/sortBy=title/);
    await page.selectOption('select[name="sortOrder"]', 'asc');
    await expect(page).toHaveURL(/sortOrder=asc/);
    const ascTitles = await page.locator('tbody tr td:first-child a').allInnerTexts();
    expect(ascTitles.indexOf(`E2E-${user.id} Alpha VPN Ticket Edited`)).toBeLessThan(
      ascTitles.indexOf(`E2E-${user.id} Zulu Billing Ticket`),
    );

    await page.selectOption('select[name="sortOrder"]', 'desc');
    await expect(page).toHaveURL(/\/tickets\?sortBy=title$/);
    const descTitles = await page.locator('tbody tr td:first-child a').allInnerTexts();
    expect(descTitles.indexOf(`E2E-${user.id} Zulu Billing Ticket`)).toBeLessThan(
      descTitles.indexOf(`E2E-${user.id} Alpha VPN Ticket Edited`),
    );

    // Filter-preserving pagination assertion
    await page.goto('/tickets?status=OPEN&sortBy=title&sortOrder=asc&limit=1', {
      waitUntil: 'networkidle',
    });
    const firstPageTitle = await page.locator('tbody tr td:first-child a').first().innerText();
    expect(firstPageTitle).toContain('Alpha VPN Ticket Edited');
    const nextHref = await page.locator('a[aria-label="Next page"]').getAttribute('href');
    expect(nextHref).toContain('status=OPEN');
    expect(nextHref).toContain('sortBy=title');
    expect(nextHref).toContain('sortOrder=asc');
    expect(nextHref).toContain('page=2');

    await page.click('a[aria-label="Next page"]');
    await expect(page).toHaveURL(/status=OPEN/);
    await expect(page).toHaveURL(/sortBy=title/);
    await expect(page).toHaveURL(/sortOrder=asc/);
    await expect(page).toHaveURL(/page=2/);
    const secondPageTitle = await page.locator('tbody tr td:first-child a').first().innerText();
    expect(secondPageTitle).toContain('Zulu Billing Ticket');

    // Logout
    await page.click('button[aria-label="Sign out"]');
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);

    expect(pageErrors).toEqual([]);
  });

  test('complete admin ticket lifecycle when E2E_ADMIN credentials are provided', async ({
    page,
    request,
    context,
  }) => {
    const adminEmail = process.env.E2E_ADMIN_EMAIL;
    const adminPassword = process.env.E2E_ADMIN_PASSWORD;
    test.skip(!adminEmail || !adminPassword, 'E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD not set');

    // Seed a dedicated user ticket via API for admin lifecycle verification
    const reporter = uniqueUser('Reporter');
    const regRes = await request.post(`${API_BASE}/api/auth/register`, {
      data: { name: reporter.name, email: reporter.email, password: reporter.password },
    });
    expect(regRes.status()).toBe(201);
    const reporterToken = (await regRes.json()).data.token as string;
    const ticketRes = await request.post(`${API_BASE}/api/tickets`, {
      headers: { Authorization: `Bearer ${reporterToken}` },
      data: {
        title: `E2E-${reporter.id} Admin Lifecycle Ticket`,
        description: 'Ticket created to verify complete admin priority, status, reply, resolve, and close workflow.',
        category: 'ACCOUNT',
        priority: 'LOW',
      },
    });
    expect(ticketRes.status()).toBe(201);
    const ticketId = (await ticketRes.json()).data.id as string;

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login', { waitUntil: 'networkidle' });
    await page.fill('#email', adminEmail!);
    await page.fill('#password', adminPassword!);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator('main')).toContainText('System-wide helpdesk overview');

    // Verify Secure cookie on HTTPS for admin too
    const adminCookie = (await context.cookies()).find((c) => c.name === 'hd_token');
    expect(adminCookie?.httpOnly).toBe(true);
    expect(adminCookie?.secure).toBe(page.url().startsWith('https://'));

    // Admin sidebar should not show User-only New Ticket, and /tickets/new redirects
    await expect(page.locator('aside')).not.toContainText('New Ticket');
    await page.goto('/tickets/new', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/tickets$/);
    await expect(page.locator('main')).toContainText(`E2E-${reporter.id} Admin Lifecycle Ticket`);

    // Open ticket and execute complete admin lifecycle: priority -> IN_PROGRESS -> comment -> RESOLVED -> CLOSED
    await page.goto(`/tickets/${ticketId}`, { waitUntil: 'networkidle' });
    await page.selectOption('select[aria-label="Change ticket priority"]', 'URGENT');
    await expect(page.locator('main')).toContainText('Priority Changed');

    await page.selectOption('select[aria-label="Change ticket status"]', 'IN_PROGRESS');
    await expect(page.locator('main')).toContainText('Status Changed');

    await page.fill('#comment', 'Admin reviewed and implemented account fix.');
    await page.click('button:has-text("Post comment")');
    await expect(page.locator('main')).toContainText('Admin reviewed and implemented account fix.');
    await expect(page.locator('main')).toContainText('Comment Added');

    await page.selectOption('select[aria-label="Change ticket status"]', 'RESOLVED');
    await expect(page.locator('main')).toContainText('Ticket Resolved');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('main')).toContainText('Ticket Resolved');

    await page.selectOption('select[aria-label="Change ticket status"]', 'CLOSED');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('main')).toContainText('Closed');
    await expect(page.locator('#comment')).toHaveCount(0);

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

    await page.goto(`${API_BASE}/api/docs/`, { waitUntil: 'networkidle' });
    await expect(page.locator('#swagger-ui')).toContainText('Helpdesk API');
    await expect(page.locator('#swagger-ui')).toContainText('/auth/register');
    expect(consoleErrors).toEqual([]);
  });
});
