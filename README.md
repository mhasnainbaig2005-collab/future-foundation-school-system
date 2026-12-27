# Future Foundation School System (FFSS)

A full-stack **School Management System & Parent Portal** built for **Future Foundation School System (Dhamial Campus)** using **React**, **Vite**, **Tailwind CSS**, **Firebase** (Auth, Firestore, Cloud Functions, Messaging), **Capacitor**, and a **Node.js / Express** backend API.

---

## Project Definition

Future Foundation School System (FFSS) centralizes school administration, teacher operations, and parent communication in a single role-based web and mobile-ready platform. It streamlines fee voucher generation and reporting, attendance tracking, homework diaries, exam schedules, timetables, announcements, and real-time push notifications.

---

## Key Features by Role

### Admin Dashboard
- **Overview & User Management:** Manage student/staff records, user accounts, parent-student links, and access requests.
- **Fees & Billing:** Fee setup, automated voucher generation, payment tracking, fee reports, and voucher reminders.
- **Academics & Operations:** Timetable and period times setup, exam schedules, staff attendance, and school-wide announcements.
- **Data Safety:** Dedicated controls and Firestore security rules protecting school records.

### Teacher Portal
- View assigned timetables and schedules.
- Post daily homework diaries and manage monthly student reports.
- Track attendance and receive school announcements/notifications.

### Parent Portal
- Access linked children's homework diaries, monthly reports, exam schedules, and timetables.
- View fee status, vouchers, and reminders.
- Receive announcements and real-time push notifications.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, Tailwind CSS, PostCSS, Capacitor (Android) |
| **Backend API** | Node.js, Express.js, Passport, SQLite / Firebase Admin SDK |
| **Cloud & Auth** | Firebase Authentication, Cloud Firestore, Cloud Functions, Firebase Cloud Messaging (FCM) |
| **Architecture & Docs** | Markdown (PRD, TRD, App Flow, Implementation Plan) |

---

## Repository Structure

```text
future-foundation-school-system/
├── frontend/                  # React + Vite web application
│   ├── src/
│   │   ├── components/        # Shared UI & admin modules (Fees, Attendance, Timetable, etc.)
│   │   ├── context/           # AuthContext
│   │   ├── pages/             # LoginPage, AdminDashboard, TeacherPortal, ParentPortal
│   │   ├── services/          # Firebase, API, DB, Push Notifications, Schedule
│   │   ├── styles/            # Dark mode & motion CSS
│   │   └── utils/             # Dates, Diary, FeeGen, Voucher, Theme helpers
│   ├── functions/             # Firebase Cloud Functions (notifications)
│   ├── public/                # Static assets & FCM service worker
│   ├── capacitor.config.json  # Android/Capacitor wrapper config
│   ├── firebase.json          # Firebase Hosting & Functions config
│   └── ANDROID-SETUP.md       # Mobile build setup guide
├── backend/                   # Express.js REST API
│   ├── src/
│   │   ├── config/            # Database, Firebase Admin, Passport config
│   │   ├── controllers/       # Route controllers
│   │   ├── middlewares/       # Auth & error handling middleware
│   │   ├── models/            # Student, Teacher, Attendance, FeeRecord, TimeTable, etc.
│   │   ├── repositories/      # Data access layer
│   │   ├── routes/            # Auth & Timetable routes
│   │   └── services/          # Business logic services
│   └── .env.example           # Environment variable template
├── docs/                      # Project documentation
│   ├── PRD.md                 # Product Requirements Document
│   ├── TRD.md                 # Technical Requirements Document
│   ├── App Flow.md            # Application flow documentation
│   └── Implementation Plan.md # Implementation roadmap
├── firestore.rules            # Firestore security rules
└── README.md
