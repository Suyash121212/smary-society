# GateSync — Smart Society Management Application

A full-stack, production-ready, responsive **Smart Society Management Application** inspired by **MyGate** and **NoBrokerHood**, built with strict backend Role-Based Access Control (RBAC), normalized PostgreSQL storage, JWT authentication, Zod validation, and Multer file uploads.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend (`client/`)** | React 18, Vite, TypeScript, Tailwind CSS, React Router v6, Axios, Lucide Icons |
| **Backend (`server/`)** | Node.js, Express.js, TypeScript, PostgreSQL (`pg`), Zod, `bcrypt`, `jsonwebtoken`, Multer, Helmet, CORS |
| **Database** | PostgreSQL with normalized schema (`server/src/db/schema.sql`) and idempotent seed script (`server/src/db/seed.ts`) |

---

## Folder Structure

```text
smart-society/
├── README.md
├── .gitignore
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── uploads/                       # Local uploads served statically at /uploads
│   └── src/
│       ├── app.ts                     # Express app, middleware & routes
│       ├── index.ts                   # Server entrypoint & graceful shutdown
│       ├── config/
│       │   ├── db.ts                  # pg Pool & query helper
│       │   └── env.ts                 # Zod-validated environment configuration
│       ├── db/
│       │   ├── schema.sql             # Normalized PostgreSQL schema + indexes + triggers
│       │   ├── migrate.ts             # Migration runner script
│       │   └── seed.ts                # Idempotent sample data & credentials
│       ├── middleware/
│       │   ├── auth.ts                # authenticate (JWT) & authorize(...roles) RBAC
│       │   ├── errorHandler.ts        # AppError, asyncHandler & centralized error handler
│       │   ├── upload.ts              # Multer disk storage, MIME/extension & size checks
│       │   └── validate.ts            # Zod request validation (body/query/params)
│       ├── modules/
│       │   ├── announcements/         # Notices CRUD, targeting & read receipts
│       │   ├── auth/                  # Login & /me profile
│       │   ├── complaints/            # Helpdesk tickets, images & comment threads
│       │   ├── dashboard/             # Role-scoped KPI summaries
│       │   ├── users/                 # Directory management & resident flat lookup
│       │   └── visitors/              # Pre-approve, walk-in, approval, check-in/out
│       ├── types/
│       └── utils/
└── client/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx                    # Role-protected routes
        ├── context/                   # AuthContext & ToastContext
        ├── lib/                       # Axios instance, interceptors & formatters
        ├── components/
        │   ├── layout/                # AppLayout (responsive drawer + sidebar) & ProtectedRoute
        │   ├── shared/                # StatCard & StatusBadge
        │   └── ui/                    # Button, Card, Input, Select, Modal, ConfirmModal, etc.
        └── pages/
            ├── LoginPage.tsx          # Login form + quick demo credential cards
            ├── resident/              # Dashboard, Visitors, Complaints, Announcements
            ├── security/              # Mobile-first Gate Console & Society Notices
            └── admin/                 # Dashboard, Visitors, Complaints, Announcements, Directory
```

---

## Sample Login Credentials

Seeded automatically by `npm run db:seed`:

| Role | Email | Password | Details |
| --- | --- | --- | --- |
| **Admin** | `admin@society.com` | `Admin@123` | Society Admin (full access) |
| **Resident 1** | `resident@society.com` | `Resident@123` | Ananya Verma — Block A, Flat 101 |
| **Resident 2** | `priya@society.com` | `Resident@123` | Priya Nair — Block B, Flat 204 |
| **Resident 3** | `karan@society.com` | `Resident@123` | Karan Mehta — Block C, Flat 302 |
| **Security** | `security@society.com` | `Security@123` | Vikram Singh — Gate Console |

> On the `/login` screen, click any **Quick Demo Credentials** card to auto-fill email and password.

---

## Local Setup & Run Instructions

### 1. Prerequisites
- **Node.js** 18+ (tested on Node 24)
- **PostgreSQL** 14+ running locally

### 2. Create the PostgreSQL Database

```sql
CREATE DATABASE smart_society;
```

### 3. Configure & Start the Backend (`server/`)

```bash
cd server
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL and a strong JWT_SECRET

npm install
npm run db:migrate      # Applies src/db/schema.sql
npm run db:seed         # Inserts sample users, visitors, complaints & announcements
npm run dev             # Starts API server at http://localhost:5000
```

You can also apply the schema directly with `psql`:

```bash
psql -U postgres -d smart_society -f src/db/schema.sql
```

### 4. Configure & Start the Frontend (`client/`)

Open a second terminal:

```bash
cd client
cp .env.example .env
npm install
npm run dev             # Starts Vite dev server at http://localhost:5173
```

The Vite dev server proxies `/api` and `/uploads` requests directly to `http://localhost:5000`.

### 5. Production Builds

```bash
# Backend build
cd server && npm run build

# Frontend build
cd client && npm run build
```

---

## REST API Summary

All endpoints except `/api/auth/login` and `/api/health` require `Authorization: Bearer <JWT>`.
Strict RBAC is enforced server-side via `authenticate` + `authorize(...roles)` middleware, plus row-level ownership checks for residents.

### Health & Auth
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health check |
| `POST` | `/api/auth/login` | Public | Authenticate user, returns JWT + safe user profile |
| `GET` | `/api/auth/me` | All authenticated | Get currently authenticated user |
| `GET` | `/api/dashboard/summary` | All authenticated | Role-scoped dashboard KPIs & recent items |

### Users & Directory
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/users` | `admin` | List users (filters: `?role=`, `?block=`, `?search=`) |
| `POST` | `/api/users` | `admin` | Create resident or security account |
| `GET` | `/api/users/lookup` | `security`, `admin` | Lookup resident by `?block=&flat_no=` for walk-in registration |

### Feature 1: Visitor Management
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/visitors` | `admin`, `resident`, `security` | Role-scoped visitor list (`?flat=`, `?block=`, `?date=`, `?status=`, `?search=`) |
| `POST` | `/api/visitors/pre-approve` | `resident` | Pre-approve expected visitor (`status = approved`) |
| `POST` | `/api/visitors/walk-in` | `security` | Register walk-in visitor (`status = pending`) |
| `PATCH` | `/api/visitors/:id/approval` | `resident` (owner only) | Approve or reject a pending walk-in request |
| `PATCH` | `/api/visitors/:id/check-in` | `security` | Check in an `approved` visitor with timestamp |
| `PATCH` | `/api/visitors/:id/check-out` | `security` | Check out a `checked_in` visitor with timestamp |

### Feature 2: Complaints & Service Requests
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `POST` | `/api/complaints` | `resident` | Create complaint (`multipart/form-data`, optional `image` ≤ 5 MB) |
| `GET` | `/api/complaints` | `resident`, `admin` | Resident: own only; Admin: all (`?category=`, `?status=`, `?priority=`) |
| `GET` | `/api/complaints/:id` | `resident` (owner only), `admin` | Complaint details with ordered comments |
| `PATCH` | `/api/complaints/:id` | `admin` | Assign personnel, update status/priority, add resolution comment |
| `POST` | `/api/complaints/:id/comments` | `resident` (owner only), `admin` | Add follow-up comment or post-resolution feedback |

### Feature 3: Society Announcements & Notices
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/announcements` | `admin`, `resident`, `security` | Admin: all + read counts; Resident: published (`ALL` or own block) + `is_read` |
| `POST` | `/api/announcements` | `admin` | Create Draft/Published notice (`multipart/form-data`, optional `attachment` ≤ 10 MB) |
| `PUT` | `/api/announcements/:id` | `admin` | Edit notice details, replace attachment, or publish draft |
| `DELETE` | `/api/announcements/:id` | `admin` | Delete announcement and remove attachment file |
| `POST` | `/api/announcements/:id/read` | `resident` | Upsert read receipt into `announcement_reads` |
