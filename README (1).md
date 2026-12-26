# Neuro Spine Care Center

A multi-clinic outpatient appointment booking, consultation, prescription, medical report, and practice analytics platform built with **React 19**, **TanStack Start / TanStack Router**, **Vite**, **Tailwind CSS v4**, **Express 5**, and **PostgreSQL**, deployed on **Vercel**.

- **Live Deployment:** https://patient-queue-system-audit-psi.vercel.app/
- **Repository (`main`):** https://github.com/mubashir-de-veloper/patient-queue-system-audit/tree/main
- **Default Timezone:** `Asia/Karachi` (PKR currency)
- **PWA Manifest:** `display: standalone`, theme `#007e78`

> **Security Note:** No credentials, secrets, or session tokens are stored in this README.

---

## Roles & Portals

The application supports **two active roles** and **two portals**:

| Role | Portal | Home Route |
| --- | --- | --- |
| `patient` | Patient Portal | `/patient/dashboard` |
| `admin` | Clinical Workspace (Doctor / Admin) | `/admin` |

Visiting `/` redirects to `/login`.

---

## Current Features

### Authentication & Account Security
- **Email & Password Sign-In (`/login`)**: Dedicated **Patient** and **Clinic staff** tabs (`admin` accounts sign in via the **Clinic staff** tab and redirect to `/admin`).
- **Patient Registration (`/register`)**: Self-service registration with full name, email, phone, and password.
- **Google OAuth (Patients)**: Initiated via `/api/auth/google/start` with first-time onboarding on `/complete-profile`.
- **Password Recovery (`/forgot-password`, `/reset-password`)**: Email reset request and verification flow; `/reset-password` sets `<meta name="referrer" content="no-referrer">` to protect the reset token.
- **Account Security (`/account` and profile pages)**: Password updates (`PUT /api/account/password`) and 6-digit email OTP password setup/recovery for Google-linked accounts.

### Patient Portal (`/patient/*`)
Single top navigation bar featuring the Neuro Spine Care Center logo, in-app **Notifications** bell, and **Profile** menu (**Book Appointment**, **Profile & Account**, **Sign out**), plus clinic contact phones and support hours in the footer (Mon–Sat, 9:00 AM – 8:00 PM).

- **Dashboard & Appointments (`/patient/dashboard`, `/patient/appointments`)**:
  - View upcoming and past appointments/visits with status badges (`scheduled`, `confirmed`, `completed`, `cancelled`, `no_show`).
  - **Book Appointment** modal: choose an active clinic, pick a date and available time slot (generated from the clinic's working days, hours, and slot duration in `Asia/Karachi`), enter patient age and optional notes/symptoms, and attach supporting documents (`.pdf`, `image/jpeg`, `image/png`).
  - Follow-up guidance sourced from completed visits.
- **Appointment Detail (`/patient/appointment/$appointmentId`)**:
  - View patient details, age, scheduled date/time, symptoms/notes, attached documents (signed download), and linked prescription.
  - Cancel upcoming appointments with confirmation modal.
- **Prescriptions (`/patient/prescriptions`)**:
  - List all completed visits with issued prescriptions.
  - Print / download formatted PDF prescriptions.
- **Profile & Security (`/patient/profile`)**:
  - Update shared patient profile across all clinics (full name, phone, date of birth, gender) and manage password/OTP security.

### Admin Portal — Clinical Workspace (`/admin/*`)
Sidebar navigation with four primary views plus **Profile & Account**:

- **Home Overview (`/admin`)**:
  - **Clinic Distribution** overview across clinics.
  - **Disease / Condition Search** across patients (`Search disease (e.g., fever)...`).
  - **Appointments** view filtered by **Today / Upcoming** and by clinic.
  - **Reschedule** appointments using the live slot picker (`PUT /api/operations/appointments/:id`).
  - Jump straight into a patient's consultation in `/admin/patients`.
- **Clinics & Schedule (`/admin/clinics`)**:
  - Create, edit, and delete (with automatic `?archive=1` fallback when appointments/visits exist) clinics.
  - Configure clinic name, location/address, city, consultation fee (PKR), active status, working days, opening/closing hours, and `slotMinutes` via `/api/admin/doctor-availability`.
- **Patient Consultation (`/admin/patients`)**:
  - Select from active appointments or past consultation records.
  - Start consultations (`POST /api/admin/patients/:id/visits`) and view attached patient reports.
  - **Write Prescription**: enter complaint/reason, diagnosis, medicines & dosage instructions, and select or save reusable follow-up presets (stored locally in `localStorage`).
  - **Medical Reports**: upload (`.pdf`, `image/jpeg`, `image/png`), view, download, and release clinical attachments to the patient.
  - **Complete Consultation** (`POST /api/admin/visits/:visitId/complete`), view formatted printable prescriptions, and download server-generated PDF prescriptions (`/api/admin/visits/:visitId/prescription-pdf` via **PDFKit**).
- **Practice Analytics (`/admin/analytics`)**:
  - Powered by **Recharts** (`LineChart`, `BarChart`, `AreaChart`).
  - **KPIs**: Completed Visits, Scheduled / Pending, Monthly Income (PKR), and Net Profit.
  - **Charts**: Monthly Appointment Trends (weekly selector), Revenue Growth (PKR, past 5 months + current month estimate), Clinic-Wise Revenue (PKR), Weekly Patient Flow, and Profitability by Clinic.
  - **Clinic Operating Expenses**: log monthly expenses per clinic (`PUT /api/admin/expenses`) with incomplete-expense alerts and clinic performance status (`High Performing`, `Profitable`, `Underperforming (Loss)`, `Expense Input Needed`).
- **Profile & Account (`/admin/account`)**:
  - Update doctor branding/details (`GET/PUT /api/admin/branding`) and change password (`PUT /api/account/password`).

### In-App Notifications
- Notification bell fetches `/api/notifications`, refreshes on window focus/visibility, supports marking individual items read (`POST /api/notifications/:id/read`) and marking all read (`POST /api/notifications/read-all`).

---

## Architecture

### Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, **TanStack Start** (SPA/prerendered shell), **TanStack Router** |
| Build & Bundling | **Vite 8** + Rolldown, TypeScript 5.8, LightningCSS |
| Styling & UI | **Tailwind CSS v4** (OKLCH theme tokens), Radix UI primitives, Lucide React, Sonner toasts, `@fontsource/manrope` |
| Charts | **Recharts** |
| Backend API | **Express 5** (serverless entry at `api/server.ts` on Vercel), Zod validation, `bcryptjs` |
| Database | **PostgreSQL** (`pg`) — Supabase-compatible migrations in `supabase/migrations/` |
| PDF Generation | **PDFKit** (server-generated prescription PDFs) |
| Hosting | **Vercel** (`regions: ["sin1"]`, API rewrite `/api/:path* → /api/server`) |
| Testing | Vitest + React Testing Library (`src/test/`) & Node `--test` (`server/test/`) |

### Active Route Map

```text
/                                    → redirects to /login
/login                               → Patient & Admin sign-in
/register                            → Patient registration
/forgot-password                     → Password reset request
/reset-password                      → Set new password (no-referrer meta)
/complete-profile                    → Google OAuth onboarding
/account                             → Account security & OTP password setup

Patient Portal
/patient                             → redirects to /patient/dashboard
/patient/dashboard                   → Appointments, booking modal & history
/patient/appointments                → Appointments & booking view
/patient/appointment/$appointmentId  → Appointment detail, cancel & prescription
/patient/prescriptions               → Prescriptions list & print/PDF
/patient/profile                     → Shared profile & security

Admin Portal (Clinical Workspace)
/admin                               → Home overview, clinic distribution & reschedule
/admin/clinics                       → Clinic CRUD & weekly schedule management
/admin/patients                      → Consultations, prescriptions & medical reports
/admin/analytics                     → Recharts analytics & operating expenses
/admin/account                       → Doctor branding & password settings
```

### API & Data Flow
- All client requests use `src/api/client.ts` with `credentials: "include"` (`HttpOnly` `queuecare_session` cookie), a 15-second `AbortController` timeout, and the CSRF header `X-QueueCare-Request: 1` on state-changing requests.
- Standard JSON response envelope: `{ success: true, data: ... }` or `{ success: false, error: { code, message } }`.
- Client caching uses in-memory stale-while-revalidate state with focus/visibility refresh and window events (`queuecare:refresh`, `queuecare:clear-cache`, `queuecare:clinics`, `queuecare:appointments-updated`).
- Medical reports and appointment attachments upload directly to private object storage via presigned `PUT` URLs (`src/lib/private-upload.ts`, `x-upsert: false`, 60-second timeout, progress tracking), followed by `/complete` (and `/release` for clinical documents).

---

## Active API Endpoints

All endpoints are prefixed with `/api`. Non-GET/HEAD/OPTIONS requests require `X-QueueCare-Request: 1`.

### Auth & Account
- `GET /auth/me` · `POST /auth/login` · `POST /auth/register` · `POST /auth/logout`
- `POST /auth/google/start` · `GET /auth/google/callback` · `GET /auth/google/profile` · `POST /auth/google/complete`
- `POST /auth/forgot-password` · `POST /auth/verify-reset` · `POST /auth/reset-password`
- `GET /account` · `PUT /account/password`
- `POST /account/password-otp/send` · `POST /account/password-otp/verify` · `PUT /account/password-otp`

### Clinics & Availability
- `GET /clinics` (public, active clinics only)
- `GET /appointments/available-slots?clinicId=&date=&exclude=`

### Patient Portal
- `GET /patient/summary` *(see Known Issues)*
- `GET /patient/appointments` · `POST /patient/appointments` · `POST /patient/appointments/:id/cancel`
- `GET /appointments/:id/context`
- `GET /patient/visits` · `GET /patient/visits/:id` · `GET /patient/prescriptions`
- `GET /patient/visits/:id/prescription-pdf`
- `GET /patient/profile` · `PUT /patient/profile`

### Admin Portal
- `GET /admin/today?clinicId=`
- `GET /admin/clinics` · `POST /admin/clinics` · `PUT /admin/clinics/:id` · `DELETE /admin/clinics/:id[?archive=1]`
- `GET /admin/doctor-availability?clinicId=` · `PUT /admin/doctor-availability?clinicId=`
- `GET /admin/appointments?clinicId=` · `PUT /operations/appointments/:id`
- `GET /admin/consultation-patients` · `GET /admin/patients` · `GET /admin/patients/search`
- `GET /admin/patients/:id/record` · `POST /admin/patients/:id/visits`
- `GET /admin/visits/:visitId` · `POST /admin/visits/:visitId/complete` · `GET /admin/visits/:visitId/prescription-pdf`
- `GET /admin/analytics?clinicId=&from=&to=&status=`
- `GET /admin/expenses?month=` · `PUT /admin/expenses`
- `GET /admin/branding?clinicId=` · `PUT /admin/branding?clinicId=`

### Documents, Attachments & Notifications
- `GET /appointments/:id/attachments` · `POST /appointments/:id/attachments` · `POST /appointment-attachments/:id/complete` · `GET /appointment-attachments/:id/download` · `DELETE /appointment-attachments/:id`
- `GET /documents?clinicId=&patientId=` · `POST /documents/upload` · `POST /documents/:id/complete` · `PUT /documents/:id/release` · `GET /documents/:id/download` · `DELETE /documents/:id/pending`
- `GET /notifications` · `POST /notifications/:id/read` · `POST /notifications/read-all`

---

## Security Posture

Verified live against `https://patient-queue-system-audit-psi.vercel.app/`:
- **Cookies:** `queuecare_session` uses `HttpOnly`, `Secure`, `SameSite=Lax`, and `Path=/`.
- **CSRF & Origin Guard:** `server/app.ts` validates request `Origin` (`403 INVALID_ORIGIN`) and enforces `X-QueueCare-Request: 1` on mutating API calls (`403 INVALID_REQUEST`).
- **Role & Portal Separation:** Cross-portal sign-ins return `403 WRONG_PORTAL`; cross-role API calls return `403 FORBIDDEN`; unauthenticated protected API calls return `401 UNAUTHENTICATED`.
- **Headers:** `X-Content-Type-Options: nosniff` and `Cache-Control: no-store` are set by Express on API responses, and `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` is served on Vercel.
- **Input Validation:** Zod validation server-side plus client-side XSS/SQLi allowlist validation in `src/domain/input-validation.ts`.

---

## Known Issues & Live Audit Notes

Verified on **2026-12-26** using both the admin and patient test accounts (non-destructive read checks only):

1. **`GET /api/patient/summary` returns HTTP `500 INTERNAL_ERROR`** on the live deployment (tested with and without `?date=`). The patient dashboard degrades gracefully by falling back to `/api/patient/visits` for follow-up guidance, so the page still renders. In source (`server/routes/final.ts`), the handler still queries legacy tables/columns—check Vercel server logs to pinpoint the failing query.
2. **Test data hygiene:** The live database contains test/audit records (such as `<script>alert(1)</script>` and placeholder names) that should be removed before production use.
3. **HTML security headers:** Consider adding `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, and `Referrer-Policy` headers on HTML routes via `vercel.json`.

---

## Local Development & Scripts

### Environment Variables
Core variables read by the server (`api/server.ts`, `server/`):

```env
DATABASE_URL=               # PostgreSQL connection string (required on Vercel)
APP_URL=                    # Canonical app URL (used for CORS & OAuth callbacks)
PORT=3001                   # Local API server port
EMAIL_PROVIDER=             # Email provider for reset/OTP delivery
EMAIL_API_KEY=              # Email provider API key
EMAIL_FROM=                 # Sender address
SUPABASE_URL=               # Supabase project URL (storage / recovery OTP)
SUPABASE_SERVICE_ROLE_KEY=  # Supabase server key (or SUPABASE_SECRET_KEY)
SUPABASE_ANON_KEY=          # Supabase anon key (or SUPABASE_PUBLISHABLE_KEY)
```

*(Vercel also supplies `VERCEL`, `VERCEL_URL`, and `VERCEL_PROJECT_PRODUCTION_URL` automatically.)*

### Useful Commands

```bash
npm install                # Install dependencies
npm run dev                # Start local demo environment (scripts/demo.mjs)
npm run dev:client         # Start Vite client dev server (127.0.0.1:5174, proxies /api)
npm run dev:server         # Start Express API server (reads .env.local)
npm run build              # Production build (dist/client)
npm run preview            # Preview production build
npm run typecheck          # TypeScript check (tsc --noEmit)
npm run lint               # ESLint check
npm test                   # Run frontend Vitest suite
npm run test:backend       # Run backend node --test suite
npm run supabase:setup     # Provision/configure Supabase resources
```
