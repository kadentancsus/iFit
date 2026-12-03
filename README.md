# iFit — Making Every Workout Count

A mobile-first workout app for beginner gym-goers who want to track sets quickly, find alternatives when equipment is occupied, and access exercise guidance without interrupting their workouts.

## Primary tasks

### 1. Adapt when equipment is unavailable

Open an active exercise, choose **Machine Taken?**, filter alternatives by equipment, and confirm a replacement. Completed sets stay attached to the original exercise; remaining targets carry forward. Loads are reviewed explicitly rather than blindly transferred between equipment types.

### 2. Check form and choose a variation

Access concise movement instructions, technique cues, demonstrations and common mistakes from the active workout. Review easier variations or skip/stop an exercise without losing workout progress. Guidance does not diagnose injuries or guarantee pain-free movement.

### 3. Log sets without breaking focus

Review prefilled reps and load, adjust actual results, and complete a set. Edit completed entries, recover from mistakes, use the rest timer, and finish with a saved summary and history.

## Planned features

- Email/password authentication and private, account-specific workout records.
- Dashboard with today's scheduled workout, start/resume controls and recent activity.
- Routine creation, editing, exercise ordering and planned set/rep/rest targets.
- Flexible scheduling, rescheduling and cancellation.
- Exercise catalog with technique cues, illustrations and curated alternatives.
- Persistent active workouts, quick logging and completed-set corrections.
- Rest timer with pause/resume, additional time and refresh recovery.
- Workout history and personal progress based on saved results.
- Mobile-friendly controls, keyboard navigation and clear loading/error states.

Native smartwatch support, QR equipment installations and social features are outside the two-day implementation scope.

## Shared technology stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js LTS compatible with the pinned Next.js version |
| Application | Next.js App Router, React and Python |
| Styling | Tailwind CSS |
| Backend API | FastAPI on Python 3.12 |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Authorization | PostgreSQL Row-Level Security and server-side ownership checks |
| Unit/integration tests | Vitest |
| Browser tests | Playwright |
| Package management | npm with a shared `package-lock.json` |
| Version control | Git and GitHub |

Run both the Next.js frontend and the FastAPI backend locally.

## Local setup

### Prerequisites

- Git and access to this repository.
- Node.js 24 with npm and Python 3.12.
- A configured Supabase project with email/password authentication enabled.

The Next.js app runs on localhost and can connect to Supabase over the internet. Local execution does not imply offline operation.

### 1. Clone and install

```bash
git clone https://github.com/kadentancsus/iFit.git
cd iFit
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements-dev.txt
npm --prefix frontend ci
```

### 2. Configure environment variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Set the same development Supabase project URL and publishable (or legacy anon) key in both files. If email confirmation is enabled, add `http://localhost:3000/auth/confirm` to the project's Auth redirect URLs. Keep credentials out of Git.

### 3. Initialize the database

Apply every SQL file in `supabase/migrations/` in filename order to your development project, then run `supabase/seed.sql` to load the exercise catalog and routine templates. For a project that already has iFit data, apply only the migrations it still needs.

### 4. Start the app

From the repository root, start the API with the virtual environment active:

```bash
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```

In another terminal at the repository root, start the frontend:

```bash
npm --prefix frontend run dev
```

Open [iFit](http://localhost:3000). If Next.js uses a different port, add that frontend origin to `FRONTEND_ORIGINS` in `backend/.env` and update the Supabase redirect URL.

For a local production build:

```bash
npm --prefix frontend run build
npm --prefix frontend start
```

No deployment, hosting account or public application URL is required.

## Development checks

With the Python virtual environment active, run from the repository root:

```bash
scripts/check.sh
scripts/verify-database.sh
scripts/verify-api.sh
```

The database and API integration checks use disposable Docker containers. For browser checks, run `npx playwright install chromium` from `frontend`, then use `npm run test:e2e -- --smoke` to check startup. Set `IFIT_E2E_SIGNUP=1` and run `npm run test:e2e` against a disposable seeded Supabase project with email confirmation disabled to exercise the full workout flow.
