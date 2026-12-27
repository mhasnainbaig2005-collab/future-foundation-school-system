# Future Foundation School System - File Structure

This document outlines the full directory hierarchy and list of all files currently in the project.

---

## 📂 Visual Directory Tree

```
Future Foundation School System/
│
├── firestore.rules
├── lack.md
├── package.json
├── package-lock.json
├── project_state.md
│
├── 📁 backend/
│   ├── .env
│   ├── .env.example
│   ├── firestore.rules
│   ├── package.json
│   ├── package-lock.json
│   │
│   └── 📁 src/
│       ├── app.js
│       ├── database.sqlite
│       ├── server.js
│       │
│       ├── 📁 config/
│       │   ├── database.js
│       │   ├── firebaseAdmin.js
│       │   ├── passport.js
│       │   └── serviceAccountKey.json
│       │
│       ├── 📁 controllers/
│       │   └── auth.controller.js
│       │
│       ├── 📁 middlewares/
│       │   ├── auth.middleware.js
│       │   └── error.middleware.js
│       │
│       ├── 📁 models/
│       │   ├── index.js
│       │   ├── Attendance.js
│       │   ├── FeeRecord.js
│       │   ├── Period.js
│       │   ├── Student.js
│       │   ├── Subject.js
│       │   ├── Teacher.js
│       │   ├── TimeTable.js
│       │   └── users.js
│       │
│       ├── 📁 repositories/
│       │   └── user.repository.js
│       │
│       ├── 📁 routes/
│       │   ├── index.js
│       │   ├── auth.routes.js
│       │   └── timetable.routes.js
│       │
│       └── 📁 services/
│           └── auth.service.js
│
└── 📁 frontend/
    ├── .env
    ├── firebase.json
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js
    │
    └── 📁 src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        │
        ├── 📁 components/
        │   ├── Navbar.jsx
        │   ├── ProtectedRoute.jsx
        │   ├── Sidebar.jsx
        │   └── 📁 admin/
        │       ├── Fees.jsx
        │       ├── Overview.jsx
        │       ├── People.jsx
        │       ├── Timetable.jsx

---

## 📜 Full File Inventory

### Root Directory
- `firestore.rules` — Firestore Security Rules configuration
- `lack.md` — Technical analysis and missing requirements notes
- `package.json` — Root dependencies and script definitions
- `package-lock.json` — Root dependency lockfile
- `project_state.md` — Detailed project status and audit report

### Backend (`/backend`)
- `backend/.env` — Environment configuration for backend server
- `backend/.env.example` — Template for backend environment variables
- `backend/firestore.rules` — Local Firestore rules copy
- `backend/package.json` — Node.js dependencies for Express server
- `backend/package-lock.json` — Backend package lockfile
- `backend/src/app.js` — Express application instance setup
- `backend/src/database.sqlite` — Legacy SQLite database file
- `backend/src/server.js` — HTTP server entry point
- `backend/src/config/database.js` — Database connection logic
- `backend/src/config/firebaseAdmin.js` — Firebase Admin SDK initialization
- `backend/src/config/passport.js` — Passport authentication strategies
- `backend/src/config/serviceAccountKey.json` — Firebase Service Account Key
- `backend/src/controllers/auth.controller.js` — Auth API controller logic
- `backend/src/middlewares/auth.middleware.js` — Token verification & route protection middleware
- `backend/src/middlewares/error.middleware.js` — Express global error handler
- `backend/src/models/index.js` — Centralized model exports and associations
- `backend/src/models/Attendance.js` — Attendance schema definition
- `backend/src/models/FeeRecord.js` — Fee record schema definition
- `backend/src/models/Period.js` — Class period schema definition
- `backend/src/models/Student.js` — Student schema definition
- `backend/src/models/Subject.js` — Subject schema definition
- `backend/src/models/Teacher.js` — Teacher schema definition
- `backend/src/models/TimeTable.js` — Timetable schedule schema definition
- `backend/src/models/users.js` — User authentication schema
- `backend/src/repositories/user.repository.js` — User data access layer
- `backend/src/routes/index.js` — Central API route aggregator
- `backend/src/routes/auth.routes.js` — Authentication routes (`/api/auth`)
- `backend/src/routes/timetable.routes.js` — Timetable routes (`/api/timetable`)
- `backend/src/services/auth.service.js` — Auth business logic

### Frontend (`/frontend`)
- `frontend/.env` — Environment variables for Vite frontend
- `frontend/firebase.json` — Firebase Hosting configuration
- `frontend/index.html` — Single Page Application HTML entry point
- `frontend/package.json` — React & Vite frontend dependencies
- `frontend/package-lock.json` — Frontend package lockfile
- `frontend/postcss.config.js` — PostCSS configuration for Tailwind CSS
- `frontend/tailwind.config.js` — Tailwind CSS styling setup
- `frontend/vite.config.js` — Vite bundler configuration
- `frontend/src/App.jsx` — React Router & Root Application component
- `frontend/src/index.css` — Global CSS stylesheet & Tailwind directives
- `frontend/src/main.jsx` — React DOM entrypoint
- `frontend/src/components/Navbar.jsx` — Main top header navigation bar
- `frontend/src/components/ProtectedRoute.jsx` — Guard component enforcing login & role access
- `frontend/src/components/Sidebar.jsx` — Dashboard navigation sidebar
- `frontend/src/components/admin/Fees.jsx` — Fee management section in Admin portal
- `frontend/src/components/admin/Overview.jsx` — Overview widgets in Admin portal
- `frontend/src/components/admin/People.jsx` — Student & Staff management in Admin portal
- `frontend/src/components/admin/Timetable.jsx` — Timetable builder & view in Admin portal
- `frontend/src/components/admin/ui.jsx` — Reusable administrative UI elements
- `frontend/src/context/AuthContext.jsx` — React AuthContext providing auth state & Google Login
- `frontend/src/pages/AdminDashboard.jsx` — Main Admin Portal page
- `frontend/src/pages/LoginPage.jsx` — Google OAuth login page
- `frontend/src/pages/ParentPortal.jsx` — Parent Portal dashboard page
- `frontend/src/pages/TeacherPortal.jsx` — Teacher Portal dashboard page
- `frontend/src/services/api.js` — Axios API service client with token interceptor
- `frontend/src/services/db.js` — Database helper functions
- `frontend/src/services/firebase.js` — Firebase client SDK initialization

        │       └── ui.jsx
        │
        ├── 📁 context/
        │   └── AuthContext.jsx
        │
        ├── 📁 pages/
        │   ├── AdminDashboard.jsx
        │   ├── LoginPage.jsx
        │   ├── ParentPortal.jsx
        │   └── TeacherPortal.jsx
        │
        └── 📁 services/
            ├── api.js
            ├── db.js
            └── firebase.js
```
