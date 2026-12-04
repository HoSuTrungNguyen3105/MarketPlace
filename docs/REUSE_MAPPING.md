# Reuse Mapping — MarketPlace Modules → ReUseHub

**Purpose:** For every existing module, decide its role in ReUseHub and the disposition:
**KEEP** (use as-is) · **EXTEND** (keep, add fields/endpoints) · **REPLACE** (remove/rewrite) · **BUILD NEW** (does not exist yet).

All references are to the audited codebase (see `CODEBASE_AUDIT.md`). Nothing in this document assumes code that was not found.

---

## 1. Backend Mapping

### 1.1 Identity & Users

| Existing module | ReUseHub role | Disposition | Notes |
|---|---|---|---|
| `models/userModel.js` (`User`) | ReUseHub user account + profile | **EXTEND** | Already has role, followers/following, `isBlocked`, login-attempt limiting, email verification code. Add: `location` (structured, for nearby search), reputation summary fields (or compute from Reviews — see §1.6). Role enum is `buyer`/`seller`/`admin`; ReUseHub roles are user/admin in practice — keep the enum, map `buyer`/`seller` as regular users, do not break existing accounts. |
| `Controllers/AuthController.js` + `routes/AuthRoute.js` | Registration, login, logout, email verification, forgot/reset password | **KEEP + fix wiring** | Complete feature set already implemented (register/login/logout/verify-email/forgot/reset/check-password). Only missing: the router is **not mounted** in `index.js`. Mount it; no rewrite. |
| `lib/check.js` (`protectRoute`) | Authentication middleware (cookie JWT) | **KEEP** | This is the wired auth mechanism. Standardise on it. |
| `lib/auth.js` (`authenticateToken`) | — | **REPLACE (remove)** | Duplicate Bearer-token middleware, imported by no route read in the audit. Remove to leave exactly one auth mechanism, or formally adopt it — but not both. Recommendation: remove; cookie JWT is what the frontend session flow already uses. |
| `lib/util.js` (`generateToken`) | Token issuing | **KEEP** | Used by `AuthController`. |
| `Controllers/AccountController.js` + `routes/UserRoute.js` | Profile view/update, follow/unfollow, role change | **KEEP + harden** | Add `protectRoute` to `follow`/`unfollow`/`is-following`. This becomes ReUseHub's public user profile + follow system. |
| `Controllers/AdminController.js` | Admin user management logic | **EXTEND + repair** | Fix the broken import (`../models/userModel` → `../models/userModel.js`), then expose it through a new admin router with role enforcement. Currently orphaned (no route file exists). |

### 1.2 Listings (Products)

| Existing module | ReUseHub role | Disposition | Notes |
|---|---|---|---|
| `models/postModel.js` (`MarketplacePost`) | Product listing | **EXTEND** | Add first-class fields required by the spec: `listingType` enum `GIVE`/`SWAP`/`SELL`; `condition` enum `NEW`/`LIKE_NEW`/`GOOD`/`FAIR`/`NEEDS_REPAIR`; `price` (required when `SELL`, must be 0/absent for `GIVE`); `category` ref → `Category`; `location`; `images` if not already consistently stored; reuse-oriented `status`. Existing fields map as: `moderationStatus` (`pending`/`approved`/`rejected`) covers spec status `REJECTED` + moderation flow; lifecycle `status` (`active`/`archived`/`deleted`) must be reconciled with spec statuses `AVAILABLE`/`RESERVED`/`COMPLETED`/`HIDDEN` — extend the enum rather than renaming values blindly, and migrate existing documents. `customFields` (Map) can carry legacy extras during transition but new core fields must be real schema fields so they can be indexed and filtered. |
| `Controllers/PostController.js` | Listing CRUD + feed | **REPLACE (rewrite to pure Mongoose)** | Currently broken: Sequelize-style `findByPk` on a Mongoose model and an undefined `PostModel` variable in `createPost`. Rewrite handlers against `MarketplacePost` (Mongoose), keep the working `find().populate()` query style already present in the file. Add: get-by-id, update, delete (owner-checked), search/filter/sort, pagination. |
| `routes/PostRoute.js` | Listing API | **EXTEND** | Today only `GET /allProducts` + `POST /posts`. Add detail/update/delete and filtered list endpoints; keep existing paths working for the current frontend where possible. |
| `models/categoryModel.js` (`Category`) | Category tree | **KEEP** | `name` (unique) + `description` + `parentCategory` self-ref matches the spec exactly. Only needs routes/controllers if category CRUD is not already exposed (none found — see §1.7). |
| `models/markModel.js` (`Bookmark`) | **Wishlist** | **KEEP** | Rename at the API/UI level to "Wishlist"; the model (`postId`, `userId`) is exactly a wishlist entry. Add list/remove endpoints if not present and a wishlist count for the User Dashboard. |
| `lib/multer.js` + `lib/cloudinary.js` | Image upload pipeline | **KEEP** | Reuse for listing images unchanged. |

### 1.3 Transactions, Orders, Requests

ReUseHub's core flows (GIVE / SWAP / SELL) do **not** exist yet as entities. The existing Order/Transaction pair is payment-oriented and only partially reusable.

| Existing module | ReUseHub role | Disposition | Notes |
|---|---|---|---|
| `models/orderModel.js` (`Order`) | Partial basis for completed deals | **EXTEND / partially supersede** | Buyer/seller/products/total structure fits SELL orders, but: (a) `products[].productId` refs a non-existent `Product` model — fix the ref to `MarketplacePost`; (b) ReUseHub MVP has **no online payment and no shipping**, so `totalAmount`/shipping-style statuses (`shipped`) do not map to GIVE/SWAP handovers. Recommendation: keep `Order` only if the SELL flow needs a record of agreed deals; the request lifecycle below becomes the primary entity. Do not build new features on `Order` until the ref is fixed. |
| `models/transactionModel.js` (`Transaction`) + `Controllers/TransactionController.js` + `routes/TransactionRoute.js` | Transaction history / monitoring | **EXTEND + harden** | Current model is payment-shaped (`orderId`, `paymentMethod`, status). ReUseHub's `Transaction` per spec = participants + products + type (GIVE/SWAP/SELL) + status + completion time. Plan: evolve this model into the ReUseHub transaction record created when a Give/Exchange request is accepted, and completed when both sides confirm handover. Mandatory fixes if the router is mounted: add `protectRoute` to **all** endpoints and fix the unreachable `GET /check` (declared after `GET /:id`). |
| — | **Exchange Requests (SWAP)** | **BUILD NEW** | New model: sender, receiver, requestedProduct → `MarketplacePost`, offeredProduct → `MarketplacePost`, message, status enum `PENDING`/`ACCEPTED`/`REJECTED`/`CANCELLED`/`COMPLETED`. Guards: sender must own the offered product; both products must be `AVAILABLE`; unique pending request per (sender, requestedProduct, offeredProduct) to prevent duplicates. On accept: mark both products `RESERVED` and create a Transaction; on complete: mark products `COMPLETED` and complete the Transaction. |
| — | **Give Requests (GIVE)** | **BUILD NEW** | New model: product → `MarketplacePost` (must be `listingType: GIVE` and `AVAILABLE`), requester, owner, message, same status enum. On accept: product → `RESERVED`, create Transaction; on complete: product → `COMPLETED`. Prevent duplicate pending requests from the same requester for the same product. |
| SELL flow | Seller lists with price; buyer contacts via chat / transaction record | **EXTEND** | No checkout in MVP (per spec). A SELL "transaction" is recorded from an accepted arrangement (chat or a buy request reusing the Give Request pattern with type SELL) — final shape decided in Phase 4 design; do not resurrect the payment-method fields as required. |

### 1.4 Communication

| Existing module | ReUseHub role | Disposition | Notes |
|---|---|---|---|
| `models/messageModel.js` (`Message`) | Chat messages | **EXTEND** | Sender/receiver/text/image + timestamps is a workable DM model. Spec asks for Conversations + read status: either add a lightweight `Conversation` model (participants pair, lastMessageAt) in Phase 5, or group by participant pair and add `isRead` to `Message`. Minimum viable: add `isRead`. |
| `Controllers/MessageController.js` + `routes/MessageRoute.js` | Messaging API | **KEEP + harden** | Already has sidebar users, contacts, history, send, delete. Add `protectRoute` to `DELETE /:messageId` and `GET /chat/:userId`; verify delete checks message ownership. Mount the router. |
| `lib/socket.js` | Realtime transport | **KEEP** | Socket.IO server + receiver-socket lookup already implemented — reuse for realtime messages and notifications. |
| `models/notificationModel.js` (`Notification`) | Notifications | **EXTEND** | Add `type` enum (e.g. `GIVE_REQUEST`, `EXCHANGE_REQUEST`, `REQUEST_ACCEPTED`, `REQUEST_REJECTED`, `MESSAGE`, `REVIEW`, `REPORT`, `SYSTEM`) and an optional `refId`/`link` so notifications can deep-link. Emit notifications from the new request flows and chat. |
| `lib/sendEmail.js` | Transactional email | **KEEP** | Reuse for verification/password flows already wired in Auth. |

### 1.5 Trust & Safety

| Existing module | ReUseHub role | Disposition | Notes |
|---|---|---|---|
| `Post.moderationStatus` | Listing moderation state | **KEEP** | Already `pending`/`approved`/`rejected`; admin approve/reject UI exists in the frontend admin Post page. |
| — | **Reviews / ratings** | **BUILD NEW** | New model: reviewer, reviewedUser, transaction ref, rating (1–5), comment. Only allow reviewing after a `COMPLETED` transaction with that user; one review per transaction per reviewer. Feeds user reputation on profiles. |
| — | **Reports** | **BUILD NEW** | New model: reporter, reportedItem (polymorphic-ish: item type + id), reason, status (`OPEN`/`REVIEWED`/`DISMISSED`/`ACTIONED`). Admin queue in Phase 5. |
| `User.isBlocked`, `loginAttempts` | Account moderation | **KEEP** | Already implemented in the user model; admin UI toggles exist. |

### 1.6 Dashboards & Analytics (backend side)

| Existing module | ReUseHub role | Disposition | Notes |
|---|---|---|---|
| — | Admin statistics API (total users, total products, available products, completed transactions, pending requests, reported products; growth/listing/transaction series; GIVE/SWAP/SELL distribution; popular categories) | **BUILD NEW** | Aggregation endpoints over the real collections (`countDocuments`, MongoDB aggregation pipelines). No fake numbers; empty states when collections are empty. |
| — | User dashboard API (my listings, active listings, completed transactions, pending requests, wishlist count, recent activity) | **BUILD NEW** | Mostly counts + recent-activity queries over existing/new collections for `req.user`. |
| — | Sustainability statistics (items reused, items given, swaps completed, participants, top reused categories, time series) | **BUILD NEW** | Derived from completed Transactions by type. Environmental estimates (e.g. CO₂e) only if a documented coefficient source is adopted — otherwise show counts only. |

### 1.7 Backend infrastructure

| Existing module | ReUseHub role | Disposition | Notes |
|---|---|---|---|
| `config/db.js` (Sequelize/MySQL) | — | **REPLACE (remove)** | Delete the Sequelize config; create a Mongoose connection module reading `MONGODB_URI` from env, with clear startup failure behaviour. |
| `models/index.js` (Sequelize registry) | — | **REPLACE (remove)** | Broken and incompatible with the Mongoose models. Models are imported directly everywhere else already. |
| `Backend/index.js` | Server entry | **EXTEND** | Mount all routers (auth, users, posts, messages, transactions, + new ones), read `PORT` from env, connect Mongoose before listening, add centralized error handler. Keep existing middleware (CORS with credentials, cookie parser) — the frontend depends on cookie auth. |
| `Backend/.env` (committed) | — | **REPLACE (remove from git + rotate secrets)** | Replace with a maintained `.env.example` (no real values). |
| `routes/test.cs` | — | **REPLACE (remove)** | Stray non-JS file. |
| Sequelize / `mysql2` dependencies | — | **REPLACE (remove)** | Uninstall once nothing imports them (Phase 1 exit criterion: `grep` for `sequelize` returns nothing). |

---

## 2. Frontend Mapping

### 2.1 Shell, navigation, design system

| Existing module | ReUseHub role | Disposition | Notes |
|---|---|---|---|
| `App.js` layout (Navbar + Sidebar + Outlet) | Global app shell | **KEEP** | The Dashboard must live inside this same chrome and visual language. |
| `components/Navigation/Navbar.jsx`, `Sidebar.jsx` | Global navigation | **EXTEND** | Rebrand text/logo to ReUseHub; add Dashboard / My Listings / My Exchanges / Give Requests entries. Do not restyle. |
| Design tokens (primary `#007bff`, hover `#0056b3`, light theme, Arial/system sans, gray neutrals) | ReUseHub design system | **KEEP (hard constraint)** | Per spec §5.1: no new palette, no new font, no new UI framework. Tailwind config stays token-free unless tokens are centralised *from* the existing values. |
| `src/App.css`, `pages/Auth/Auth.css` | — | **REPLACE (remove or populate)** | Both are 0-byte files. Remove the dead import or move genuinely global styles there deliberately — do not leave phantom stylesheets. |
| `pages/Home/` vs `pages/home/` | Home page | **REPLACE (deduplicate)** | Two case-variant directories each with a `Home.jsx`. Keep the one the router imports (`pages/home/`), delete the other from git. |
| Mantine 7 dependency | Component library | **DECIDE in Phase 2** | Installed but no `MantineProvider` at root was found. Either mount the provider properly (with a theme matching existing colours) or remove the dependency if unused. Do not let it silently half-apply. |

### 2.2 Pages & components

| Existing module | ReUseHub role | Disposition | Notes |
|---|---|---|---|
| `pages/Auth/*` (Login, Register, ForgetPw, ResetPw) | Auth pages | **KEEP** | Rebrand copy only. |
| `pages/home/Home.jsx` | Public Home / Explore | **EXTEND** | Currently behind `PrivateRoute`. Spec expects public Home/Explore: make the feed publicly viewable, keep create/interact actions login-gated. Add discovery sections: latest, free (GIVE), exchange (SWAP), categories, nearby (by user location), popular. |
| `components/Post/Posts.jsx` | Explore / listing feed | **EXTEND** | Add filters for `listingType`, `condition`, category, price range, location; sorting (newest, price asc/desc). |
| `components/Post/PostDetail.jsx` | Product detail | **EXTEND** | Add listing-type-specific actions: "Request this item" (GIVE), "Propose exchange" (SWAP), contact seller (SELL); owner sees incoming requests. Show condition, location, status badge using existing badge/card styles. |
| `components/Post/PostShare.jsx` + `CategorySelection.jsx` + `pages/Post/Post_Share.jsx` | Create listing | **EXTEND + deduplicate** | Two creation entry points exist (`/create-post`, `/input/create-post`). Consolidate to one flow; add listingType/condition/price/location fields to the form. |
| `components/Profile/Profile.jsx`, `UProfile.jsx` | User profile | **EXTEND** | Add reputation (average rating, review count), user's active listings, completed-exchange count. |
| `components/Search/*`, `components/Another/SearchPage.jsx` | Search & filter | **EXTEND** | Wire to the extended filter API; natural-language search arrives in Phase 6 (AI semantic search → filters). |
| `components/Transaction/Transaction.jsx` + `useTransactionStore` | My Transactions | **EXTEND** | Show GIVE/SWAP/SELL transactions with statuses from the new request/transaction system. |
| `pages/Chat/*`, `components/ChatBox/*`, `useMessageStore` | Messaging | **KEEP** | Reuse as-is; add unread badges fed by notifications. |
| `store/useBookmarkStore` + Bookmark model | Wishlist UI | **KEEP** | Surface as "Wishlist" page (route may need creating; store + model already exist). |
| `components/Modal/*` | Shared modals | **KEEP** | Reuse for confirm dialogs (accept/reject request, delete-all style confirmations) — no new modal system. |

### 2.3 Dashboards (frontend)

| Existing module | ReUseHub role | Disposition | Notes |
|---|---|---|---|
| `components/Admin/AdminLayout.jsx` + `AdminSidebar.jsx` | Admin Dashboard shell | **EXTEND** | Already the right shape (sidebar + content) and style family. Add Overview (stat cards + charts + recent activity + quick actions), Reports, Transactions monitoring, AI Moderation (Phase 6) sections. |
| `components/Admin/Post.jsx` | Admin product management / moderation | **KEEP + extend** | Becomes Product Management + moderation queue (approve/reject via `moderationStatus`). |
| `components/Admin/User.jsx` | Admin user management | **KEEP** | Wire to repaired `AdminController` endpoints; enforce admin role on route + API. |
| `components/Admin/Setting.jsx` | Settings | **KEEP + guard** | Currently reachable at `/settings` with **no route guard** — add one. |
| `components/Admin/Confirm.jsx` | Confirmation page | **KEEP + guard** | Currently at `/confirm` unguarded — add a guard or fold into modal flow. |
| — | **User Dashboard** (overview cards, my activity, quick actions) | **BUILD NEW** | New page inside the existing App shell/sidebar, styled with existing tokens; data from the new user-dashboard API. |
| — | **Sustainability Dashboard** | **BUILD NEW** | New page (can live as a section of Admin Dashboard + a public impact block on Home); charts reuse whatever charting approach the Admin Dashboard adopts — no new UI framework. |
| — | Category management UI | **BUILD NEW (small)** | Admin CRUD screens for `Category` (model already supports hierarchy). |
| Route guards (`PrivateRoute`/`PublicRoute`) | Access control | **EXTEND** | Add an `AdminRoute` (role check) for `/admin/*`; guard `/settings` and `/confirm`. Frontend guards are UX only — the API must enforce roles independently. |

### 2.4 Zustand stores

| Store | Disposition | Notes |
|---|---|---|
| `useAuthStore` | **KEEP** | Drives guards + `App.js` auth check. |
| `useUserStore` | **KEEP** | |
| `useBookmarkStore` | **KEEP** | Becomes wishlist store. |
| `useMessageStore` | **KEEP** | |
| `useTransactionStore` | **EXTEND** | Adapt to new transaction/request endpoints. |
| `userPostStore` | **EXTEND** | Adapt to extended listing fields/filters. |
| — (new) `useRequestStore` / `useNotificationStore` | **BUILD NEW (small)** | Only if existing stores cannot absorb give/exchange requests and notifications cleanly; prefer extending first, per the reuse rule. |

---

## 3. Summary of Dispositions

- **KEEP (use as-is):** Auth flow, Account/profile, Category model, Bookmark→Wishlist, Message stack + Socket.IO, Multer/Cloudinary uploads, email helper, cookie-JWT middleware, App shell + Navigation, Chat UI, Admin Post/User screens, most Zustand stores.
- **EXTEND:** User model, Post (listing) model + routes, Notification model, Transaction model, Home/Explore, Post list/detail/create, Profile, Search, Admin layout, route guards.
- **REPLACE / REMOVE:** Sequelize config + `models/index.js`, `PostController` (rewrite to Mongoose), `lib/auth.js` (duplicate middleware), committed `.env`, `routes/test.cs`, empty CSS files, duplicate `pages/Home` directory, Sequelize/MySQL dependencies.
- **BUILD NEW:** Exchange Requests, Give Requests, Reviews, Reports, Conversation/read-status completion, dashboard statistics APIs (admin/user/sustainability), User Dashboard page, Sustainability views, category management UI + API, admin router with role enforcement, centralized error handling + validation.
