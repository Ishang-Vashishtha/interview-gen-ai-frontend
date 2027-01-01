# Interview Master — Frontend

React 19 + Vite frontend for **Interview Master**, deployed on Vercel.

## Tech Stack

- **React 19** + **React Router 7**
- **Axios** (with `withCredentials: true` for `httpOnly` JWT cookie auth) + `fetch` SSE stream reader
- **SCSS** (`sass`)
- **Vite 8** + **ESLint 10**

## Key Features

- **2-Step Registration with Email OTP:** Account verification via 6-digit OTP (`60s` resend cooldown) and silent Render wakeup ping (`GET /health`).
- **Profile & JD Intake (`/`):** PDF upload (`<= 3MB`, `<= 10 pages`) and/or self-description (`<= 2500` chars) paired with a target job description (`<= 5000` chars), stepped generation progress UI, privacy/retention notice, and a collapsible `My Recent Interview Plans` list with color-coded match scores.
- **Interactive Interview Workspace (`/interview/:interviewId`):**
  - **Technical & Behavioral Question Cards:** Expandable `Intention`, `Model Answer`, `My Answer` practice evaluation (`1–10` score + tailored model answer update + baseline toggle), and auto-scroll upward on evaluation.
  - **Checkable 7-Day Roadmap:** Pinned header & `Study Progress` bar, scrollable day list, and green completion checkmarks when all tasks for a day are done.
  - **Grounded Right Sidebar:** Collapsible `Grounded Breakdown` (4 evidence-backed sub-scores) and `Skill Gaps` (clickable `JD / Profile / Bridge` details).
  - **Follow-Up Interview Coach Drawer:** Pinned-question or report-wide context, immediate optimistic user messages, true SSE token streaming with word-by-word typewriter pacing, formatted Markdown replies, and collapsible suggested follow-up prompts.
  - **ATS Tailored Resume PDF Export** & **Report Deletion**.

## Environment Variables

Create `.env` (local) or configure in Vercel:

```env
VITE_API_URL=http://localhost:3000
```

Production builds use `.env.production`:

```env
VITE_API_URL=https://interview-gen-ai-backend.onrender.com
```

## Scripts

```bash
npm install
npm run dev      # Start Vite dev server
npm run lint     # Run ESLint
npm run build    # Build production bundle to dist/
npm run preview  # Preview production build
```
