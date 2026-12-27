# Future Foundation School System (FFSS)

[![React](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-111827?logo=react)](./frontend)
[![Firebase](https://img.shields.io/badge/BaaS-Firebase%20%28Auth%2C%20Firestore%2C%20FCM%29-FFCA28?logo=firebase&logoColor=black)](./firestore.rules)
[![Capacitor](https://img.shields.io/badge/Mobile-Capacitor%20Android-0F172A?logo=capacitor)](./frontend/capacitor.config.json)
[![Express](https://img.shields.io/badge/API-Node.js%20%2B%20Express-1F2937?logo=node.js)](./backend)
[![Course](https://img.shields.io/badge/IIUI%20BSSE-Web%20Frameworks-0E7490)](#academic-submission)

Role-based **School Management System & Parent Portal** engineered for **Future Foundation School System (Dhamial Campus)**, combining a React/Vite web and Capacitor Android client, Firebase Authentication / Cloud Firestore / Cloud Functions / FCM, and a Node.js + Express REST API layer.

> **Scope & Security Note:** Built for real-world deployment and submitted for the IIUI Web Frameworks coursework. Sensitive artifacts (`.env`, Firebase Admin service-account JSONs, live database dumps, and `*.keystore` signing keys) are intentionally excluded.

---

## System Architecture

```mermaid
flowchart LR
  subgraph Clients["Clients (Web + Capacitor Android)"]
    UI["React + Vite + Tailwind<br/>(Admin, Teacher, Parent Portals)"]
    SW["FCM Service Worker<br/>(firebase-messaging-sw.js)"]
  end

  subgraph Firebase["Firebase Platform"]
    Auth["Firebase Auth"]
    FS["Cloud Firestore<br/>(firestore.rules)"]
    FN["Cloud Functions<br/>(notify.js)"]
  end

  subgraph API["Backend Service"]
    EX["Express.js API<br/>(Auth, Timetable, Models)"]
    DB[("SQLite / Firebase Admin")]
  end

  UI <--> Auth
  UI <--> FS
  UI <--> EX
  EX <--> DB
  EX --> FN
  FN --> SW --> UI
```

---

## Core Modules & Responsibilities

| Area | Key Paths | What It Owns |
| --- | --- | --- |
| **Portals & Routing** | `frontend/src/pages/` (`AdminDashboard`, `TeacherPortal`, `ParentPortal`, `LoginPage`) | Role-gated views, session context (`AuthContext.jsx`), and route guards |
| **Admin Operations** | `frontend/src/components/admin/` | Fee setup, generation, and reports; voucher reminders; staff attendance; timetables; access requests; data safety |
| **Academic & Comms** | `frontend/src/components/` (`HomeworkDiary`, `MonthlyReports`, `NotificationBell`, `AnnouncementBanner`) | Daily diaries, monthly reports, announcements, and in-app/push notifications |
| **Finance & Print Utils** | `frontend/src/utils/` (`feegen.js`, `voucher.js`, `diary.js`, `printWindow.js`) | Voucher calculation, formatting, date/theme helpers, and printable outputs |
| **Cloud Functions** | `frontend/functions/` (`index.js`, `notify.js`, `test.js`) | Server-side notification triggers and function verification |
| **REST Backend** | `backend/src/` (`routes/`, `controllers/`, `models/`, `middlewares/`, `config/`) | Express endpoints, Passport/auth middleware, relational models, and Firebase Admin integration |
| **Security & Docs** | `firestore.rules`, `docs/` (`PRD.md`, `TRD.md`, `App Flow.md`, `Implementation Plan.md`) | Access boundaries, architecture specs, and rollout plans |

---

## Quickstart

### 1. Clone & Inspect

```bash
git clone https://github.com/mhasnainbaig2005-collab/future-foundation-school-system.git
cd future-foundation-school-system
```

### 2. Frontend (Web)

```bash
cd frontend
npm ci
npm run dev
```

### 3. Backend (API)

Run this from the repository root, in a second terminal (PowerShell):

```powershell
cd backend
npm ci
Copy-Item .env.example .env
npm run dev
```

> Populate `backend/.env` with local development values before starting the server. Never commit populated `.env` files or Admin SDK credentials.

### 4. Mobile Wrapper (Capacitor) & Cloud Functions

- **Android setup:** see [`frontend/ANDROID-SETUP.md`](./frontend/ANDROID-SETUP.md) and [`frontend/capacitor.config.json`](./frontend/capacitor.config.json).
- **Functions:** see [`frontend/functions/README.md`](./frontend/functions/README.md).

---

## Common Gotchas

| Symptom | Likely Cause | Fix |
| --- | --- | --- |
| Auth/Firestore permission denied | Missing rules alignment or unauthenticated role claim | Review `firestore.rules` and verify `AuthContext.jsx` role mapping |
| Push notifications not arriving | Service worker scope or FCM config mismatch | Check `frontend/public/firebase-messaging-sw.js` and `frontend/src/services/push.js` |
| Android release build fails | Keystore omitted from repo | Restore the offline `*.keystore` backup outside the repo and configure local signing |

---

## Academic Submission

- **Author:** M. Hasnain Baig (Muhammad Husnain Baig), Reg. No. 004372
- **Program:** BS Software Engineering (Batch F24), International Islamic University, Islamabad (IIUI)
- **Course:** Web Frameworks
- **Instructor:** Sana Ullah Shahbaz

## License

Academic evaluation and portfolio showcase only; commercial redistribution requires explicit permission.
