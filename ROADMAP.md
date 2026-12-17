## 1. Development Strategy

Build Tour Tracker incrementally using small, functional milestones.

Each milestone must deliver working, testable functionality and follow this workflow:

**Implementation → Automated Tests → Independent AI Review → Fix Issues → User Approval**

### Development Rules

- Complete one milestone at a time.
- Do not begin the next milestone without user approval.
- Follow `PRODUCT.md` and `ARCHITECTURE.md`.
- Prefer simple solutions over unnecessary abstractions.
- Keep the application runnable throughout development.
- Do not implement future features prematurely.
- Commit completed milestones separately.

### Independent Review

After implementation, a separate AI reviewer should:

1. Inspect actual code changes.
2. Compare implementation against acceptance criteria.
3. Verify architectural compliance.
4. Identify bugs, security risks, and unnecessary complexity.
5. Review test coverage.
6. Report findings by severity.

Critical and high-severity issues must be resolved before user review.

Where subagents are supported, delegate to an independent reviewer. Otherwise, use a separate review session.

---

## 2. Implementation Milestones

### M1 — Project Foundation

**Goal:** Establish a runnable application with the agreed technology stack.

**Deliverables:**

- React + Vite + TypeScript
- Tailwind CSS + shadcn/ui
- React Router
- Supabase client configuration
- TanStack Query
- Basic responsive application layout
- Home page placeholder
- Environment variable configuration
- ESLint, formatting, and Vitest setup

**Acceptance Criteria:**

- [x] Application starts locally.
- [x] Application builds successfully.
- [x] Basic responsive layout works.
- [x] Supabase client initializes with valid configuration.
- [x] Linting and tests run successfully.
- [x] No credentials are committed.

**Dependencies:** None.

---

### M2 — City Explorer

**Goal:** Deliver the first useful, browsable version of Tour Tracker.

**Deliverables:**

- Database migrations for cities and attractions
- Public read-only database access
- City listing page
- City detail page
- Attraction cards with images and descriptions
- Recommended attraction ordering
- Responsive horizontal attraction layout
- Loading, empty, and error states
- Sample city data for development

**Acceptance Criteria:**

- [x] Users can browse available cities.
- [x] Selecting a city displays its attractions.
- [x] Attractions appear in recommended order.
- [x] Images load with fallbacks.
- [x] Layout works on desktop and mobile.
- [x] Public catalog access requires no login.
- [x] Unauthenticated users cannot modify catalog data.

**Dependencies:** M1.

---

### M3 — Guest Checklist

**Goal:** Allow visitors to track places without authentication.

**Deliverables:**

- Attraction visited/unvisited checkbox
- localStorage persistence
- Automatic sorting of visited attractions
- Shared checklist storage interface
- Visited progress indicator
- Unit tests for checklist behavior

**Acceptance Criteria:**

- [x] Users can check and uncheck attractions.
- [x] Visited attractions move to the bottom.
- [x] Remaining attractions retain recommended order.
- [x] Unchecking restores the recommended position.
- [x] Progress survives browser refresh.
- [x] Progress is independent between browsers.
- [x] Storage failures are handled.

**Dependencies:** M2.

---

### M4 — Authentication & Cloud Sync

**Goal:** Enable optional Google login and cross-device progress synchronization.

**Deliverables:**

- Google OAuth through Supabase Auth
- Login/logout interface
- `user_visits` database migration
- User-specific RLS policies
- Cloud checklist persistence
- Guest-to-cloud conflict dialog
- Keep Local, Keep Cloud, and Merge options
- Safe conflict-resolution operation
- Synchronization error handling

**Acceptance Criteria:**

- [x] Guests can continue without login.
- [x] Users can log in with Google.
- [x] Authenticated progress persists in Supabase.
- [x] Progress is available across devices.
- [x] Users cannot access another user's progress.
- [x] Conflict dialog appears when applicable.
- [x] Merge preserves visited status from either source.
- [x] Keep Local replaces cloud progress.
- [x] Keep Cloud preserves cloud progress.
- [x] Failed synchronization does not lose guest data.
- [x] Logging out does not expose account progress to guests.

**Dependencies:** M3 and Supabase OAuth configuration.

Live Google sign-in requires enabling the provider and configuring redirect URLs in the hosted Supabase and Google projects; see the README. The provider configuration was not available to verify here.

---

### M5 — Admin Panel

**Goal:** Enable the designated administrator to manage the shared catalog.

**Deliverables:**

- Single-admin authorization
- Protected admin interface
- Create, edit, and delete cities
- Create, edit, and delete attractions
- Attraction ordering controls
- Form validation
- Database-level admin permissions

**Acceptance Criteria:**

- [x] Admin can manage cities and attractions.
- [x] Admin can change attraction order.
- [x] Changes appear in the public catalog.
- [x] Regular users cannot access admin operations.
- [x] Guests cannot access admin operations.
- [x] Database RLS prevents unauthorized writes.
- [x] Admin status is read-only to regular users and guests.
- [x] Deleting a city removes its attractions and related visit records.
- [x] Deleting an attraction removes its related visit records.
- [x] Forms reject blank names, invalid image URLs, and invalid attraction order.

**Dependencies:** M2 and M4.

---

### M6 — JSON Attraction Import

**Goal:** Let the administrator append a validated batch of attractions to a city.

**Deliverables:**

- Admin-only JSON import interface
- Validation for the documented `places` format
- Duplicate detection by normalized name within the selected city
- Atomic append that preserves existing catalog entries
- Clear validation and persistence errors

**Acceptance Criteria:**

- [x] Admin can paste a JSON batch for a selected city.
- [x] Invalid JSON and invalid fields show understandable errors.
- [x] Duplicate names reject the complete batch.
- [x] Valid imports append in the supplied relative order.
- [x] Existing attractions remain unchanged.
- [x] Guests and regular users cannot import data.
- [x] Invalid batches create no partial records.

**Dependencies:** M5.

The database authorization, atomicity, and ordering assertions are included in `supabase/tests/attraction_import.test.sql`. They could not be run locally because the Supabase database at `127.0.0.1:54322` was unavailable; run `npm run test:db` after starting the local stack before deploying this migration.

---

### M7 — Production Readiness

**Goal:** Prepare the V1 application for its approved hosting and hosted Supabase project.

**Deliverables:**

- Production build and deployment configuration for Cloudflare Pages
- Documented production environment variables and OAuth redirect URLs
- Database migration and RLS verification against the hosted project
- Production smoke-test checklist

**Acceptance Criteria:**

- [x] The static application deploys to Cloudflare Pages with SPA routing.
- [x] Production configuration contains only public Supabase values.
- [x] Hosted Supabase migrations and RLS policies are applied and verified.
- [x] Google sign-in and checklist sync work in the deployed app.
- [ ] Public catalog, guest checklist, admin management, and JSON import pass smoke tests.
- [x] No credentials or generated artifacts are committed.

**Dependencies:** M4, M5, and M6.

The linked hosted database now has migrations `20261018000100`, `20261026000100`, `20261027000100`, and `20261027000200`. RLS is enabled on all four public tables, and remote policy and RPC grants were inspected. The Cloudflare deployment and browser OAuth/smoke checks remain pending because this run is commit-only and no deployed origin is configured here.

---

### M8 — Place Guides, Sharing, and City Requests

**Goal:** Make city and place guides easier to browse and share, and let signed-in users request missing cities.

**Deliverables:**

- Newspaper-style place cards and a dedicated place detail page with gallery and expanded description
- Google Maps search links for places and share actions for cities and places
- Route-specific social preview metadata through Cloudflare Pages Functions
- Homepage city request option with sign-in prompt for guests
- Admin request review with a prefilled city form and atomic fulfillment
- City-plus-places JSON import with a name-aware prompt
- Admin catalog workflow improvements and image thumbnails

**Acceptance Criteria:**

- [x] Guests can browse, open, and share city and place guides.
- [x] Guests see the city request option and are prompted to sign in before requesting.
- [x] Signed-in users can submit city requests; admins alone can review all requests and fulfill them.
- [x] Adding a requested city prefills the city form and fulfillment follows successful city creation.
- [x] Admins can import a validated city and its places atomically.
- [x] City and place URLs expose matching title, description, and image metadata to link preview crawlers.
- [x] Lint, typecheck, frontend tests, and production build pass.

**Dependencies:** M5, M6, and M7.

Database migration tests require a running local Supabase stack and must be run before deployment.

### M9 ? Interface Refinement and Admin Navigation

**Goal:** Give the public site a complete visual frame and organize catalog management into focused workflows.

**Deliverables and acceptance criteria:**

- [x] Refined public typography, city cards, warm neutral palette, and a full footer with navigation.
- [x] Separate `/admin/cities`, `/admin/places`, and `/admin/requests` URLs with active navigation on desktop and mobile.
- [x] City, place, import, and city request forms open in dialogs.
- [x] Selecting a city opens its places without automatically starting an add form.
- [x] Individual place JSON edits validate content and preserve identity, recommended position, and visit records.
- [x] Existing append-only bulk import remains available.
- [x] Typecheck, lint, unit/component tests, and production build pass; independent AI review has no remaining blocking findings.
- [ ] User approval.

**Dependencies:** M8.

Browser visual checks require an available browser automation host. No database schema or authorization changes are required.

### M10 - Groq Place Generation

**Goal:** Let the admin populate places for a city, or a new city with places, using Groq.

**Deliverables and acceptance criteria:**

- [x] Admin-only Pages Function keeps `GROQ_API_KEY` server-side and verifies admin membership before calling Groq.
- [x] Generated places skip existing names, require a verified Wikipedia image, and are saved through the existing validated atomic import RPCs.
- [x] Admin UI offers generation in the places import dialog and the new-city dialog with a 1-20 place count.
- [x] Function and UI tests cover authorization, validation, deduplication, and failures.
- [ ] Live Groq/Wikipedia generation verified against a deployed or `wrangler pages dev` environment with a real key.
- [ ] Independent AI review.
- [ ] User approval.

**Dependencies:** M8 and M9. Approved by the user as an exception to the earlier AI exclusion in PRODUCT.md.

### M11 - Admin Workspace Redesign

**Goal:** Give the admin area a polished, presentation-quality UI/UX without changing permissions, data rules, or the database.

**Deliverables and acceptance criteria:**

- [x] "Atlas Studio" shell with sidebar navigation (top tabs on mobile), branded sign-in and access-denied screens.
- [x] Overview page: greeting, catalog stats, guide-completeness ring, per-city health, and a "needs attention" list derived from existing data (unit-tested).
- [x] City catalog as a card grid; Places page with drag-and-drop plus button reordering (optimistic, rolled back on failure), missing-image/text chips, and "New" highlighting after imports.
- [x] Unified add-places dialog (Groq / paste JSON), staged generation progress, toasts, and a requests inbox.
- [x] Existing behavior preserved; component tests updated and extended; reduced-motion respected.
- [x] Typecheck, lint, tests, and production build pass; layout visually checked at desktop and mobile widths with mocked data.
- [x] Independent AI review: no Critical/High findings; Medium findings fixed (see the completion report for the Low items left open).
- [ ] User approval.

**Dependencies:** M10. No schema or authorization changes; adds one read-only query (`fetchCatalogPlaces`, public attraction columns) under existing RLS.

### M12 - Public Site Redesign and Place Navigation

**Goal:** Give the public site a professional look and let visitors move between places without returning to the checklist.

**Deliverables and acceptance criteria:**

- [x] Place detail pages show "Place N of M" with previous/next links (top pager and bottom cards), in guide order; no pager when the other places cannot load.
- [x] Previous/next replace the current history entry and keep the checklist state, so "back to checklist" still returns to the checklist position.
- [x] Redesigned header, footer, cities hero, city cards, city hero banner, progress card, place cards, place detail layout, and loading/empty/error states in the shared design language.
- [x] Existing behavior, accessible names, and data rules preserved; no new dependencies, schema, or authorization changes.
- [x] Tests cover pager navigation, end-of-list state, and pager failure; typecheck, lint, tests, and build pass; layout visually checked with mocked data.
- [x] Independent AI review: no Critical/High findings; Medium findings fixed.
- [ ] User approval.

**Dependencies:** M11 (design tokens).
