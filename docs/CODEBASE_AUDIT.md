# Codebase Audit — MarketPlace → ReUseHub

**Repository:** `HoSuTrungNguyen3105/MarketPlace` (default branch, audited at head ≈ `2ff466c`)
**Audit date:** 2026-12-04
**Scope:** Phase 0 — read-only audit. No code was changed.
**Method:** Every statement below is based on source files read directly from the repository. Where a file could not be read, that is stated explicitly. No technology, library, or behaviour is assumed.

---

## 1. Executive Summary

The repository contains a full-stack marketplace application with an Express backend (`Backend/`) and a Create React App frontend (`frontend/`). The codebase is in a **half-finished migration state between two database stacks**:

- All domain models (User, Post, Category, Bookmark, Message, Notification, Order, Transaction) are written with **Mongoose (MongoDB)**.
- The database configuration that actually exists (`Backend/config/db.js`, `Backend/models/index.js`) is **Sequelize + MySQL**, contains hardcoded credentials, and is itself broken.
- The server entry point (`Backend/index.js`) mounts **only one route group** (`/api/post`). The Auth, User, Message, and Transaction routers exist on disk but are never mounted, so most of the API is unreachable at runtime.
- The one mounted controller (`PostController`) mixes Sequelize and Mongoose calls and references a variable that does not exist, so post creation is broken.

Net effect: the frontend is substantially built (auth pages, home feed, post creation/detail, chat, transactions page, an admin section), but the backend cannot serve most of it in its current state. Phase 1 is therefore not a database *migration* so much as **completing an abandoned MongoDB migration**: delete the Sequelize layer, wire Mongoose properly, mount the existing routers, and fix the post controller.

---

## 2. Technology Stack (as found)

### 2.1 Backend (`Backend/package.json`)

| Area | Technology |
|---|---|
| Runtime / framework | Node.js, Express 4, ES modules (`"type": "module"`) |
| Database (intended) | MongoDB via Mongoose 8.9 |
| Database (legacy, still present) | Sequelize 6 + `mysql2` (MySQL) |
| Auth | `jsonwebtoken`, `bcryptjs` |
| File upload / media | `multer`, Cloudinary SDK |
| Realtime | `socket.io` |
| Email | `nodemailer` |
| Misc | `cors`, `cookie-parser`, `body-parser`, `dotenv` |

### 2.2 Frontend (`frontend/package.json`)

| Area | Technology |
|---|---|
| Framework | React 19, Create React App (`react-scripts` 5) |
| Routing | `react-router-dom` 7 (`createBrowserRouter`) |
| Styling | Tailwind CSS 3.4, Mantine 7, hand-written CSS files |
| State | Zustand stores |
| HTTP | `axios` (via `src/lib/axios.js`) |
| Realtime | `socket.io-client` |
| Animation / icons | `framer-motion`, `lucide-react`, `react-icons`, `@tabler/icons-react` (via Mantine ecosystem), Unicons |
| Notifications | `react-hot-toast` |

No test runner configuration, CI workflow, Dockerfile, or Swagger/OpenAPI setup was found in the audited tree.

---

## 3. Repository Structure

```
MarketPlace/
├── Backend/
│   ├── config/db.js            # Sequelize/MySQL config (broken, hardcoded credentials)
│   ├── models/                 # 8 Mongoose models + Sequelize index.js (broken)
│   ├── Controllers/            # 6 controllers
│   ├── routes/                 # 5 Express routers + stray test.cs
│   ├── lib/                    # auth, check, cloudinary, multer, sendEmail, socket, util
│   ├── .env                    # COMMITTED to the repo — contains real secrets (see §8)
│   └── index.js                # Server entry — mounts only /api/post
├── frontend/
│   ├── src/
│   │   ├── pages/              # Auth, Chat, Home + home (duplicate, see §6.3), Post
│   │   ├── components/         # Admin, Another, ChatBox, Modal, Navigation, Post, Profile, Search, Transaction
│   │   ├── store/              # 6 Zustand stores
│   │   ├── lib/axios.js
│   │   └── routes/index.js     # Route map
│   ├── tailwind.config.js      # No theme extensions
│   └── package.json
└── .vscode/
```

---

## 4. Backend Inventory

### 4.1 Entry point — `Backend/index.js`

- Express app, **port 8080 hardcoded** (does not read `process.env.PORT`).
- Middleware: `body-parser` (20 MB limit), `cookie-parser`, `express.json()`, CORS with `origin: process.env.FRONTEND_URL` and `credentials: true`.
- Imports `sequelize` from `config/db.js` but never calls `authenticate()`/`sync()` in the entry file; imports `PostRoute.js` **twice** under two names (`postRoute`, `router`), one of them unused.
- **Only mounts `app.use("/api/post", postRoute)`.** No Mongoose connection is established anywhere in the entry point.
- Routes are registered after `app.listen()` (works in Express, but unconventional).

### 4.2 Database configuration

| File | State |
|---|---|
| `Backend/config/db.js` | Sequelize instance for MySQL with **hardcoded credentials in source code** (values intentionally not reproduced in this document). |
| `Backend/models/index.js` | Sequelize model registry. **Broken:** it calls Mongoose model files as if they were Sequelize model factories (`userModel(sequelize, DataTypes)`) and references `db.products`, which does not exist. Importing it would fail at runtime. |
| Mongoose connection | **None found.** No `mongoose.connect()` in the entry point or config, so Mongoose-backed endpoints have no live database connection as the code stands. |

### 4.3 Models (`Backend/models/`) — all Mongoose unless noted

| File | Model name | Key fields / refs | Notes |
|---|---|---|---|
| `userModel.js` | `User` | role enum `buyer`/`seller`/`admin`; `followers`/`following`; `isBlocked`; `loginAttempts`; `verificationCode`; profile fields | Foundation for ReUseHub users + reputation (see Reuse Mapping). |
| `postModel.js` | `MarketplacePost` | `userId` → `User`; `title`; `moderationStatus` enum `pending`/`approved`/`rejected`; `status` enum `active`/`archived`/`deleted`; `customFields` (Map) | The product/listing model. No `listingType`, `condition`, `price`, `category`, or `location` fields as first-class schema fields (see Reuse Mapping). |
| `categoryModel.js` | `Category` | `name` (unique), `description`, `parentCategory` → `Category` | Matches the ReUseHub category spec (name/description/parent) almost exactly. |
| `markModel.js` | `Bookmark` | `postId` → `MarketplacePost`, `userId` → `User` | This is the wishlist/bookmark feature. |
| `messageModel.js` | `Message` | `senderId` → `User`, `receiverId` → `User`, `text`, `image` | Direct-message model; no conversation entity (see Reuse Mapping). |
| `notificationModel.js` | `Notification` | `userId` → `User`, `message`, `isRead`, `createdAt` | No `type` field yet. |
| `orderModel.js` | `Order` | `buyerId`, `sellerId` → `User`; `products[]` with `productId` → **`Product`** and `quantity`; `totalAmount`; `status` enum `pending`/`shipped`/`delivered`/`cancelled` | **Broken ref:** the schema references a model named `Product`, but the post model is registered as `MarketplacePost`. Population of `products.productId` cannot resolve. |
| `transactionModel.js` | `Transaction` | `orderId` → `Order`; `paymentMethod` enum `credit_card`/`paypal`/`cod`; `status` enum `pending`/`completed`/`failed` | Payment-oriented; ReUseHub MVP has no online payment (see Reuse Mapping). |
| `index.js` | — | Sequelize registry | Broken; to be removed in Phase 1. |

### 4.4 Routes (`Backend/routes/`)

Only `PostRoute` is mounted. The full route surface that exists on disk:

| Router | Intended mount | Endpoints found | Auth coverage |
|---|---|---|---|
| `PostRoute.js` | `/api/post` ✅ mounted | `GET /allProducts`, `POST /posts` | Not verified as protected. |
| `AuthRoute.js` | not mounted | `POST /register`, `POST /login`, `POST /logout`, `GET /data/role`, `POST /verify-email`, `GET /check`, `GET /check-status`, `POST /forgot-password`, `POST /reset-password-from-forget/:token`, `POST /reset-password/:token`, `POST /check-password` | Mixed; several use `protectRoute`. |
| `UserRoute.js` | not mounted | `PUT /update-profile`, `PUT /update-profile-info`, `GET /profile/:userId`, `PUT /:id/follow`, `PUT /:id/unfollow`, `GET /:targetUserId/is-following`, `PUT /change-role` | `follow`/`unfollow`/`is-following` have **no** `protectRoute`. |
| `MessageRoute.js` | not mounted | `GET /users`, `GET /contacts`, `GET /:id`, `POST /send/:id`, `DELETE /:messageId`, `GET /chat/:userId` | `DELETE /:messageId` and `GET /chat/:userId` have **no** `protectRoute`. |
| `TransactionRoute.js` | not mounted | `POST /`, `GET /`, `GET /:id`, `PUT /:id`, `GET /check` | **No endpoint uses `protectRoute`.** Also, `GET /check` is declared after `GET /:id`, so Express will match `/check` as an `:id` first — the status-check handler is unreachable as written. |
| `test.cs` | — | — | Stray C# file inside `routes/`; dead weight, should be removed. |

### 4.5 Controllers (`Backend/Controllers/`)

| Controller | ORM used (from imports) | Status |
|---|---|---|
| `AuthController.js` | Mongoose (`UserModel`, `bcryptjs`, `generateToken` from `lib/util.js`, `nodemailer`, `crypto`) | Plausibly functional once routes are mounted and Mongoose is connected. |
| `AccountController.js` | Mongoose (`UserModel`) | Backs `UserRoute`. |
| `AdminController.js` | Mongoose | **Broken import:** `import UserModel from "../models/userModel"` — missing the `.js` extension, which fails under Node ESM. Also orphaned: **no admin router exists** in `routes/`. |
| `MessageController.js` | Mongoose + `socket.io` (`lib/socket.js`) + Cloudinary | Backs `MessageRoute`; realtime send path exists. |
| `PostController.js` | **Mixed** | **Broken:** uses Sequelize-style `UserModel.findByPk(...)` on a Mongoose model and references an undefined `PostModel` variable in `createPost`; other handlers use Mongoose (`find().populate()`). Must be rewritten to pure Mongoose. |
| `TransactionController.js` | Mongoose (`TransactionModel`) | Backs `TransactionRoute`; no auth enforced at route level. |

### 4.6 Libraries (`Backend/lib/`)

| File | Role | Notes |
|---|---|---|
| `check.js` | **The auth middleware actually used.** Exports `protectRoute`: reads JWT from the **`jwt` cookie**, verifies with `JWT_SECRET`, loads the user via Mongoose `findById`, sets `req.user`. Also exports a `checkUserStatus` handler that duplicates one in `AuthController`. | Cookie-based session model. |
| `auth.js` | Exports `authenticateToken`: Bearer-token JWT middleware (`Authorization` header). | **Not imported by any route file read in this audit** — dead/duplicate auth path. Two parallel auth mechanisms exist; only the cookie one is wired. |
| `util.js` | `generateToken` (used by `AuthController`) | Token issuing helper. |
| `cloudinary.js` | Cloudinary configuration | Used for image uploads. |
| `multer.js` | Multer upload setup | Used for post images. |
| `sendEmail.js` | Email helper (nodemailer) | Verification / password-reset mail. |
| `socket.js` | Socket.IO server setup, `getReceiverSocketId`, `io` export | Realtime messaging backbone. |

There is **no centralized error-handling middleware, no request-validation layer, and no structured logging** in the audited backend code. Error handling is per-controller `try/catch` with ad-hoc response shapes, so API responses are not consistent across endpoints.

---

## 5. Frontend Inventory

### 5.1 App shell and routing

- Entry `src/index.js` renders a `RouterProvider` only — **no `MantineProvider` is mounted at the root**, despite Mantine being a dependency (components that require the provider will fail or fall back depending on usage; this needs a runtime check in Phase 2).
- `src/App.js` is the root layout: `Navbar` (top), `Sidebar` (left), `<Outlet/>` main content (`flex-1 p-7`), a permanently mounted `FullSizeChat`, and `react-hot-toast` `Toaster`. On mount it calls `checkAuth()` and shows a full-screen spinner while auth is being checked.
- Route guards are implemented in `src/routes/index.js` as `PrivateRoute` (requires `authUser` in the Zustand auth store) and `PublicRoute` (redirects logged-in users away from login/register). **There is no role-based guard**: the `/admin` tree is wrapped only in `PrivateRoute` (any logged-in user can open it), and `/settings` (the admin Setting component) and `/confirm` are mounted with **no guard at all**.

### 5.2 Route map (`src/routes/index.js`)

| Path | Component | Guard |
|---|---|---|
| `/home` | `pages/home/Home` | Private |
| `/search` | `components/Another/SearchPage` | Private |
| `/login`, `/register` | `pages/Auth/Login`, `Register` | Public |
| `/forget-password`, `/reset-password/:token` | `pages/Auth/ForgetPw`, `ResetPw` | none |
| `/profile` | `components/Profile/Profile` | Private |
| `/user/:userId` | `components/Profile/UProfile` | Private |
| `/post` | `components/Post/Posts` | Private |
| `/post/:id` | `components/Post/PostDetail` | Private |
| `/input/create-post` | `components/Post/PostShare` | Private |
| `/create-post` | `components/Post/CategorySelection` | none |
| `/transactions` | `components/Transaction/Transaction` | Private |
| `/confirm` | `components/Admin/Confirm` | **none** |
| `/settings` | `components/Admin/Setting` | **none** |
| `/admin` → `posts`, `users` | `components/Admin/AdminLayout` + `Post`, `User` | Private (no role check) |
| `/` (root) | `App` layout | — (no index route to a public landing page was found in the audited portion) |

Notable: there is **no public/landing route** — home is behind login. ReUseHub's spec expects public Home/Explore pages; see Reuse Mapping.

### 5.3 Pages

| Directory | Contents |
|---|---|
| `pages/Auth` | `Login.jsx`, `Register.jsx`, `ForgetPw.jsx`, `ResetPw.jsx`, `Auth.css` (empty file — see §6.2) |
| `pages/Chat` | `Chat.jsx`, `FullSizeChat.jsx`, `Chat.css` |
| `pages/Home` **and** `pages/home` | Both directories exist, each containing a `Home.jsx` (see §6.3) |
| `pages/Post` | `Post_Share.jsx` (the routed create-post flow lives in `components/Post` instead) |

### 5.4 Components

| Group | Contents / role |
|---|---|
| `Admin` | `AdminLayout.jsx`, `AdminSidebar.jsx`, `Post.jsx` (post moderation list), `User.jsx` (user management), `Setting.jsx` + `Setting.css`, `Confirm.jsx`. A working skeleton for the admin area — the seed of the ReUseHub Admin Dashboard. |
| `Navigation` | `Navbar.jsx`, `Sidebar.jsx` — the global chrome the Dashboard must visually match. |
| `Post` | `Posts.jsx`, `PostDetail.jsx`, `PostShare.jsx`, `CategorySelection.jsx` — listing feed, detail, creation flow. |
| `Profile` | `Profile.jsx`, `UProfile.jsx` |
| `ChatBox` | Chat UI components used by the chat pages. |
| `Transaction` | `Transaction.jsx` — transactions page. |
| `Search` / `Another` | Search UI incl. `SearchPage.jsx`. |
| `Modal` | Shared modal components. |

### 5.5 State and API layer

- Zustand stores: `useAuthStore`, `useUserStore`, `useBookmarkStore`, `useMessageStore`, `useTransactionStore`, `userPostStore`.
- `src/lib/axios.js` — shared axios instance used by the stores/components.
- `src/lib/check` (imported by `App.js` as `useCheckUserStatus`) — periodic user-status (blocked) check hook.

---

## 6. Frontend Structural Issues

1. **Empty CSS files:** `src/App.css` and `src/pages/Auth/Auth.css` are **0-byte files** (verified). `App.js` imports `App.css`, so the import is a no-op — any styles the author believed lived there do not exist.
2. **`src/index.css`** contains only the three Tailwind directives; the default CRA body/code font rules are commented out.
3. **Case-duplicate directories:** `src/pages/Home/` and `src/pages/home/` both exist in git, each with its own `Home.jsx`. The router imports from `pages/home/`. On a case-insensitive Windows filesystem these collide; on Linux/CI they are two different files that can silently diverge.
4. **No Tailwind theme:** `tailwind.config.js` has an empty `extend: {}` and no plugins — there are no shared design tokens in Tailwind config (see §7).
5. **Guard gaps:** `/admin` lacks a role check; `/settings` and `/confirm` lack any guard (see §5.1).

---

## 7. Current Design System (evidence for the Dashboard style-preservation requirement)

The spec requires the new Dashboard to reuse the existing design language. What actually exists:

| Token | Evidence |
|---|---|
| Primary colour | **`#007bff`** (Bootstrap-style blue) with darker hover/active **`#0056b3`** — used repeatedly in hand-written CSS (`pages/Chat/Chat.css`, `components/Admin/Setting.css`). Tailwind's `blue-500` (`#3b82f6`) also appears in `components/Navigation/Sidebar.jsx`, so two near-identical blues coexist; `#007bff` is the dominant brand colour in component CSS. |
| Neutrals | Backgrounds `#fff`, `#f9f9f9`, `bg-slate-50`, `bg-gray-100/200`; borders `#e0e0e0`, `#ddd`; text `#333`, `#555`, gray-500/700/800; muted text `#6c757d`, `#888`. |
| Typography | No webfont is loaded. `Setting.css` sets `font-family: Arial, sans-serif`; otherwise the app falls back to Tailwind's default sans stack (the CRA system stack in `index.css` is commented out). |
| Shape / elevation | Hand-written CSS uses small radii and soft shadows `rgba(0,0,0,0.1)`–`rgba(0,0,0,0.2)`; Tailwind utility classes are used elsewhere. No radius token is centralised. |
| Layout pattern | Top `Navbar` + left `Sidebar` + content area; the admin area already repeats this with `AdminLayout` + `AdminSidebar`. Light theme throughout — no dark theme was found. |
| Component libraries | Mantine 7 is available but unconfigured (no provider/theme at root — §5.1); most styling is Tailwind utilities + per-component CSS files. |

**Implication for Phase 3:** the Dashboard must be built with the same ingredients — primary `#007bff`, light theme, Arial/system sans, gray neutrals, Navbar/Sidebar chrome, Tailwind + plain CSS — and must not introduce a new palette, font, or UI framework.

---

## 8. Security Findings

1. **Hardcoded database credentials in source code** — `Backend/config/db.js` contains literal MySQL credentials (values omitted here). Anyone with repo access has them.
2. **`.env` committed to the repository** — `Backend/.env` exists in the git tree. It must be treated as compromised: remove it from the repo **and rotate every secret it contains**. (This audit did not open the file.)
3. **Unauthenticated transaction API** — no endpoint in `TransactionRoute.js` uses `protectRoute`; if mounted as-is, anyone could create/read/update transactions.
4. **Missing auth on individual endpoints** — `UserRoute` follow/unfollow/is-following, `MessageRoute` delete-message and chat fetch run without `protectRoute`.
5. **Frontend authorization gaps** — admin UI routes are guarded by login only, not by role; `/settings` and `/confirm` are unguarded (§5.1). Backend role enforcement is likewise absent (no role/authorization middleware was found; `changeRole` exists as an endpoint but nothing gates admin APIs by role).
6. **Two parallel auth mechanisms** — cookie JWT (`lib/check.js`, wired) and Bearer JWT (`lib/auth.js`, unwired). The duplication invites inconsistency; one must be chosen in Phase 1.
7. **Hardcoded port** — `8080` in `index.js` instead of an environment variable.
8. **No validation layer** — no request-validation library or middleware was found; controllers consume `req.body` directly.
9. **Error responses leak internals** — e.g. `lib/check.js` returns raw error objects in 500 responses (`error: err`).

---

## 9. What Is Missing Entirely (vs. the ReUseHub spec)

- Exchange Requests and Give Requests as first-class entities (no models/routes).
- Reviews / ratings between users (User has followers, but no rating/review model).
- Reports / moderation queue model (Post has `moderationStatus`, but no Report entity).
- Conversation entity (messages are direct sender→receiver pairs only).
- Dashboard statistics/analytics API endpoints (no stats routes exist; the admin UI has no real data endpoints to call yet).
- Listing fields required by the spec: `listingType` (GIVE/SWAP/SELL), `condition`, `price`, `location`, reuse-oriented `status` — not first-class fields on `MarketplacePost`.
- Pagination on list endpoints (not present in the audited controllers).
- Backend tests, CI, deployment documentation.

Details and the per-module disposition are in `REUSE_MAPPING.md`; the remediation sequence is in `MIGRATION_PLAN.md`.

---

## 10. Audit Limitations

- Controllers were skimmed at import/signature level to classify ORM usage, except `PostController`, which was covered in depth. Individual handler logic (other than the issues noted) was not line-audited.
- `Backend/.env` was intentionally **not** opened.
- File contents were read through the GitHub API; `App.css`/`Auth.css` emptiness was confirmed via raw download (HTTP 200, 0 bytes).
- Runtime behaviour (does the server actually boot, does Mantine render without a root provider) was not executed in this phase and must be verified in Phase 1/2.
