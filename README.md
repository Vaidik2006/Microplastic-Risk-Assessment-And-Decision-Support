# GangaLens AI — V3.0 integrated research prototype

A local, end-to-end FastAPI application for exploring Ganga microplastic **simulation** across eight study locations, 2016–2025. It includes the actual hybrid dataset generated in this project, model training, eight-candidate comparison (including baseline and stacking), a fitted model, genuine SHAP, historical analytics, scenario inference, provenance and PDF/CSV exports. The frontend is a dependency-free HTML/CSS/JavaScript dashboard; it does not need Node, Google Earth Engine, map tokens or internet after installing Python dependencies. The coordinate-based map is a schematic, not a GIS river geometry or basemap.

## Quick start (Windows)

1. Extract this ZIP completely into a folder, e.g. `D:\Projects\GangaLens_V3`.
2. Install Python 3.12 or 3.13 with Add Python to PATH checked. The environment used for testing was Python 3.13.5.
3. Double-click `setup_windows.bat` (internet needed for initial pip installation). It installs dependencies and runs backend checks.
4. Double-click `start_windows.bat` and open **http://127.0.0.1:8000** once startup completes. Keep the terminal open. Ctrl+C stops the server.
5. For the REST API and sample requests, visit **http://127.0.0.1:8000/docs**.

Manual commands from the extracted project root:

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe tests\smoke.py
.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000
```

On Linux/macOS use `.venv/bin/python` in place of `.venv\Scripts\python.exe`. You do not have to retrain first. To regenerate the fitted model, metrics and predictions, run `.venv\Scripts\python.exe train.py` while the server is stopped, then restart. If the CSV changes, the backend rejects mismatched model artifacts via its SHA-256 fingerprint. Only load the trusted included joblib model; never load untrusted pickle/joblib files. The model is tied to the pinned dependency versions.

## Product navigation

- **Overview:** location/year filters, annual concentration comparison, clickable coordinate plot, weekly trends and environmental KPIs.
- **River explorer:** all available environmental parameters, weekly values and corresponding provenance, with aggregation calculated from the CSV.
- **Analytics:** annual trend, day-weighted seasonal means, Pearson/Spearman heatmaps (pooled and site-specific), and first-order centered ALE.
- **Scenario lab:** change rainfall, discharge, untreated sewage and industrial discharge; calculate baseline and altered predictions, relative change, nominal flux per-feature SHAP, waterfall, grouped contributions, plain-language explanations and nominal residual intervals. Velocity is adjusted with discharge; other predictors held fixed. Warnings show individual feature range violations, not a guarantee of plausible joint distributions.
- **Explainable AI:** global mean absolute SHAP from a reproducible held-out sample, local SHAP decomposition for a selected record. SHAP reference comes from model fitting; CatBoost uses tree-path-dependent Tree SHAP. Other supported tree models use interventional Tree SHAP, with a permutation fallback. None identifies causality.
- **Model performance:** validation scores for Mean baseline, Ridge, Random Forest, Gradient Boosting, XGBoost, LightGBM, CatBoost and temporal stacking; selected model's held-out test metrics and predicted-vs-simulated targets, residuals and CSV export. Selection uses 2022 RMSE after Optuna tuning on expanding 2019–2021 folds. The model is refitted through 2022, calibrated on 2023, and evaluated on 2024–2025. Location/season errors, ablation, interval coverage and three seed comparisons are included.
- **Reports:** server-generated PDF for selected week/site and scenario; includes annual context, model results, changes, leading SHAP, readable interpretation, grouped attribution, nominal uncertainty and limitations.
- **Data & methodology:** source links, supplied literature extraction, cell-level provenance counts, downloads, methodology and Seine reference.

No analytical KPI, score, chart series, coordinate or prediction is embedded as a mock value in the frontend. They come from the backend. Labels, styles, graph geometry, simulation assumptions, slider limits and model hyperparameters are explicit configuration/implementation choices, not measured facts. Zero-change controls are intentionally initialized to zero. No live monitoring claim is made.

## Frontend handoff

A teammate may replace `static/index.html`, `static/style.css` and `static/app.js` or build a separate React/Vite interface. In development, the API allows `http://localhost:5173` and `http://127.0.0.1:5173`. Use FastAPI's generated OpenAPI schema (`/openapi.json`) rather than duplicating the backend data or model. In production serve both under one origin. These are the main endpoints:

| Method | Endpoint | Response |
| --- | --- | --- |
| GET | `/api/health` | readiness, model name, dataset hash |
| GET | `/api/meta` | sites, years, row count, parameter labels/units, slider constraints |
| GET | `/api/sites` | approximate coordinates and site IDs |
| GET | `/api/overview/{year}` | annual site summaries, day-weighted means, rainfall sums |
| GET | `/api/history/{site_id}/{year}` | weekly records plus cell-level origins |
| GET | `/api/analytics` | annual and seasonal summaries, correlations |
| GET | `/api/heatmaps?site_id=G01` | Pearson/Spearman matrices; omit site_id for pooled |
| GET | `/api/ale/{feature}` | centered first-order ALE points |
| POST | `/api/scenario` | predictions, nominal flux, SHAP, narrative, grouped effects, interval, warnings |
| GET | `/api/explain/global` | computed mean absolute SHAP and point-level beeswarm data |
| GET | `/api/metrics` | selected model, evaluation, split counts |
| GET | `/api/evaluation` | all test predictions/residuals |
| GET | `/api/sources` | provenance counts and methodology |
| GET | `/api/literature` | published-extraction records |
| POST | `/api/report` | downloadable PDF (same input as scenario) |
| GET | `/api/download` | hybrid CSV |
| GET | `/api/download/{kind}` | provenance, observed, literature, evaluation, methodology, history, seine |

The scenario/report JSON has `site_id`, `week_start` (from history), `rainfall_change`, `discharge_change`, `sewage_change`, `industry_change` as percentages; the last four default to zero. Use `/api/meta` for ranges. Invalid requests return HTTP 422; missing sites/weeks/years return 404. See Swagger for examples. The application is single-user/local; no authentication, cloud hosting, live sensor ingestion or public production security review is included.

## Reproducibility and research caveats

`data/scenario.csv` is the exact hybrid dataset from the project. `data/provenance.csv` is the matching cell-level origin table. `data/observed.csv` is the extracted CWC source records; `research/` contains the updated generator, original pre-imputation weekly inputs, NASA daily inputs, supplied published extracts, and site assumption table. `research/generate_ganga.py` can reproduce the V3 hybrid simulation within `research/` using its relative input files; it intentionally does not overwrite the deployed `data/scenario.csv`. If regenerating or integrating new discharge data, review and copy the matching scenario and provenance, then retrain. The generator uses an explicitly seeded stochastic process, literature-scaled concentration, assumed discharge and anthropogenic parameters and some CWC imputation. The source paper extraction is retained as supplied; not independently reverified here. Seine observations are included as separate reference, not transferred calibration.

**Scientific limitation:** Synthetic targets are not actual pollution measurements. GloFAS has not been supplied; discharge and anthropogenic estimates are unverified assumptions. V3 regenerates missing CWC values using only previous years, with explicit cold-start assumptions, and includes seven water-quality predictors. Same-week observations are available for retrospective inference, not prospective forecasting. The supplied published concentrations establish a rough simulator scale, not a fitted causal or independently validated pollution model. The three seed runs vary stochastic realizations only, not structural assumptions. The interval is an empirical 2023 residual quantile evaluated against 2024–2025 simulated targets; temporal dependence and changed scenario inputs prevent a real-world coverage guarantee. Nominal flux is concentration × simulated discharge. No regulatory risk classification or health claim is supported. Correlations and SHAP are not causal.

## Reproduce V3 training

The deployed seed is 42. Seed runs 17 and 83 are included. To regenerate them, run the commands below from the project root and copy seed 42's scenario and provenance to `data/scenario.csv` and `data/provenance.csv` before retraining.

```powershell
python research/generate_ganga.py --seed 42 --out research/seed_runs/42
python research/generate_ganga.py --seed 17 --out research/seed_runs/17
python research/generate_ganga.py --seed 83 --out research/seed_runs/83
Copy-Item research/seed_runs/42/Ganga_Hybrid_Scenario_2016_2025.csv data/scenario.csv
Copy-Item research/seed_runs/42/Ganga_Cell_Provenance.csv data/provenance.csv
$env:GANGA_TRIALS='3'
python train.py
```

Three Optuna trials per tunable model were used in this deliverable for a bounded preliminary search, not exhaustive tuning. Increase GANGA_TRIALS for a more extensive experiment, but use a new independent test period for subsequent selection claims. Stacking learns its meta-model from out-of-fold predictions in 2019–2021; its selection occurs in 2022. The water-quality ablation uses the selected individual model and its tuned settings (not independently retuned), so it is a limited comparison. The included package does not claim universal best-model performance.

## Testing

`python tests/v3.py` checks the new analytics, grouped attribution, uncertainty and model metrics. `python tests/smoke.py` runs backend test groups, all 80 site/year histories, annual summaries, download and analytics endpoints, zero-change and modified scenarios at all sites, SHAP reconstruction, PDF and error handling. Logs included. `python tests/browser_smoke.py` is an optional full-browser test (install `playwright`, then `python -m playwright install chromium`). Full browser testing could not be completed in the authoring environment because Chromium navigation is blocked by administrator policy; browser test is supplied for local execution. HTTP and JavaScript rendering logic are independently tested. See `TEST_STATUS.md` for precise coverage and limitations.
