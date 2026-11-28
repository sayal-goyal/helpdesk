# P06-QA — Final End-to-End Quality Assurance Report

**Date:** 2026-11-28  
**Target:** `http://localhost:3000` (Next.js 15 BFF) + `http://localhost:4000` (Express 5 API) + Supabase PostgreSQL  
**Baseline Commit Tested:** `386a078` (`main`)

---

## 1. Overall Result

**PASS** (Post-fix verification; **Deployment Readiness: GO**)

During the initial autonomous QA pass, 5 defects were reproduced and verified (3 frontend defects, 1 admin CLI stdin defect, and 1 strict-locator test issue; plus 1 case-sensitivity check in the initial QA script). All defects were fixed with minimal, targeted changes, covered with automated unit and Playwright E2E regression tests, and re-verified against live servers and Supabase PostgreSQL.

---

## 2. Test Counts Summary

| Suite / Pass | Passed | Failed | Blocked | Notes |
|---|---:|---:|---:|---|
| Initial live QA pass (Browser + API + DB + Responsive + Swagger) | 38 | 4 | 0 | Reproduced missing `/tickets` filters, admin `New Ticket` link, proxy `{code, message}` React crash, and uppercase `innerText` check (`QA-3.4` false negative) |
| Post-fix targeted browser retest & responsive check | 11 | 0 | 0 | Verified all fixed defects + zero page errors + `0px` horizontal overflow across `1440px`, `768px`, `390px` |
| Reusable Playwright E2E suite (`bun run test:e2e`) | 4 | 0 | 0 | User lifecycle, admin lifecycle, protected route redirects, Swagger UI/JSON |
| Backend unit & regression tests (`@helpdesk/backend test`) | 92 | 0 | 0 | 13 test files (Vitest); destructive `test:integration` intentionally NOT run against hosted Supabase |
| Frontend unit regression tests (`@helpdesk/frontend test`) | 15 | 0 | 0 | `security.test.ts` (12) + `error-utils.test.ts` (3) |

> **Tooling note:** Antigravity's `chrome_devtools` MCP preflight failed because Chrome remote debugging (`DevToolsActivePort`) was not enabled in the user's running browser profile. Per QA protocol, browser testing fell back to **Playwright** driving Google Chrome (`--headless`), which executed all live UI, cookie, storage, responsive, and Swagger checks.

---

## 3. Test Case Inventory (Expected vs. Actual)

### A. Environment Preflight & Account Provisioning
| ID | Test Case | Expected | Actual | Status |
|---|---|---|---|---|
| QA-1.1 | Git & build baseline | Clean working tree on `main` (`386a078`) | Verified clean working tree before QA | PASS |
| QA-1.2 | Live server availability | Frontend (`:3000`) & Backend (`:4000`) respond `200` | Verified live servers & read-only `SELECT 1` DB check (`DB_CONNECTED=true`) | PASS |
| QA-2.1 | Provision QA Admin via CLI | `bun run admin:create` creates `ADMIN` account | Created `ADMIN` via PTY; discovered piped non-TTY & paste bugs in `create-admin.ts` (fixed & retested) | PASS |
| QA-2.2 | Provision QA User A & User B | Unique accounts created with `USER` role | User A registered via `/register` UI; User B registered via `POST /api/auth/register` | PASS |

### B. User Functional Flows (QA User A)
| ID | Test Case | Expected | Actual | Status |
|---|---|---|---|---|
| QA-3.1 | Protected route redirects | `/dashboard`, `/tickets`, `/tickets/new` redirect to `/login` when unauthenticated | Redirected all 3 routes to `/login` | PASS |
| QA-3.2 | Registration (`/register`) | Valid form creates `USER` account and redirects to `/login?registered=1` | Redirected to `/login?registered=1` | PASS |
| QA-3.3 | Invalid login credentials | Wrong password shows generic error and stays on `/login` | Rendered `Invalid email or password` | PASS |
| QA-3.4 | Valid login & Dashboard | Redirects to `/dashboard`; renders Total/Open/In Progress/Resolved, By Priority, By Category | Rendered all KPI cards and breakdown sections | PASS |
| QA-3.5 | Create ticket (`/tickets/new`) | Submitting form creates ticket and navigates to `/tickets/[id]` | Created QA tickets and persisted in PostgreSQL | PASS |
| QA-3.6 | Ticket details & Activity | Displays metadata, description, and `Ticket Created` timeline entry | All metadata and activity rendered | PASS |
| QA-3.7 | Edit `OPEN` ticket (`/tickets/[id]/edit`) | Updates title/description/category, logs `Ticket Updated`, persists on reload | Updated title & `Ticket Updated` persisted across reload | PASS |
| QA-3.8 | Comment creation | Posts comment, increments count, logs `Comment Added`, persists on reload | Comment & `Comment Added` persisted across reload | PASS |
| QA-3.9 | Search, Filter, Sort, Pagination (`/tickets`) | UI controls filter/sort tickets and pagination preserves active query params | Initially **FAIL** (no UI controls; pagination dropped params). Fixed & verified via retest and E2E | PASS |
| QA-3.10 | Soft delete `OPEN` ticket | Confirm dialog deletes ticket, removes from `/tickets`, detail returns `404` | Excluded from list; `/tickets/<deletedId>` returned `404` | PASS |
| QA-3.11 | Logout | Clears `hd_token` cookie, redirects to `/login`, `/dashboard` redirects back to `/login` | Session cleared; `/dashboard` redirected to `/login` | PASS |

### C. Admin Functional Flows (QA Administrator)
| ID | Test Case | Expected | Actual | Status |
|---|---|---|---|---|
| QA-4.1 | Admin login & Dashboard | Shows `"System-wide helpdesk overview"` with cross-user counts | Rendered system-wide stats and recent activity | PASS |
| QA-4.2 | View multi-user tickets | `/tickets` shows tickets from QA User A, QA User B, and E2E User with Reporter column | All active multi-user tickets displayed | PASS |
| QA-4.3 | Admin navigation boundary | Admin sidebar should not promote `New Ticket` / `My Tickets`; `/tickets/new` restricted | Initially **FAIL** (`New Ticket` visible). Fixed & verified redirected to `/tickets` | PASS |
| QA-4.4 | Update priority & status | Priority (`URGENT`) and status (`IN_PROGRESS`) persist across reload and log events | Persisted in DB & timeline | PASS |
| QA-4.5 | Admin comment | Comment renders with `Admin` badge and logs `Comment Added` | Displayed with `Admin` role badge | PASS |
| QA-4.6 | Resolve & Close ticket | Resolving sets `resolvedAt` and persists **both** `STATUS_CHANGED` and `TICKET_RESOLVED`; closing hides reply form | Verified in UI and PostgreSQL `activity_logs` | PASS |

### D. Cross-Role, Security & Error Handling
| ID | Test Case | Expected | Actual | Status |
|---|---|---|---|---|
| QA-5.1 | Cross-user isolation | User A cannot view, edit, delete, or comment on User B's ticket | `GET` / `POST comments` returned `404`; `PATCH` / `DELETE` returned `403` | PASS |
| QA-5.2 | Role boundaries | `USER` cannot change status/priority (`403`); `ADMIN` cannot create/edit/delete tickets (`403`) | All unauthorized role actions rejected with `403` | PASS |
| QA-5.3 | Privilege escalation on register | `POST /api/auth/register` with `role: "ADMIN"` rejected | Rejected with `422` (strict Zod schema) | PASS |
| QA-5.4 | Closed & non-OPEN guards | Comments on `CLOSED` tickets rejected (`400`); owner edits on non-`OPEN` rejected (`400`) | Rejected with `400` | PASS |
| QA-5.5 | Soft-delete exclusion | Deleted tickets excluded from list, detail, and User/Admin dashboard stats | Confirmed via UI and DB counts | PASS |
| QA-5.6 | Unauthenticated rejection | Unauthenticated API and BFF proxy requests return `401` | Both returned `401` | PASS |
| QA-5.7 | Cookie & storage security | `hd_token` has `HttpOnly` + `SameSite=Lax`, absent from `document.cookie`, `localStorage`, `sessionStorage` | Verified (`httpOnly=true`, `sameSite=Lax`, `secure=false` on HTTP localhost, `0` tokens in JS storage) | PASS |
| QA-5.8 | Cross-origin CSRF protection | Cross-origin `POST /api/auth/login` rejected | Rejected with `403 CSRF check failed` | PASS |
| QA-5.9 | Structured proxy error UI | Proxy `4xx` `{ error: { code, message } }` renders readable banner without React crash | Initially **FAIL** (`Objects are not valid as a React child`). Fixed with `extractApiErrorMessage` & verified | PASS |

### E. Swagger & OpenAPI Verification
| ID | Test Case | Expected | Actual | Status |
|---|---|---|---|---|
| QA-7.1 | `/api/docs/` UI render | Renders Helpdesk API docs with 0 console errors or blocked assets | Rendered cleanly with 0 console errors | PASS |
| QA-7.2 | `/api/docs.json` & `/api/health` | Returns OpenAPI `3.0.3` spec covering all 14 API endpoints + `/health` | Verified `200` JSON responses | PASS |
| QA-7.3 | Swagger Bearer Auth | Authorizing with Bearer JWT executes `GET /api/auth/me` with `200` | Live "Try it out" returned `200` | PASS |

### F. UI/UX & Responsive Check (`1440px`, `768px`, `390px`)
| Viewport | Routes Checked | Horizontal Overflow | Console/Page Errors |
|---|---|---|---|
| Desktop (`1440x900`) | `/login`, `/dashboard`, `/tickets`, `/tickets/[id]` | None (`false`) | `0` page errors |
| Tablet (`768x1024`) | `/dashboard`, `/tickets`, `/tickets/[id]` | None (`false`) | `0` page errors |
| Mobile (`390x844`) | `/dashboard`, `/tickets`, `/tickets/[id]` | None (`false`) | `0` page errors |

---

## 4. Bugs Discovered & Fixed

1. **React runtime crash on proxy API errors (Critical):**
   - **Root cause:** `create-ticket-form.tsx`, `edit-ticket-form.tsx`, `ticket-actions.tsx`, and `comment-section.tsx` assumed `data.error` was a `string`, while Express returns `{ success: false, error: { code, message } }` through `/api/proxy/*`. Passing an object into React JSX threw `Objects are not valid as a React child`.
   - **Fix:** Added `extractApiErrorMessage()` in `apps/frontend/src/lib/error-utils.ts` and updated all ticket/comment client components, with unit tests in `apps/frontend/tests/error-utils.test.ts`.
2. **Missing Search, Filter, and Sort UI controls & pagination query drop on `/tickets` (High):**
   - **Root cause:** `/tickets` read query parameters server-side (`search`, `status`, `priority`) without `sortBy`/`sortOrder`, rendered no UI controls, dropped active filters in `TicketTable` pagination links, and showed a `"New ticket"` CTA in empty states for admins and filtered searches.
   - **Fix:** Added `TicketFilters` (`apps/frontend/src/app/(dashboard)/tickets/ticket-filters.tsx`), updated `tickets/page.tsx` and `ticket-table.tsx` to support `search`, `status`, `priority`, `sortBy`, `sortOrder`, and filter-preserving pagination.
3. **Admin sidebar and `/tickets/new` exposed User-only ticket creation route (Medium):**
   - **Root cause:** `sidebar-layout.tsx` rendered `My Tickets` and `New Ticket` to `ADMIN` users, and `tickets/new/page.tsx` had no role redirect.
   - **Fix:** Marked `My Tickets` and `New Ticket` as `userOnly` in `sidebar-layout.tsx` and added server-side redirect to `/tickets` for `ADMIN` in `tickets/new/page.tsx`.
4. **Missing `aria-label` on Admin status/priority `<select>` controls (Low/Accessibility):**
   - **Fix:** Added explicit `aria-label="Change ticket status"` and `aria-label="Change ticket priority"` attributes in `ticket-actions.tsx`.
5. **`create-admin.ts` CLI stdin handling bug (Medium):**
   - **Root cause:** Creating/closing a new `readline.Interface` per `readLine()` call discarded buffered lines in non-TTY piped mode, and raw-mode `readPassword()` failed on multi-character paste chunks.
   - **Fix:** Added a shared `createPipedLineReader()` for non-TTY stdin and character-by-character chunk iteration in `readPassword()` (`apps/backend/src/scripts/create-admin.ts`).

---

## 5. Evidence Artifacts

Sanitized browser screenshots saved in `docs/qa/screenshots/`:
- `docs/qa/screenshots/login.png`
- `docs/qa/screenshots/user-dashboard.png`
- `docs/qa/screenshots/user-tickets-filters.png`
- `docs/qa/screenshots/ticket-detail-activity.png`
- `docs/qa/screenshots/admin-tickets.png`
- `docs/qa/screenshots/mobile-tickets.png`
- `docs/qa/screenshots/swagger-ui.png`

---

## 6. Database & Security Verification

- **Database verification (Supabase PostgreSQL, read-only inspection on QA IDs only):** Confirmed persistence of QA Users (`USER` and CLI-provisioned `ADMIN`), QA Tickets (including `deleted_at` timestamp on soft-deleted ticket), Comments, and `ActivityLog` rows (`TICKET_CREATED`, `TICKET_UPDATED`, `COMMENT_ADDED`, `PRIORITY_CHANGED`, `STATUS_CHANGED`, `TICKET_RESOLVED`). Confirmed both `STATUS_CHANGED` and `TICKET_RESOLVED` persisted when resolving.
- **Security verification:** Verified `HttpOnly` + `SameSite=Lax` cookie attributes on `hd_token`, zero JWT leakage in `document.cookie` / `localStorage` / `sessionStorage`, `403` CSRF rejection on cross-origin BFF mutations, `401` on unauthenticated API/proxy calls, `422` on registration role escalation, and cross-user/cross-role isolation. `Secure` cookie flag is gated by `NODE_ENV === 'production'` in `apps/frontend/src/lib/auth.ts` for HTTPS deployments.

---

## 7. Remaining Limitations & Deployment Readiness

- **Limitations:**
  - `Secure` cookie attribute is disabled on local HTTP development (`NODE_ENV !== 'production'`) and requires HTTPS in Vercel production.
  - Access tokens expire in `1h` without refresh tokens or server-side token revocation.
  - Rate limiting is in-memory per process (resets on serverless cold starts).
  - Running `bun run build` (`next build`) while `next dev` is running overwrites `.next/` chunks; stop `next dev` before running production builds.
- **Deployment Readiness:** **GO** — all unit, E2E, security, Swagger, responsive, and Supabase persistence checks passed. Configure production environment variables (`API_BASE_URL`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `FRONTEND_URL`) in Vercel project settings before deploying.
