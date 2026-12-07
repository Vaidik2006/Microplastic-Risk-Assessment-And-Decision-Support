# JalDarpan — River Intelligence

React + Vite frontend for JalDarpan, a river research and intelligence workspace. The connected project repository currently serves its original lightweight Ganga dashboard from FastAPI; this app runs separately during development and consumes that API. The current dataset is Ganga-specific, while the product name is river-neutral.

## Run locally

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Start the FastAPI backend on `http://127.0.0.1:8000`.
4. Run `npm run dev` and open the local Vite URL.

Vite proxies `/api` requests to `http://127.0.0.1:8000`, as allowed by the backend's CORS configuration. Set `JALDARPAN_API_URL` to change the proxy target. `VITE_API_BASE_URL` can override the browser API prefix.

The app consumes `/api/meta` (site list and years), `/api/health`, `/api/overview/{year}`, `/api/history/{site_id}/{year}`, `/api/analytics`, `/api/scenario`, `/api/explain/global`, `/api/metrics`, `/api/evaluation`, `/api/sources`, `/api/literature`, `/api/report`, and `/api/download`.

Scenario and PDF requests use `site_id`, `week_start`, `rainfall_change`, `discharge_change`, `sewage_change`, and `industry_change` as percentages. Scenario ranges and available years come from `/api/meta`. All displayed model outputs retain the backend's simulation limitations.
