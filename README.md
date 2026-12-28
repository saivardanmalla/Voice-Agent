# RVIT AI Voice Attendance Notification System

An enterprise administration web application for RVIT College to process attendance spreadsheets (`.xlsx`, `.xls`, `.csv`), detect finalized absent students, prepare guardian calling lists, preview personalized announcements, simulate automated voice notification campaigns, track call outcomes & guardian responses, and export multi-format reports.

## Demonstration vs. Production Notice

This frontend currently runs in **local demonstration mode** backed by synthetic RVIT records stored in `localStorage` (`rvit_voice_attendance_demo_v2`).
- No real phone calls are placed.
- No live cloud TTS, telephony provider, PostgreSQL database, or backend webhooks are active in this preview.
- Voice previews use the browser's built-in `SpeechSynthesis` API when available, with a timed local fallback.
- A modular FastAPI backend scaffold is included under `/backend/` for future production integration.

## Application Workflow & Modules

1. **Dashboard** — End-to-end 6-step workflow banner, KPI sparklines, absentee trend chart, call success donut, department breakdown, recent activity table, and active campaign status card.
2. **Upload Excel** — Drag-and-drop `.xlsx`/`.xls`/`.csv` upload with filename, file size, and upload status tracking, multi-sheet selection, custom column mapping, duplicate detection, strict attendance status validation, error CSV export, and confirmation before processing.
3. **Attendance Data** — Daily attendance entry with Draft vs. Finalized workflow and inline Student Directory management.
4. **Absent Students** — Department-wise and year-wise absent count summaries, Attendance Date column, sortable columns, pagination, and batch selection for campaigns.
5. **Calling List** — Organized guardian calling queue (`CL-...` IDs) with duplicate notification warnings and CSV export.
6. **AI Voice Agent** — One-way (Mode A) and acknowledgement-prompt (Mode B) script personalization (`[Student Name]`, `[Year]`, `[Department]`, `[Attendance Date]`), local audio preview, scheduling, and simulated campaign runner.
7. **Call Campaigns** — Approval workflow, pause/resume, cancellation, and progress tracking.
8. **Call History** — Filterable audit log with Retry Count column, quick status chips (`Successful`, `Failed`, `Unanswered`, `Acknowledged`, `Pending`), masked guardian contacts, and CSV export.
9. **Guardian Responses** — Independent tracking of `Acknowledged`, `No Response`, `Call Not Answered`, `Busy`, `Failed`, and `Invalid Input` with Guardian Name, Response Method (`DTMF` / `Speech`), and Call Date & Time.
10. **Reports and Analytics** — 8 KPI summary cards, Date Range / Department / Year filters, Year-wise absenteeism chart and breakdown table, Print/PDF view, CSV export, and multi-sheet Excel (`.xlsx`) export.
11. **Settings** — College profile, attendance status code mappings, retry/concurrency defaults, and demo data reset.

## Local Frontend Setup

```bash
npm install
npm run dev
```

To build for production:

```bash
npm run build
```

## Environment Variables

Copy `.env.example` to `.env` when wiring backend endpoints. Never commit real API keys or secrets.

- `VITE_API_BASE_URL` — Base URL for the future FastAPI backend (optional in demo mode).

## Backend Architecture Blueprint (`/backend/`)

The `/backend/` directory provides a starter structure ready for production implementation:
- **FastAPI** REST API (`backend/app/main.py`, `backend/app/schemas.py`)
- **PostgreSQL / SQLAlchemy ORM** models (`backend/app/models/entities.py`)
- **Service layer** stubs (`backend/app/services/services.py`) for Excel parsing, campaign scheduling, TTS, and telephony
- **Celery + Redis** background worker config (`backend/app/workers/celery_app.py`)
- **Telephony webhook** endpoint blueprint (`backend/app/webhooks/telephony.py`)

See `backend/README.md` for backend setup notes.

## Privacy & Data Safeguards

- Guardian phone numbers are masked by default across tables, previews, and exports.
- Blank or unrecognized attendance status codes are flagged during Excel validation and are never automatically treated as absent.
- Call completion is tracked separately from guardian acknowledgement.
