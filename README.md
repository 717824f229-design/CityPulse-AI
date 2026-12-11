# CityPulse AI — Intelligent Civic Issue Detection, Prioritization and Resolution Platform

CityPulse AI is a real-time, data-driven municipal issue management system. It bridges the gap between citizens, frontline field officers, and department heads using AI triage, historical failure memory, deterministic priority calculation, cross-department coordination, and preventive maintenance tracking.

---

## 1. Core Architecture Principles

1. **PostgreSQL as the Single Source of Truth**:
   Every complaint, incident, status transition, work order, resolution, and audit log is persisted in PostgreSQL. Frontend components display live query results rather than simulated mock arrays.

2. **Zero Seeded Production Data**:
   The system starts with a completely empty database. Clean empty states (e.g., *"No incidents found"*, *"0 active complaints"*) are displayed when tables contain 0 rows.

3. **Backend-Enforced Authentication & RBAC**:
   - Users authenticate with their identifier (email/username) and password.
   - The user never selects their role at login.
   - The backend verifies credentials, queries the PostgreSQL `users` table for the authenticated account's actual role (`CITIZEN`, `OFFICER`, `DEPARTMENT_HEAD`, `ADMIN`), and returns a signed JWT.
   - The frontend automatically routes the user to their role-authorized dashboard.
   - Public registration strictly creates `CITIZEN` accounts. Officers and Department Heads are assigned by administrators.

4. **Deterministic Priority Engine**:
   AI does not arbitrarily decide civic priority. A transparent backend algorithm calculates priority (`P1` to `P4`) and audit reasons from severity, estimated affected citizens, recurrence history, infrastructure criticality, and safety hazards.

5. **Cross-Department Action Dispatch**:
   A single civic failure (such as a water main rupture) automatically dispatches specialized tasks:
   - Primary: Water Department (isolate and repair pipeline)
   - Related: Road Department (sub-surface pavement stability inspection)
   - Related: Traffic Department (traffic diversion and signaling)

---

## 2. Technology Stack

- **Frontend**: React 19, Vite, JavaScript, JSX, Tailwind CSS, Leaflet + OpenStreetMap.
- **Backend**: Express.js, Node.js 22, WebSockets (`ws`).
- **Database**: PostgreSQL (Embedded persistent PGlite with zero external dependencies, or external PostgreSQL via `DATABASE_URL`).
- **Authentication**: Bcrypt password hashing + JSON Web Tokens (JWT).
- **AI Triage**: Provider abstraction with multilingual NLP (English, Tamil, Hindi, Telugu, Kannada, Malayalam) and safety filtering.

---

## 3. Directory Structure

```
├── .env.example              # Environment variables template
├── docker-compose.yml        # Multi-container orchestration (App + PostgreSQL)
├── Dockerfile                # Production container specification
├── package.json              # Dependencies and scripts
├── server.js                 # Fullstack server (REST APIs, WebSockets, Vite middleware)
├── server/
│   ├── db/
│   │   ├── database.js       # PostgreSQL client & migration runner
│   │   └── schema.sql        # Complete DDL tables, foreign keys, and indexes
│   ├── routes/               # Modular REST API controllers
│   │   ├── authRoutes.js
│   │   ├── complaintRoutes.js
│   │   ├── incidentRoutes.js
│   │   ├── workOrderRoutes.js
│   │   ├── departmentRoutes.js
│   │   ├── maintenanceRoutes.js
│   │   ├── notificationRoutes.js
│   │   ├── infrastructureRoutes.js
│   │   ├── analyticsRoutes.js
│   │   ├── userRoutes.js
│   │   └── auditRoutes.js
│   ├── services/             # Core business logic engines
│   │   ├── authService.js
│   │   ├── aiService.js
│   │   ├── incidentService.js
│   │   ├── notificationService.js
│   │   ├── analyticsService.js
│   │   └── auditService.js
│   └── websocket.js          # Authenticated WebSocket broadcaster
└── src/
    ├── components/           # UI elements (Navbar, Sidebar, LeafletMap, Badges)
    ├── context/              # Auth, Language, and Notification state providers
    ├── i18n/                 # Multilingual translation dictionaries
    ├── layouts/              # AppLayout wrapper
    ├── pages/                # Role-specific dashboard views
    │   ├── auth/             # Login and Registration
    │   ├── citizen/          # Report issue, My reports, Nearby map
    │   ├── officer/          # Incident queue, Work orders, Monitoring
    │   ├── head/             # Team workload, Incidents, Maintenance, Analytics
    │   └── admin/            # Users, Departments, Assets, Audit trail, AI runs
    ├── services/             # Centralized frontend API clients
    ├── App.jsx               # Role-based router & access guard
    ├── main.jsx              # React entry point
    └── index.css             # Tailwind CSS & Leaflet dark theme styling
```

---

## 4. User Roles & Permissions

| Role | Permissions |
|---|---|
| **CITIZEN** | Submit complaints with location & photos, view own reports, monitor timeline, rate verified resolutions. |
| **OFFICER** | View assigned department queue, accept work orders, record field progress, upload completion photos & submit resolutions. |
| **DEPARTMENT_HEAD**| Manage officer capacity, assign incidents, approve/reject resolution quality audits, schedule preventive maintenance. |
| **ADMIN** | System-wide configuration, register departments, assign user roles, catalog infrastructure assets, view audit logs & AI runs. |

---

## 5. End-to-End Workflow

1. **Citizen Submission**:
   Citizen logs in, selects category, inputs description (in any supported language), clicks on the Leaflet map to pinpoint coordinates, and uploads an optional photo.

2. **AI Triage & Deduplication**:
   - Backend extracts entities, severity, and normalized meaning.
   - Searches historical incidents within 300m. If an active match exists, the complaint is attached; otherwise, a new incident is created.

3. **Deterministic Priority & Cross-Department Alerting**:
   - Priority calculated (P1-P4) with auditable reasons.
   - Primary and related departments receive customized, actionable notifications.

4. **Work Order Execution**:
   - Field officer accepts the work order, records progress (`IN_PROGRESS`), and uploads completion evidence.

5. **Quality Verification & Monitoring**:
   - Department Head verifies resolution quality.
   - Incident enters the 30-day monitoring cycle (Day 1, Day 7, Day 30 checkpoints).
   - If recurrence is detected, the resolution is flagged `INEFFECTIVE` and preventive maintenance is triggered.

---

## 6. How to Run Locally

### Using Node.js:

```bash
# 1. Install dependencies
npm install

# 2. Run the development server
npm run dev
```

Visit `http://localhost:3000`.

### Using Docker Compose:

```bash
docker-compose up --build
```

---

## 7. Zero Seed Bootstrapping

When the database is first initialized, it contains 0 users and 0 departments.
- The **first user to register** through the registration form is automatically granted `ADMIN` privileges to bootstrap departments and personnel.
- All subsequent public registrations are strictly assigned `CITIZEN` status.
- The administrator can assign roles and departments in `/admin/users`.
