# ReUseHub — Give Things a Second Life

ReUseHub is a community marketplace for reusing pre-owned items. Instead of
throwing usable things away, people can **give them away for free (GIVE)**,
**swap them with others (SWAP)**, or **sell them second-hand (SELL)** — and
track the positive impact of keeping items in circulation.

ReUseHub was built by transforming an existing student marketplace codebase
("MarketPlace") rather than starting from scratch: the original
authentication, posting, chat and admin foundations were audited, repaired
and extended. See [`docs/CODEBASE_AUDIT.md`](docs/CODEBASE_AUDIT.md),
[`docs/REUSE_MAPPING.md`](docs/REUSE_MAPPING.md) and
[`docs/MIGRATION_PLAN.md`](docs/MIGRATION_PLAN.md) for the full audit trail.

## Key Features

- **Three listing types** — GIVE (free), SWAP (exchange) and SELL, with
  per-type price rules (GIVE is always 0, SELL requires a price).
- **Product discovery** — server-side search (MongoDB text index), filters
  (listing type, condition, category, location), sorting and pagination.
- **Give & exchange workflows** — request inbox/outbox with a strict status
  machine (`PENDING → ACCEPTED/REJECTED/CANCELLED → COMPLETED`),
  duplicate-request protection, ownership and availability checks, and
  automatic reservation/completion of the involved listings.
- **Reviews & reputation** — after a completed exchange, both parties can
  rate each other; profiles show the real average rating and review history.
- **Realtime chat** with read status and per-contact unread badges
  (Socket.IO), plus in-app notifications for transaction events.
- **Dashboards fed by real data only** — Admin dashboard (users, listings,
  moderation queue, reports, growth charts), User dashboard (my listings,
  wishlist, transactions) and a Sustainability dashboard (items reused,
  given and exchanged — counted from completed listings/requests, never
  estimated with invented coefficients).
- **Reports & moderation** — users can report listings; admins review
  reports and moderate posts (approve/reject/hide). An AI assist can flag
  suspicious posts, but the final decision always belongs to the admin.
- **Optional AI features (Groq)** — description suggestions from
  user-provided facts or a product photo, natural-language search parsing
  into real filters, and moderation assistance. Without a `GROQ_API_KEY`
  the AI endpoints honestly return `503 AI_NOT_CONFIGURED`.

## Screenshots

Screenshots will be added from the running application (homepage, explore,
product detail, user dashboard, admin dashboard, exchange flow). No
placeholder or stock imagery is used in this section on purpose.

## Technology Stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 19 (Create React App), React Router 7, Zustand, Axios, Tailwind CSS 3, Socket.IO Client |
| Backend  | Node.js (ESM), Express 4, Mongoose 8, Socket.IO, JWT cookie auth (bcryptjs) |
| Database | MongoDB (Mongoose models; text + compound indexes) |
| Media    | Cloudinary (listing images), Multer |
| Email    | Nodemailer (verification / password reset) |
| AI       | Groq API — `openai/gpt-oss-120b` (text), `qwen/qwen3.8-27b` (vision), optional |
| Tests    | Custom smoke suite on `mongodb-memory-server` (50 end-to-end checks) |

## Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (React CRA)"]
        UI["Pages & Components<br/>Explore · Post Detail · Dashboards · Chat"]
        Store["Zustand stores"]
        UI --> Store
    end
    subgraph Server["Backend (Express)"]
        Routes["REST routes<br/>/api/auth /api/post /api/exchange<br/>/api/message /api/stats /api/admin<br/>/api/reports /api/notifications /api/ai"]
        Controllers["Controllers + middleware<br/>protectRoute (JWT cookie) · requireAdmin"]
        Socket["Socket.IO realtime chat"]
        Routes --> Controllers
    end
    DB[("MongoDB<br/>Users · MarketplacePost · ExchangeRequest<br/>Review · Message · Notification · Report · Bookmark · Category · Order · Transaction")]
    Cloud["Cloudinary<br/>image storage"]
    Groq["Groq API (optional)<br/>describe · search-parse · moderation"]

    Store -->|"HTTP (cookie auth)"| Routes
    Store -->|"WebSocket"| Socket
    Controllers --> DB
    Controllers --> Cloud
    Controllers --> Groq
```

## Project Structure

```
MarketPlace/
├── Backend/                  # Express + Mongoose API
│   ├── config/db.js          # MongoDB connection (env-driven, fails loudly)
│   ├── Controllers/          # Auth, Account, Post, Transaction, Message,
│   │                         # Admin, Stats, Exchange, Report, AI
│   ├── models/               # Mongoose schemas (User, MarketplacePost, ...)
│   ├── routes/               # auth/user/post/message/transaction/admin/
│   │                         # stats/exchange/reports/notifications/ai
│   ├── lib/                  # auth helpers, socket, cloudinary, groq, multer
│   ├── scripts/smoke-test.js # end-to-end smoke suite (in-memory MongoDB)
│   └── index.js              # app bootstrap (mounts all routes)
├── frontend/                 # React CRA app
│   └── src/
│       ├── components/       # Navigation, Post, ChatBox, Admin, Dashboard, ...
│       ├── pages/            # Auth, Chat, Home, Post
│       ├── store/            # Zustand stores (API-backed)
│       ├── lib/              # axios instance, listing labels
│       └── routes/           # router with role-based guards
└── docs/                     # Phase 0 audit, reuse mapping, migration plan
```

## Installation

Prerequisites: Node.js 18+, a MongoDB instance (local or Atlas).

### 1. Clone

```bash
git clone https://github.com/HoSuTrungNguyen3105/MarketPlace.git
cd MarketPlace
```

### 2. Backend

```bash
cd Backend
cp .env.example .env   # fill in MONGODB_URI, JWT_SECRET, Cloudinary, ...
npm install
npm start              # nodemon index.js — API on http://localhost:5000
```

The server refuses to boot silently without a database: if MongoDB is
unreachable it prints a clear `[DB]` error and exits.

### 3. Frontend

```bash
cd ../frontend
npm install
npm start              # http://localhost:3000
```

The frontend expects the API at `http://localhost:5000/api`
(see `frontend/src/lib/axios.js`).

## Environment Variables

Defined in [`Backend/.env.example`](Backend/.env.example) — never commit a
real `.env` file.

| Variable | Purpose |
|----------|---------|
| `MONGODB_URI` | MongoDB connection string (legacy alias `MONGO_URL` also accepted) |
| `MONGODB_DATABASE` | Database name (applied via Mongoose `dbName`) |
| `JWT_SECRET` / `JWT_KEY` | JWT signing secrets for cookie auth |
| `PORT` | API port (default `5000`) |
| `CLIENT_URL` / `FRONTEND_URL` | Frontend origin for CORS and email links |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image uploads |
| `EMAIL_USER`, `EMAIL_PASS` | Gmail account for verification/password emails |
| `GROQ_API_KEY` | Optional — enables `/api/ai/*` (503 when missing) |
| `GROQ_TEXT_MODEL`, `GROQ_VISION_MODEL` | Optional model overrides |

## API Documentation

Base URL: `http://localhost:5000/api`. Authentication is a JWT stored in an
`httpOnly` cookie (`jwt`) issued by `/api/auth/login`.

| Area | Endpoints (highlights) |
|------|------------------------|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/check`, password reset & email verification |
| Users | `GET /user/profile/:userId`, `PUT /user/update-profile`, follow/unfollow, role change |
| Posts | `GET /post/allProducts?q=&category=&listingType=&condition=&location=&sort=&page=&limit=`, `POST /post/posts`, `GET/PUT/DELETE /post/:id`, `GET /post/user/:userId`, bookmarks (`POST /post/bookmark`, `GET /post/bookmarks`), `POST /post/report/:postId` |
| Exchange | `POST /exchange/requests`, `GET /exchange/requests?box=inbox\|outbox`, `PATCH /exchange/requests/:id/status`, `POST /exchange/reviews`, `GET /exchange/reviews/user/:userId` |
| Transactions | Legacy order/payment flow under `/transaction` (SELL) |
| Messages | `GET /message/users` (with `unreadCount`), `GET /message/:id`, `POST /message/send/:id`, realtime via Socket.IO |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| Reports | `POST /reports`, admin: `GET /reports`, `PATCH /reports/:id/status` |
| Stats | `GET /stats/me`, `GET /stats/sustainability`, admin: `GET /stats/admin` |
| Admin | `GET /admin/users`, `GET /admin/sellers`, block/ban, `PATCH /admin/posts/:postId/moderation`, `DELETE /admin/posts/:postId` |
| AI | `POST /ai/describe`, `POST /ai/search-parse`, `GET /ai/matches/:postId`, admin: `POST /ai/moderate`, `GET /ai/flags` |

There is no Swagger/OpenAPI UI at the moment.

## Testing

```bash
cd Backend
npm run smoke   # boots the real server against in-memory MongoDB, 50 checks
```

The smoke suite covers auth, post CRUD + filters + search, stats
permissions, admin moderation, the full give/exchange lifecycle (including
duplicate protection and post status transitions), reviews, notifications,
bookmarks, message read status, reports, and the AI endpoints' behaviour
when no API key is configured.

Frontend production build: `cd frontend && npm run build`.

## Features Roadmap

**Completed**
- MongoDB/Mongoose migration completed (legacy Sequelize/MySQL removed)
- ReUseHub branding + GIVE/SWAP/SELL listings, filters, search, pagination
- Admin / User / Sustainability dashboards on real data
- Give & exchange request lifecycle, reviews, notifications
- Chat read status, reports workflow, reputation from real reviews
- AI describe / natural-language search / swap matching / moderation assist
- End-to-end smoke test suite

**In Progress**
- Category management API (categories are currently a validated numeric
  reference list on the frontend; a `Category` model already exists)
- Screenshot set for this README from the running app

**Planned**
- Online payment for SELL orders
- Location-based "nearby" discovery using the stored `geoLocation`
- Email verification enforcement at login
- OpenAPI/Swagger documentation

## Contributing

1. Create a feature branch from `main` (do not commit directly to `main`).
2. Keep changes scoped, reuse existing components and styles — the
   marketplace's original design system (primary `#007bff`, light theme)
   must not be replaced.
3. Run `npm run smoke` in `Backend/` and `npm run build` in `frontend/`
   before opening a pull request.
4. Never commit `.env` files, credentials or `node_modules`.

## License

All rights reserved. This repository does not currently include an
open-source license file; the `ISC` string in `Backend/package.json` is a
leftover scaffold default and has not been confirmed as the project's
license.
