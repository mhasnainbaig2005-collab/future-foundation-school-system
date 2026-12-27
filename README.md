<div align="center">

<img src="./logo.png" alt="Future Foundation School logo" width="120" />

# Future Foundation School System

**A role-based school management system and parent portal**<br/>
Built for Future Foundation School System, Dhamial Campus

![React](https://img.shields.io/badge/React-18-20232A?style=for-the-badge&logo=react)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-0F172A?style=for-the-badge&logo=tailwindcss)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%7C%20Firestore%20%7C%20FCM-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![Capacitor](https://img.shields.io/badge/Capacitor-Android-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)

[Features](#features) · [Architecture](#architecture) · [Getting Started](#getting-started) · [Project Structure](#project-structure)

</div>

---

## Features

| 🏫 Admin / Principal | 👩‍🏫 Teacher | 👨‍👩‍👧 Parent |
| --- | --- | --- |
| Students, staff and user accounts | Daily student attendance | Child overview |
| Access requests and parent links | Exam grading | Date sheet |
| Fee setup, vouchers and reports | Homework diary | Homework |
| Timetable and period timings | Personal timetable | Fee status |
| Staff attendance | Monthly reports | Attendance calendar |
| Announcements and exam schedules | | Exam results |

**Also included**

- 🔔 Alerts for announcements, homework, tests and published results (requires the Cloud Functions setup)
- 🧾 Printable fee vouchers
- 🌗 Light and dark themes
- 🔐 Google sign-in with role-based routes

## Architecture

```mermaid
flowchart TD
    App["React app<br/>Web and Android"]
    Auth["Firebase Auth<br/>Google sign-in"]
    DB[("Cloud Firestore")]
    Fn["Cloud Functions"]
    FCM["Cloud Messaging"]

    App -->|signs in| Auth
    App <-->|reads and writes| DB
    DB -->|triggers| Fn
    Fn -->|sends alert| FCM
    FCM -->|notifies| App
```

The React client talks to Firebase directly. The `backend/` folder holds a partial Express API that the app does not currently depend on.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 5, React Router 6, Tailwind CSS 3, Lucide icons |
| Data and auth | Firebase Authentication, Cloud Firestore, App Check (optional) |
| Notifications | Cloud Functions, Firebase Cloud Messaging |
| Mobile | Capacitor 8 (Android) |

## Getting Started

**Prerequisites:** Node.js 20 or newer and npm.

```bash
git clone https://github.com/mhasnainbaig2005-collab/future-foundation-school-system.git
cd future-foundation-school-system/frontend
npm ci --legacy-peer-deps
npm run dev
```

Open <http://localhost:3000>. Signing in requires an account that has been granted a role.

> The app is configured for the school's Firebase project (`src/services/firebase.js`). To run your own copy, replace that configuration and the one in `public/firebase-messaging-sw.js` with yours.

### Optional setup

- **Phone alerts:** follow the [Cloud Functions guide](./frontend/functions/README.md).
- **Android app:** follow the [Android setup guide](./frontend/ANDROID-SETUP.md).
- **Notification tests:** run `node functions/test.js` inside `frontend/`.

## Project Structure

```text
.
├── frontend/
│   ├── src/
│   │   ├── pages/          # Login, Admin, Teacher and Parent portals
│   │   ├── components/     # Shared and admin UI
│   │   ├── services/       # Firebase data access
│   │   └── utils/          # Fees, vouchers, printing, themes
│   ├── functions/          # Notification triggers and tests
│   └── public/             # Logo and messaging service worker
├── backend/                # Partial Express API
└── firestore.rules
```

## Academic Submission

| | |
| --- | --- |
| **Author** | M. Hasnain Baig (Muhammad Husnain Baig) |
| **Program** | BS Software Engineering (Batch F24), IIUI |
| **Course** | Web Frameworks |
| **Instructor** | Sana Ullah Shahbaz |

## License

Academic evaluation and portfolio showcase only. Commercial redistribution requires explicit permission.
