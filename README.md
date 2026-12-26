# Neuro Spine Care Center

A multi-clinic outpatient appointment booking, consultation, prescription, medical report, and practice analytics platform built with **React 19**, **TanStack Start / TanStack Router**, **Vite**, **Tailwind CSS v4**, **Express 5**, and **PostgreSQL**, deployed on **Vercel**.

- **Live Deployment:** https://patient-queue-system-audit-psi.vercel.app/
- **Default Timezone:** `Asia/Karachi` (PKR currency)
- **PWA Manifest:** `display: standalone`, theme `#007e78`

> **Security Note:** No credentials, secrets, or session tokens are stored in this repository or README.

---

## Roles & Portals

The application supports **two active roles** and **two portals**:

| Role | Portal | Home Route |
| --- | --- | --- |
| `patient` | Patient Portal | `/patient/dashboard` |
| `admin` | Clinical Workspace (Doctor / Admin) | `/admin` |

Visiting `/` redirects to `/login`.

---

## Features

### Authentication & Account Security
- **Email & Password Sign-In (`/login`)**: Dedicated **Patient** and **Admin** tabs (`portal: "patient" | "admin"`; the API also accepts `"staff"` for backward compatibility with older clients and permits only `admin` accounts).
- **Patient Registration (`/register`)**: Self-service registration with full name, email, phone, and password.
- **Google OAuth (Patients)**: Initiated via `/api/auth/google/start` with first-time onboarding on `/complete-profile`.
- **Password Recovery (`/forgot-password`, `/reset-password`)**: Email reset request and verification flow; `/reset-password` sets `<meta name="referrer" content="no-referrer">` to protect the reset token.
- **Account Security (`/account` and profile pages)**: Password updates (`PUT /api/account/password`) and 6-digit email OTP password setup/recovery for Google-linked accounts.

### Patient Portal (`/patient/*`)
Single top navigation bar featuring the Neuro Spine Care Center logo, in-app **Notifications** bell, and **Profile** menu (**Book Appointment**, **Profile & Account**, **Sign out**), plus clinic contact numbers and support hours in the footer.

- **Dashboard & Appointments (`/patient/dashboard`, `/patient/appointments`)**:
  - View upcoming and past appointments/visits with status badges (`scheduled`, `cancelled`, `completed`). Cancelled appointments and uncompleted `scheduled` appointments past their appointment date (`Asia/Karachi`) are automatically deleted from the database.
  - **Book Appointment** modal: choose an active clinic, pick a date and available time slot (based on clinic working days, hours, and `slotMinutes` in `Asia/Karachi`), enter patient age and optional notes/symptoms, and attach supporting documents (`.pdf`, `image/jpeg`, `image/png`).
  - Follow-up guidance sourced from completed visits.
- **Appointment Detail (`/patient/appointment/$appointmentId`)**:
  - View patient details, age, scheduled date/time, symptoms/notes, attached documents (signed download), and linked prescription.
  - Cancel upcoming appointments with confirmation modal.
- **Prescriptions (`/patient/prescriptions`)**:
  - List all completed visits with issued prescriptions and view/download formatted PDF prescriptions.
- **Profile & Security (`/patient/profile`)**:
  - Update shared patient profile across all clinics (full name, phone, date of birth, gender) and manage password/OTP security.

### Admin Portal — Clinical Workspace (`/admin/*`)
Sidebar navigation with four primary views plus **Profile & Account**:

- **Home Overview (`/admin`)**:
  - Clinic Distribution overview across clinics.
  - Disease / condition search across patients.
  - Appointments filtered by **Today / Upcoming** and by clinic.
  - Reschedule appointments using the live slot picker (`PUT /api/operations/appointments/:id`).
  - Jump directly into a patient's consultation in `/admin/patients`.
- **Clinics & Schedule (`/admin/clinics`)**:
  - Create, edit, and delete (with automatic `?archive=1` fallback when appointments/visits exist) clinics.
  - Configure clinic name, location/address, city, consultation fee (PKR), active status, working days, opening/closing hours, and `slotMinutes`.
- **Patient Consultation (`/admin/patients`)**:
  - Select from active appointments or past consultation records.
  - Start consultations (`POST /api/admin/patients/:id/visits`) and view attached patient reports.
  - **Write Prescription**: record complaint/reason, diagnosis, medicines & dosage instructions, and select or save reusable follow-up presets (`localStorage`).
  - **Medical Reports**: upload (`.pdf`, `image/jpeg`, `image/png`), view, download, and release clinical attachments to the patient.
  - **Complete Consultation** (`POST /api/admin/visits/:visitId/complete`), view formatted printable prescriptions, and download server-generated PDF prescriptions (`GET /api/admin/visits/:visitId/prescription-pdf` via **PDFKit**).
- **Practice Analytics (`/admin/analytics`)**:
  - Powered by **Recharts** (`LineChart`, `BarChart`, `AreaChart`).
  - KPIs: Completed Visits, Scheduled / Pending, Monthly Income (PKR, calculated from completed visits × clinic consultation fee), and Net Profit.
  - Charts: Monthly Appointment Trends, Revenue Growth (PKR), Clinic-Wise Revenue, Weekly Patient Flow, and Profitability by Clinic.
  - **Clinic Operating Expenses**: log monthly expenses per clinic (`PUT /api/admin/expenses`) with incomplete-expense alerts and clinic performance status.
- **Profile & Account (`/admin/account`)**:
  - Update doctor branding/details (`GET/PUT /api/admin/branding`) and change password (`PUT /api/account/password`).

### In-App Notifications
- Notification bell fetches `/api/notifications`, refreshes on window focus/visibility, marks individual or all notifications read, and links strictly to active admin or patient routes.

---

## Architecture

### Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, **TanStack Start**, **TanStack Router** |
| Build & Bundling | **Vite 8** + Rolldown, TypeScript 5.8, LightningCSS |
| Styling & UI | **Tailwind CSS v4** (OKLCH tokens), Radix UI, Lucide React, Sonner, `@fontsource/manrope` |
| Charts | **Recharts** |
| Backend API | **Express 5** (`api/server.ts` on Vercel), Zod validation, `bcryptjs` |
| Database | **PostgreSQL** (`pg`) — Supabase-compatible migrations in `supabase/migrations/` |
| PDF Generation | **PDFKit** (server-generated prescription PDFs) |
| Hosting | **Vercel** (`regions: ["sin1"]`, API rewrite `/api/:path* → /api/server`) |
| Testing | Vitest + React Testing Library (`src/test/`) & Node `--test` (`server/test/`) |

### Route Map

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

### API Endpoints (`/api/*`)
All non-GET/HEAD/OPTIONS requests require the CSRF header `X-QueueCare-Request: 1` and return `{ success: true, data }` or `{ success: false, error: { code, message } }`.

- **Auth & Account:** `GET /auth/me`, `POST /auth/login`, `POST /auth/register`, `POST /auth/logout`, `POST /auth/google/start`, `GET /auth/google/callback`, `GET /auth/google/profile`, `POST /auth/google/complete`, `POST /auth/forgot-password`, `POST /auth/verify-reset`, `POST /auth/reset-password`, `GET /account`, `PUT /account/password`, `POST /account/password-otp/send`, `POST /account/password-otp/verify`, `PUT /account/password-otp`
- **Clinics & Slots:** `GET /clinics` (public active clinics), `GET /appointments/available-slots?clinicId=&date=&exclude=`
- **Patient:** `GET /patient/summary`, `GET /patient/appointments`, `POST /patient/appointments`, `POST /patient/appointments/:id/cancel`, `GET /appointments/:id/context`, `GET /patient/visits`, `GET /patient/visits/:id`, `GET /patient/prescriptions`, `GET /patient/visits/:id/prescription-pdf`, `GET /patient/profile`, `PUT /patient/profile`
- **Admin:** `GET /admin/today`, `GET/POST /admin/clinics`, `PUT/DELETE /admin/clinics/:id`, `GET /admin/clinics/summary`, `GET/PUT /admin/doctor-availability`, `GET/POST /admin/appointments`, `GET /admin/appointment-flow`, `PUT /operations/appointments/:id`, `GET /admin/consultation-patients`, `GET /admin/patients`, `GET /admin/patients/search`, `GET /admin/patient-options`, `GET /admin/patients/:id/record`, `POST /admin/patients/:id/visits`, `GET/PUT /admin/visits/:visitId`, `POST /admin/visits/:visitId/complete`, `GET /admin/visits/:visitId/prescription-pdf`, `GET /admin/analytics`, `GET /admin/reports`, `GET /admin/exports/:kind` (`appointments`, `patients`, `visits`), `GET/PUT /admin/expenses`, `GET/PUT /admin/branding`
- **Documents & Attachments:** `GET/POST /appointments/:id/attachments`, `POST /appointment-attachments/:id/complete`, `GET /appointment-attachments/:id/download`, `DELETE /appointment-attachments/:id`, `GET /documents`, `POST /documents/upload`, `POST /documents/:id/complete`, `PUT /documents/:id/release`, `GET /documents/:id/download`, `DELETE /documents/:id/pending`
- **Notifications:** `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all`

---

## Security Posture
- **Cookies:** `queuecare_session` (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`).
- **CSRF & Origin Guard:** Validates request `Origin` and requires `X-QueueCare-Request: 1` on mutating requests.
- **Role Isolation:** Enforces `admin` and `patient` portals strictly across both login and API routes.
- **Response Headers:** Configured in both `vercel.json` and `server/app.ts` (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Content-Security-Policy`).
- **Validation:** Zod schemas server-side plus client-side XSS/SQLi allowlist validation (`src/domain/input-validation.ts`).

---

## Environment Variables & Scripts

```env
DATABASE_URL=               # PostgreSQL connection string (required on Vercel)
APP_URL=                    # Canonical app URL (CORS & OAuth callbacks)
PORT=3001                   # Local API server port
EMAIL_PROVIDER=             # Email provider for reset/OTP delivery
EMAIL_API_KEY=              # Email provider API key
EMAIL_FROM=                 # Sender address
SUPABASE_URL=               # Supabase project URL (storage / recovery OTP)
SUPABASE_SERVICE_ROLE_KEY=  # Supabase server key (or SUPABASE_SECRET_KEY)
SUPABASE_ANON_KEY=          # Supabase anon key (or SUPABASE_PUBLISHABLE_KEY)
```

```bash
npm install          # Install dependencies
npm run dev          # Start local demo environment (scripts/demo.mjs)
npm run dev:client   # Start Vite client (127.0.0.1:5174, proxies /api)
npm run dev:server   # Start Express API server (reads .env.local)
npm run build        # Production build (dist/client)
npm run preview      # Preview production build
npm run typecheck    # TypeScript check (tsc --noEmit)
npm run lint         # ESLint check
npm test             # Run frontend Vitest suite
npm run test:backend # Run backend node --test suite
npm run supabase:setup
```
