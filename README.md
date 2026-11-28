# VayuAI — Urban Air Quality Assistant

> **Help families and communities navigate urban air pollution through live air-quality intelligence, personalized AI recommendations, low-emission routines, and transparent sustainability estimates.**

---

## Architecture

```
vayuai/
├── frontend/          React 19 · Vite · TypeScript · Tailwind CSS v4 · Leaflet
│   └── src/
│       ├── modules/   8 feature modules (Dashboard, AI, Routine, Indoor, …)
│       ├── components/  AqiChart, LocationBar
│       ├── services/  api.ts (typed fetch wrappers → FastAPI proxy)
│       └── types/     vayu.ts (shared TypeScript interfaces)
└── backend/           Python FastAPI · Pydantic · SQLite · httpx
    └── app/
        ├── services/  air_quality.py · ai_assistant.py · planners.py
        ├── config.py  env-var configuration
        ├── database.py  SQLite CRUD (preferences + community reports)
        └── models.py  Pydantic request/response models
```

**Data flow:** Frontend → Vite proxy (`/api/*`) → FastAPI → Open-Meteo APIs / Gemini API

## GitHub Pages deployment

The frontend is deployed automatically from `frontend/dist` by `.github/workflows/pages.yml` at
[`https://keke2204.github.io/Vayu-AI/`](https://keke2204.github.io/Vayu-AI/). GitHub Pages is a
static host, so the FastAPI backend runs separately at
[`https://vayu-ai-api.onrender.com`](https://vayu-ai-api.onrender.com). The production build
connects to that API through `VITE_API_BASE_URL`; local development continues to use the Vite
proxy described below.

---

## Features

| Module | Description |
|---|---|
| **Dashboard** | Live US AQI, PM2.5, PM10, NO₂, O₃, CO, SO₂, Dust, UV Index. Source attribution, 24h trend chart, pollutant table. |
| **AI Assistant** | Conversational air-quality guidance grounded strictly in live Open-Meteo readings. Uses Google Gemini when configured; falls back to deterministic local advisor when key is absent. |
| **Family Routine Planner** | Household profile (adults, children, seniors, sensitivity), optimal low-AQI outdoor windows from live 48h forecast, commute alternatives, daily schedule. |
| **Indoor Air Guardian** | 24h ventilation timing, indoor source reduction checklist, room-specific guidance (kitchen, bedroom, nursery). |
| **Green Swaps** | Side-by-side transport and household energy comparisons with estimated emission differences. |
| **Impact Calculator** | Interactive emissions estimator with explicit **Modelled Estimate** labelling, full assumptions list, and methodology statement. |
| **Community Watch** | Interactive Leaflet map, 5-point live Open-Meteo urban grid, hotspot detection (AQI > 100), SQLite community observation log. |
| **Forecast** | 48-hour Open-Meteo hourly forecast for US AQI, PM2.5, NO₂, and O₃. Peak/cleanest window alerts. |

---

## Setup Instructions

### Prerequisites
- Python ≥ 3.11
- Node.js ≥ 18

### 1. Backend (FastAPI)

```bash
cd backend
cp .env.example .env
# Optional: add your GEMINI_API_KEY to .env to enable live Gemini responses
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The backend starts at `http://127.0.0.1:8000`. Open `http://127.0.0.1:8000/docs` for the interactive API explorer.

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite automatically proxies all `/api/*` requests to the backend.

---

## Environment Variables

| Variable | File | Required | Description |
|---|---|---|---|
| `GEMINI_API_KEY` | `backend/.env` | Optional | Google Gemini API key. AI Assistant uses deterministic fallback when absent. |
| `GEMINI_MODEL` | `backend/.env` | Optional | Model name, default `gemini-2.5-flash`. |
| `DATABASE_PATH` | `backend/.env` | Optional | SQLite path, default `backend/vayuai.db`. |
| `CORS_ORIGINS` | `backend/.env` | Optional | Comma-separated origins, default `http://localhost:5173,http://127.0.0.1:5173`. |

> **No API key is required for air-quality data.** Open-Meteo Air Quality and Geocoding APIs are free and require no authentication.

---

## Running Tests

```bash
# Backend tests (5 tests)
cd backend
pytest -v

# Frontend tests (Vitest)
cd frontend
npm test

# Frontend TypeScript check
cd frontend
npx tsc --noEmit

# Frontend production build
cd frontend
npm run build
```

---

## Data Transparency

VayuAI is built around honest data labelling:

| Label | Meaning |
|---|---|
| `Live: Open-Meteo` | Direct reading from Open-Meteo Air Quality API |
| `Heuristic Ratio Estimate` | Source attribution computed from pollutant ratios — not lab-measured |
| `Modelled Estimate (Not a Measured Reduction)` | Impact Calculator — uses published emission factors, not actual sensor measurements |
| `Grounded Local Advisor` | AI fallback mode — deterministic code, grounded in live AQI |
| `Gemini Live` | Active Gemini API mode (requires `GEMINI_API_KEY`) |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend framework | React 19 + Vite 6 |
| Language | TypeScript 5.7 |
| Styling | Tailwind CSS v4 |
| Maps | Leaflet 1.9 |
| Icons | Lucide React |
| Backend framework | FastAPI (Python 3.11) |
| Data validation | Pydantic v2 |
| HTTP client | httpx |
| Database | SQLite (via stdlib `sqlite3`) |
| Air quality data | Open-Meteo Air Quality API (free, no key) |
| Geocoding | Open-Meteo Geocoding API (free, no key) |
| AI | Google Gemini API (optional) |
| Frontend tests | Vitest + Testing Library |
| Backend tests | pytest + FastAPI TestClient |

---

## Known Limitations

- **Gemini AI**: requires a `GEMINI_API_KEY`. Without one, the AI Assistant runs in local advisor mode.
- **Source attribution**: heuristic only — not a laboratory chemical speciation measurement.
- **Impact Calculator**: uses published DEFRA/EPA emission factors. Actual savings depend on local grid mix, vehicle age, and driving style.
- **Community Watch hotspot detection**: requires live grid point with US AQI > 100 to show a hotspot — conservative and correct.
- **SQLite**: single-file database, suitable for local/demo use. Production deployment would need Postgres.

---

## License

MIT
