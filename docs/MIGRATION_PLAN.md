# Migration Plan — MarketPlace → ReUseHub

**Inputs:** `CODEBASE_AUDIT.md` (current state), `REUSE_MAPPING.md` (module dispositions), product spec (Phases 0–7).
**Delivery rule (standing):** one consolidated branch + one PR per phase, targeting `main`, never self-merged. Each phase is verified before the next starts. No destructive data operations without a backup and explicit confirmation.
**Guiding fact:** the models are already Mongoose; the MySQL/Sequelize layer is dead weight that was never fully wired. Phase 1 is a *completion* of the MongoDB migration, not a data migration from MySQL — no evidence was found that the Sequelize side ever served production data (it cannot even be imported without errors). If a live MySQL database with real data is later discovered, stop and add a data-migration sub-plan (§8) before touching it.

---

## Phase 1 — Backend & MongoDB Completion (the critical phase)

**Goal:** a backend that boots against MongoDB only, exposes the full existing API surface, and is safe to build on.

### 1.1 Remove the Sequelize/MySQL layer
- Delete `Backend/config/db.js` (Sequelize config with hardcoded credentials) and `Backend/models/index.js` (broken Sequelize registry).
- Remove the `sequelize` import (and the duplicate `PostRoute` import) from `Backend/index.js`.
- Uninstall `sequelize` and `mysql2` from `Backend/package.json`.
- Delete `Backend/routes/test.cs` (stray file) and `Backend/lib/auth.js` (duplicate, unwired Bearer middleware — the cookie-JWT `protectRoute` in `lib/check.js` is the single auth mechanism).
- Exit check: searching the backend for `sequelize` returns zero results.

### 1.2 Mongoose connection via environment
- New `Backend/config/db.js` (or `config/mongoose.js`): `connectDB()` using `process.env.MONGODB_URI`, with sensible options, connection event logging (no credentials in logs), and **fail-fast behaviour**: if the connection fails at startup, log a clear error and exit non-zero rather than serving traffic against a dead database.
- `Backend/index.js`: `await connectDB()` before `app.listen()`; port from `process.env.PORT` (fallback 8080 to preserve current local behaviour); keep existing CORS (`origin: process.env.FRONTEND_URL`, `credentials: true`) and cookie/body middleware unchanged — the frontend session flow depends on them.

### 1.3 Environment hygiene
- Remove `Backend/.env` from git tracking (`git rm --cached`), add `.env` to `.gitignore` (create/extend as needed, also covering `node_modules/` and build output).
- **Rotate every secret that was in the committed `.env`** (database credentials, JWT secret, Cloudinary keys, email credentials) — removal from HEAD does not purge git history, so rotation is mandatory, not optional.
- Create/refresh `Backend/.env.example` documenting every variable the code actually reads, with placeholder values only. Known names from the audit: `MONGODB_URI`, `JWT_SECRET`, `PORT`, `FRONTEND_URL` (already used for CORS), Cloudinary credentials (as read by `lib/cloudinary.js`), mail credentials (as read by `lib/sendEmail.js` / `AuthController`). Keep existing naming conventions where the code already defines them; add `MONGODB_DATABASE` only if the connection design needs it (prefer embedding the database in `MONGODB_URI`).

### 1.4 Mount the full route surface
In `Backend/index.js`, mount the existing routers under consistent prefixes (final prefixes confirmed against `frontend/src/lib/axios.js` base URL and store calls before changing anything, to avoid breaking the client):
- Auth router (`/api/auth`), User router (`/api/users` or as the frontend expects), Post router (keep `/api/post`), Message router, Transaction router.
- Create `routes/AdminRoute.js` exposing the repaired `AdminController`, guarded by `protectRoute` **plus an admin-role check**.
- Add a role-authorization middleware (`requireRole('admin')`) next to `protectRoute` in `lib/check.js` (shared, not duplicated per route).

### 1.5 Fix the controllers
- **`PostController` — rewrite to pure Mongoose:** replace `findByPk` with `findById`, fix the undefined `PostModel` reference to the imported `MarketplacePost` model, keep the working `find().populate()` handlers. Add owner checks on update/delete (only the owner or an admin may modify a listing).
- **`AdminController` — fix the import** (`../models/userModel.js` with extension) so the module loads under ESM.
- **Auth hardening on routes:** add `protectRoute` where the audit found it missing — `TransactionRoute` (all endpoints), `UserRoute` follow/unfollow/is-following, `MessageRoute` delete/chat. Fix `TransactionRoute` route order so `GET /check` is declared before `GET /:id`.
- **Order model ref fix:** `products[].productId` ref `Product` → `MarketplacePost`.

### 1.6 Listing schema extension (foundation for GIVE/SWAP/SELL)
Extend `MarketplacePost` (backward-compatible additions only):
- `listingType`: enum `GIVE`/`SWAP`/`SELL`, default `SELL` for legacy documents.
- `condition`: enum `NEW`/`LIKE_NEW`/`GOOD`/`FAIR`/`NEEDS_REPAIR`.
- `price`: Number, `min: 0`; required when `listingType === 'SELL'`, forced to 0 for `GIVE`.
- `category`: ObjectId ref `Category`.
- `location`: string (and optional GeoJSON point later for nearby search — defer the geo index until the nearby feature is built).
- Lifecycle: extend `status` handling to cover spec states `AVAILABLE`/`RESERVED`/`COMPLETED`/`HIDDEN` alongside existing `active`/`archived`/`deleted` — map `active → AVAILABLE` in a one-off update script; keep `moderationStatus` as the moderation axis (`REJECTED` lives there).
- **Indexes:** `{ status: 1, listingType: 1, createdAt: -1 }` (feed/filter), `{ category: 1, status: 1 }`, `{ userId: 1, createdAt: -1 }` (my listings), text index on `title` + `description` for search.
- **Pagination:** list endpoints accept `page`/`limit` (with a sane max) and return `{ items, page, limit, total, totalPages }` consistently.

### 1.7 Cross-cutting backend quality
- Centralized error-handling middleware (consistent JSON error shape; no raw error objects leaked to clients).
- Request validation for the write endpoints (auth, listings, requests) — lightweight validators in the existing style, no framework swap.
- Consistent success response envelope for new/changed endpoints; do not break existing response shapes the frontend already consumes without updating the frontend in the same phase.
- API smoke tests: a script (or test suite if a runner is introduced) covering Mongo connection, register/login, listing CRUD, search/filter, and 401/403 behaviour. Per the project's working agreement, tests are run by the project owner on Windows; the PR must state exactly what was and was not run.

### Phase 1 exit criteria
- Server boots with only `MONGODB_URI` set; no Sequelize code remains; all five existing routers respond; post creation works end-to-end against MongoDB; `.env` untracked and secrets rotated; audit findings §8 items 1–4 and 7 resolved.

**PR 1:** `feat: complete MongoDB backend migration (Phase 1)` — one branch, one PR.

---

## Phase 2 — Frontend Transformation (branding + listings)

- Rebrand to **ReUseHub** ("Give Things a Second Life."): app name, titles, copy — **no colour, font, or layout changes** (primary stays `#007bff`, light theme, existing Navbar/Sidebar).
- Deduplicate `pages/Home` vs `pages/home`; remove dead CSS files/imports; decide Mantine (mount `MantineProvider` themed to existing colours, or remove the dependency).
- Listing UX on the extended schema: create/edit form gains listing type, condition, price, category, location; feed and detail show type/condition/status badges in existing styles; filters (type, condition, category, price, location) + sorting; search wired to the backend text index.
- Make Home/Explore publicly viewable; keep creation/interactions behind login.
- Add `AdminRoute` guard on the frontend; guard `/settings` and `/confirm`.
- Consolidate the two create-post entry points into one flow.

**PR 2:** `feat: ReUseHub branding and GIVE/SWAP/SELL listings (Phase 2)`.

## Phase 3 — Dashboards (real data, existing style)

- Backend: statistics endpoints (admin overview + time series + GIVE/SWAP/SELL distribution + popular categories; user overview + recent activity; sustainability aggregates) using MongoDB aggregation over real collections; empty-state-safe.
- Frontend Admin Dashboard: extend `AdminLayout`/`AdminSidebar` with an Overview page — statistics cards, charts, recent activities, quick actions (Add Category, Manage Products, Manage Users, Review Reports) — reusing existing card/table styles and the `#007bff` palette; category management UI (CRUD over the existing `Category` model + new admin endpoints).
- Frontend User Dashboard: new page in the App shell — overview cards (my listings, active listings, completed transactions, pending requests, wishlist count), my activities, quick actions.
- Sustainability Dashboard: items reused/given/swapped, participants, top categories, time series; environmental estimates only with a documented coefficient source, otherwise counts only.
- Responsive pass: sidebar collapses to mobile navigation; tables must not overflow.

**PR 3:** `feat: admin, user and sustainability dashboards (Phase 3)`.

## Phase 4 — Transaction System (GIVE / SWAP core)

- New models: `ExchangeRequest`, `GiveRequest` (statuses `PENDING`/`ACCEPTED`/`REJECTED`/`CANCELLED`/`COMPLETED`; ownership + availability checks; unique pending-request guards against duplicates).
- Evolve `Transaction` into the ReUseHub record (participants, products, type GIVE/SWAP/SELL, status, completion time), created on acceptance and completed on mutual confirmation; use a MongoDB transaction (session) for accept/complete where the deployment supports replica-set transactions, with a documented fallback ordering of writes if it does not.
- Product status transitions wired to the flow (`AVAILABLE → RESERVED → COMPLETED`).
- Notifications emitted on request created/accepted/rejected/completed (extended `Notification` with `type`).
- Frontend: propose-exchange picker (choose own item), give-request action, incoming/outgoing request inboxes, my-transactions views, review prompt after completion.
- Reviews model + endpoints (post-completion only, one per transaction per reviewer).

**PR 4:** `feat: give & exchange requests, transactions and reviews (Phase 4)`.

## Phase 5 — Community (messaging polish, reports, reputation)

- Conversations: add `isRead` to messages (and a `Conversation` model only if grouping by pair proves insufficient); unread counts.
- Realtime notifications over the existing Socket.IO layer.
- Reports model + user-facing report actions + admin report queue (extends the Phase 3 dashboard).
- Reputation on profiles: average rating, review count, completed-deal count (from Reviews/Transactions).
- Moderation workflow: admin decisions on reported items and pending listings, final say stays with the admin.

**PR 5:** `feat: community — reports, reputation, realtime notifications (Phase 5)`.

## Phase 6 — AI Integration (assistive only, never blocking core flows)

All AI features are optional enhancements; every AI output requires user/admin confirmation, and every feature must degrade to an honest "not available" state when no provider is configured — no simulated AI results.

- **AI product recognition:** image → suggested title/category/description/condition, pre-filled into the create-listing form for user confirmation.
- **AI smart description:** draft description from user-provided facts; must not invent attributes.
- **AI smart matching:** rule-first matching over category/condition/location/listing type for swap suggestions; AI ranking optional on top.
- **AI semantic search:** natural-language query → structured filters executed by the backend (backend remains the authority for data access and permissions).
- **AI moderation assist:** flag suspicious listings into the admin queue; admins decide.
- Provider configuration via environment variables only; keys never committed, never logged.

**PR 6:** `feat: AI assistance — recognition, description, matching, search, moderation (Phase 6)`.

## Phase 7 — Production Readiness

- Testing: backend API tests for the Phase 1/4 critical paths; frontend smoke pass over navigation, dashboard, listing, detail, forms, search, filters, responsive breakpoints; loading/error/empty states verified.
- Security review: re-run the audit §8 checklist; confirm no secrets in repo or history-rotation completed; auth/role matrix tested (user vs admin vs anonymous).
- Performance: verify index usage on feed/search queries; image upload limits sane.
- Docker/CI if adopted by the owner (optional per spec); deployment documentation.
- README rewrite per spec §11 (English, portfolio-grade, real stack only, real screenshots only, honest roadmap statuses).

**PR 7:** `feat: production readiness and README (Phase 7)`.

---

## PR Sequence Summary

| # | Branch (suggested) | Contents | Depends on |
|---|---|---|---|
| 1 | `feature/reusehub-phase1-mongodb-backend` | Sequelize removal, Mongoose wiring, env hygiene + secret rotation note, route mounting, controller fixes, listing schema + indexes + pagination | Phase 0 (this audit) |
| 2 | `feature/reusehub-phase2-frontend` | Branding, listing UX, public explore, guard fixes, dedupe | PR 1 merged |
| 3 | `feature/reusehub-phase3-dashboards` | Stats APIs, Admin/User/Sustainability dashboards, category CRUD | PR 2 merged |
| 4 | `feature/reusehub-phase4-transactions` | Give/Exchange requests, transactions, reviews, notifications | PR 3 merged |
| 5 | `feature/reusehub-phase5-community` | Reports, reputation, realtime notifications, chat read state | PR 4 merged |
| 6 | `feature/reusehub-phase6-ai` | AI recognition/description/matching/search/moderation | PR 5 merged |
| 7 | `feature/reusehub-phase7-production` | Tests, security pass, deployment docs, README | PR 6 merged |

The umbrella PR title requested by the spec (`feat: Transform MarketPlace into ReUseHub`) is used for the phase PR that the owner designates as the transformation delivery; per the standing one-PR-per-phase rule, titles above keep the phase suffix so each PR stays reviewable.

## Risks & Guardrails

- **Secret rotation is a hard prerequisite**, not a cleanup nicety: the committed `.env` and hardcoded credentials must be considered public.
- **No destructive data changes:** schema changes in Phase 1 are additive; the `active → AVAILABLE` status mapping runs as an explicit, backed-up, one-off script — never silently at boot.
- **Frontend contract drift:** before changing any existing endpoint path or response shape, check the Zustand stores/axios calls that consume it; prefer additive changes.
- **MongoDB transactions** require a replica set (Atlas qualifies); if the target environment is a standalone local MongoDB, the accept/complete flow must use ordered writes + status checks instead — decide at Phase 4 kickoff based on the actual deployment.
- **Style drift:** every UI phase re-checks against the design evidence in `CODEBASE_AUDIT.md` §7 — same palette, fonts, and chrome.
