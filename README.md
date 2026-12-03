# MediAI – AI Healthcare Assistant & Visual AI Evaluation Platform

MediAI is a full-stack web application that combines an AI health assistant with a
synthetic-image Visual AI evaluation platform. It provides AI-powered general health
information, symptom guidance, health metric tracking, medicine reminders, appointment
management, and a multimodal (image + text) Visual Question Answering (VQA) workflow
with answer verification, ground-truth validation, and model evaluation metrics.

> **Medical disclaimer:** MediAI provides general educational information only. It is
> **not** a diagnostic tool and does not replace professional medical care.

---

## Table of Contents

1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Prerequisites](#prerequisites)
5. [Local Installation](#local-installation)
6. [Environment Variables](#environment-variables)
7. [Running the App](#running-the-app)
8. [API Reference](#api-reference)
9. [Database](#database)
10. [Security](#security)
11. [Testing](#testing)
12. [Deployment](#deployment)
13. [Troubleshooting](#troubleshooting)

---

## Features

### AI Health Assistant
- **AI Health Chat** – Conversational general health information via Google Gemini.
- **Symptom Checker** – Structured, safety-guarded guidance from entered symptoms.
- **Health Dashboard** – Track BMI, water intake, and sleep hours with charts.
- **Medicine Reminder** – Add reminders, mark doses as taken, browser notifications.
- **Appointment Booking** – Schedule and manage doctor appointments.
- **Medical Reports** – Track medical report filenames.
- **Authentication & Profile** – Secure sessions and profile management.

### Visual AI Evaluation Platform
- **Synthetic Image Generator** – Creates clearly-labelled fictional sample images
  (canvas) for testing, with download and save-to-database options.
- **Visual Question Answering (VQA)** – Upload an image + ask a question; Gemini returns
  an answer based only on visible content (multimodal `inlineData`).
- **Answer Verification** – Compares an AI answer against a reference answer using the
  Dice token-similarity coefficient (accept threshold `0.8`).
- **Ground-Truth Validation** – CRUD for validated reference Q/A pairs.
- **AI Model Evaluation** – Persists evaluations and reports **accuracy**,
  **consistency**, **average similarity**, and **total** counts.

---

## Tech Stack

| Layer        | Technology                                                        |
|--------------|-------------------------------------------------------------------|
| Frontend     | HTML5, CSS3, Vanilla JavaScript, Chart.js, Font Awesome           |
| Backend      | Node.js (>= 24), Express.js                                       |
| AI           | Google Gemini API (`gemini-2.0-flash`) – text + multimodal vision |
| Database     | SQLite via the built-in `node:sqlite` module (no native deps)     |
| Auth         | scrypt password hashing + DB-backed httpOnly session cookies      |
| Tests        | Custom zero-dependency Node test runner (`tests/run-tests.js`)    |

---

## Project Structure

```
MedAI/
├── css/
│   ├── style.css               # Global styles
│   └── chat.css                # Chat page styles
├── js/
│   ├── api.js                  # Shared fetch client (session cookie aware)
│   ├── auth.js                 # Session resolution, login/signup/logout
│   ├── script.js               # Dashboard + profile logic
│   ├── charts.js               # Chart.js rendering
│   ├── chat.js                 # AI chat page
│   ├── symptoms.js             # Symptom checker page
│   ├── medicines.js            # Medicine reminders
│   └── appointments.js         # Appointment booking
├── server/
│   ├── server.js               # Express app entry point
│   ├── db.js                   # SQLite schema + connection
│   ├── security.js             # Hashing, sessions, cookies, rate limiting, validation
│   ├── ai.js                   # Gemini integration (text + vision + VQA)
│   └── routes/
│       ├── auth.js             # /api/auth/*
│       ├── userdata.js         # profile, health-records, medicines, appointments, reports
│       ├── chat.js             # /api/chat, /api/chat/history, /api/symptoms
│       └── visual.js           # /api/visual/*
├── tests/
│   └── run-tests.js            # Automated API test suite
├── index.html                  # Landing page
├── login.html / signup.html
├── dashboard.html
├── chat.html
├── symptoms.html
├── medicines.html
├── appointments.html
├── profile.html
├── visual-ai.html              # Visual AI evaluation platform
├── package.json
├── .env.example                # Environment variable template (no real secrets)
├── render.yaml                 # Render Blueprint
├── Procfile                    # Generic process file (Heroku/Render)
├── Dockerfile                  # Container build
└── .node-version               # Pins Node version for hosts that read it
```

---

## Prerequisites

- **Node.js 24 or newer** (the database layer uses the built-in `node:sqlite` module,
  stable from Node 24). Verify with:

  ```bash
  node --version
  ```

- **npm** (bundled with Node).
- A **Google Gemini API key** for AI features – https://aistudio.google.com/app/apikey
  (the app still starts and runs without it; only AI endpoints return `503`).

---

## Local Installation

```bash
# 1. Install dependencies
npm install

# 2. Create your environment file from the template
#    (Windows PowerShell)
Copy-Item .env.example .env
#    (macOS / Linux)
cp .env.example .env

# 3. Edit .env and add your GEMINI_API_KEY

# 4. Start the server
npm start
```

Then open http://localhost:8080 in your browser.

> PowerShell note: if `npm` is blocked by the execution policy
> (`npm.ps1 cannot be loaded`), use `npm.cmd` instead (e.g. `npm.cmd start`).

---

## Environment Variables

All configuration is via environment variables (see [.env.example](.env.example)).
Copy it to `.env` — **never commit `.env`**.

| Variable             | Required | Default                          | Description |
|----------------------|----------|----------------------------------|-------------|
| `PORT`               | No       | `8080`                           | HTTP port the server listens on. |
| `NODE_ENV`           | No       | `development`                    | `production` marks the session cookie `Secure` (HTTPS only). |
| `GEMINI_API_KEY`     | For AI   | *(empty)*                        | Google Gemini API key. AI endpoints return `503` when missing. |
| `GEMINI_TEXT_MODEL`  | No       | `gemini-2.0-flash`               | Text generation model. |
| `GEMINI_VISION_MODEL`| No       | `gemini-2.0-flash`               | Multimodal / VQA model. |
| `GEMINI_API_BASE`    | No       | Google `v1beta` endpoint         | Override the Gemini API base URL. |
| `CORS_ORIGIN`        | No       | *(empty = same-origin only)*     | Comma-separated allowed cross-origin frontends. |
| `DATABASE_PATH`      | No       | `data base/medical.db`           | SQLite file location (its directory is auto-created). |

---

## Running the App

| Command               | Purpose                                                   |
|-----------------------|-----------------------------------------------------------|
| `npm start`           | Run the production server.                                |
| `npm run dev`         | Run with auto-restart on file changes (`node --watch`).   |
| `npm test`            | Run the automated API test suite.                         |
| `npm run start:legacy-sqlite` | Fallback for older Node with the experimental SQLite flag. |

---

## API Reference

All responses are JSON. Authenticated routes require the session cookie set at login.
AI endpoints are additionally rate-limited (20 requests/minute per IP).

### Health
| Method | Endpoint       | Auth | Description |
|--------|----------------|------|-------------|
| GET    | `/api/health`  | No   | Service status, AI configuration, active models. |

### Authentication
| Method | Endpoint            | Auth | Description |
|--------|---------------------|------|-------------|
| POST   | `/api/auth/signup`  | No   | Create an account (auto-login). |
| POST   | `/api/auth/login`   | No   | Log in and start a session. |
| POST   | `/api/auth/logout`  | No   | Destroy the session. |
| GET    | `/api/auth/me`      | Yes  | Return the current user. |

### Profile, Health Records, Medicines, Appointments, Reports
| Method | Endpoint               | Auth | Description |
|--------|------------------------|------|-------------|
| PUT    | `/api/profile`         | Yes  | Update name / phone / height / weight. |
| GET    | `/api/health-records`  | Yes  | Return water / sleep / bmi history. |
| POST   | `/api/health-records`  | Yes  | Upsert a health value for a date. |
| GET    | `/api/medicines`       | Yes  | List medicines (with daily taken/notified reset). |
| POST   | `/api/medicines`       | Yes  | Create a medicine reminder. |
| PATCH  | `/api/medicines/:id`   | Yes  | Mark a medicine taken / not taken. |
| DELETE | `/api/medicines/:id`   | Yes  | Delete a medicine. |
| GET    | `/api/appointments`    | Yes  | List appointments. |
| POST   | `/api/appointments`    | Yes  | Create a future appointment. |
| DELETE | `/api/appointments/:id`| Yes  | Cancel an appointment. |
| GET    | `/api/reports`         | Yes  | List medical report filenames. |
| POST   | `/api/reports`         | Yes  | Add a report filename. |
| DELETE | `/api/reports/:id`     | Yes  | Delete a report. |

### AI Chat & Symptoms
| Method | Endpoint             | Auth | Description |
|--------|----------------------|------|-------------|
| POST   | `/api/chat`          | Yes  | Send a message; returns an AI reply. |
| GET    | `/api/chat/history`  | Yes  | Return the last 100 messages. |
| DELETE | `/api/chat/history`  | Yes  | Clear chat history. |
| POST   | `/api/symptoms`      | Yes  | Structured symptom guidance. |

### Visual AI
| Method | Endpoint                     | Auth | Description |
|--------|------------------------------|------|-------------|
| GET    | `/api/visual/samples`        | Yes  | List saved synthetic samples. |
| POST   | `/api/visual/samples`        | Yes  | Save a synthetic sample. |
| DELETE | `/api/visual/samples/:id`    | Yes  | Delete a sample. |
| POST   | `/api/visual/vqa`            | Yes  | Visual Question Answering (image + question). |
| POST   | `/api/visual/verify`         | Yes  | Verify an AI answer vs a reference answer. |
| GET    | `/api/visual/ground-truth`   | Yes  | List reference Q/A pairs. |
| POST   | `/api/visual/ground-truth`   | Yes  | Create a reference Q/A pair. |
| DELETE | `/api/visual/ground-truth/:id`| Yes | Delete a reference pair. |
| GET    | `/api/visual/evaluations`    | Yes  | List evaluations + aggregate metrics. |
| POST   | `/api/visual/evaluations`    | Yes  | Store an evaluation and compute similarity. |
| POST   | `/api/visual/vqa-evaluate`   | Yes  | Run VQA and immediately evaluate vs a reference. |

---

## Database

- Engine: SQLite via Node's built-in `node:sqlite` (`DatabaseSync`) — **no native
  dependencies**, so `npm install` needs no compiler.
- File location: `data base/medical.db` by default, overridable with `DATABASE_PATH`.
- Journaling: `WAL`; referential integrity: `foreign_keys = ON`.
- Tables are created automatically on first run:
  `users`, `sessions`, `health_records`, `medicines`, `appointments`, `reports`,
  `chat_messages`, `visual_samples`, `ground_truth`, `evaluations`.

> **Persistence note (hosting):** on platforms with an ephemeral filesystem, the SQLite
> file resets on redeploy. For durable production data, mount a persistent disk and point
> `DATABASE_PATH` at it (see [Deployment](#deployment)), or migrate to a managed database.

---

## Security

- **Password hashing:** `scrypt` with a per-user random salt (`scrypt$salt$hash`).
  Plaintext passwords are never stored or logged.
- **Sessions:** 32-byte random tokens stored in the `sessions` table; the cookie is
  `HttpOnly`, `SameSite=Lax`, 7-day expiry, and `Secure` when `NODE_ENV=production`.
- **No user enumeration:** login failures return a generic `Invalid email or password`.
- **Secrets:** the Gemini key is read only from the environment on the server; it is
  never sent to the browser or committed to the repo.
- **Input validation:** every route validates and length-limits its inputs.
- **Rate limiting:** per-IP limits on the API (`120/min`), auth (`30 / 15 min`), and AI
  endpoints (`20/min`).
- **CORS:** same-origin by default; cross-origin allowed only for explicit
  `CORS_ORIGIN` values.
- **Security headers:** `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`;
  `x-powered-by` disabled.
- **Path protection:** requests to `/server`, `/node_modules`, `/data base`, `.env`,
  `package.json`, and `.git` are blocked.

---

## Testing

Run the automated suite:

```bash
npm test
```

It boots the server on a temporary port with an isolated temporary database and
exercises the API end to end (validation, auth, ownership, CRUD, AI error handling,
and the Visual AI workflow), then cleans up after itself.

### Testing Report

Environment: Windows, Node **v26.13.0**, npm **11.20.0**, `GEMINI_API_KEY` unset
(AI endpoints verified in their "unconfigured" `503` path).

Command: `node tests/run-tests.js`

Result: **35 / 35 passed, 0 failed.**

| # | Test | Result |
|---|------|--------|
| 1 | GET /api/health returns ok | PASS |
| 2 | GET / serves the frontend HTML | PASS |
| 3 | Source paths are blocked (/server/server.js) | PASS |
| 4 | Signup with invalid email is rejected | PASS |
| 5 | Signup with weak password is rejected | PASS |
| 6 | Signup with password mismatch is rejected | PASS |
| 7 | Signup with invalid phone is rejected | PASS |
| 8 | Valid signup creates an account (201) | PASS |
| 9 | Duplicate signup is rejected (409) | PASS |
| 10 | GET /api/auth/me returns current user | PASS |
| 11 | Protected route without auth returns 401 | PASS |
| 12 | Login with wrong password returns 401 | PASS |
| 13 | Login with correct password returns 200 | PASS |
| 14 | Create medicine returns 201 | PASS |
| 15 | Medicine with invalid time is rejected | PASS |
| 16 | List medicines includes created item | PASS |
| 17 | Mark medicine as taken | PASS |
| 18 | Delete medicine | PASS |
| 19 | Appointment in the past is rejected | PASS |
| 20 | Future appointment is created | PASS |
| 21 | Appointment list & delete | PASS |
| 22 | Save and read health records | PASS |
| 23 | Invalid health record type is rejected | PASS |
| 24 | Create and list reports | PASS |
| 25 | Delete report | PASS |
| 26 | Update profile | PASS |
| 27 | Chat with empty message is rejected | PASS |
| 28 | Symptoms with invalid age is rejected | PASS |
| 29 | VQA with invalid image is rejected | PASS |
| 30 | Chat AI request handled correctly | PASS |
| 31 | Verification: identical answers match | PASS |
| 32 | Verification: different answers do not match | PASS |
| 33 | Ground truth create & list | PASS |
| 34 | Create evaluation and compute metrics | PASS |
| 35 | Logout clears the session | PASS |

**Not covered by the automated suite (verify manually with a real `GEMINI_API_KEY`):**
live text/chat generation, live symptom analysis, live multimodal VQA on an uploaded
image, and the browser-side UI flows. These require an external API key and a browser
and therefore cannot be asserted in a deterministic offline test run.

---

## Deployment

The app is a single Node service that serves both the API and the static frontend, so it
deploys as one web service. Three configuration options are included:
`render.yaml`, `Procfile`, and `Dockerfile`.

### Option A — Render (Blueprint)

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repository
   (`render.yaml` is detected automatically).
3. Set the secret environment variable:
   - `GEMINI_API_KEY` = your real key (do **not** commit it anywhere).
   - `NODE_ENV` is already set to `production` by the blueprint.
4. Deploy. Render runs `npm install` then `npm start`, and health-checks `/api/health`.

**Durable data on Render:** free instances use an ephemeral disk. To keep the database
across deploys, add a persistent disk and set `DATABASE_PATH`:

```yaml
    disk:
      name: mediai-data
      mountPath: /var/data
      sizeGB: 1
    envVars:
      - key: DATABASE_PATH
        value: /var/data/medical.db
```

(The application auto-creates the parent directory for `DATABASE_PATH`.)

### Option B — Any Procfile-based host (Heroku, Railway, etc.)

The included `Procfile` declares:

```
web: node server/server.js
```

Set `NODE_ENV=production`, `GEMINI_API_KEY`, and (if desired) `DATABASE_PATH` in the host
dashboard. The platform injects `PORT` automatically.

### Option C — Docker

```bash
# Build
docker build -t mediai .

# Run
docker run -p 8080:8080 \
  -e NODE_ENV=production \
  -e GEMINI_API_KEY=your_key_here \
  -v mediai-data:/app/data base \
  mediai
```

Then visit http://localhost:8080.

### Production checklist

- [ ] `NODE_ENV=production` (enables the `Secure` session cookie — serve over HTTPS).
- [ ] `GEMINI_API_KEY` set as a secret env var (never in the repo).
- [ ] `CORS_ORIGIN` left unset when frontend + backend share the origin.
- [ ] Persistent storage configured for `DATABASE_PATH` if data must survive redeploys.
- [ ] Host provides HTTPS (required for `Secure` cookies and for browser notifications).

---

## Troubleshooting

| Symptom | Cause / Fix |
|---------|-------------|
| AI features return `503 AI service is not configured` | `GEMINI_API_KEY` is missing. Set it in `.env` (local) or the host dashboard (prod). |
| `npm.ps1 cannot be loaded` on Windows | PowerShell execution policy. Use `npm.cmd ...` instead of `npm ...`. |
| `Cannot find module 'node:sqlite'` | Node is older than 24. Upgrade Node, or use `npm run start:legacy-sqlite` on Node 22.5+. |
| Session lost after redeploy | Ephemeral filesystem. Configure a persistent disk / `DATABASE_PATH`. |
| `413 Payload Too Large` on image upload | The JSON limit is 12 MB; upload a smaller image. |

---

## License

MIT
