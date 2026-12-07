# GangaLens V3.0 — testing record

Tested on Linux, Python 3.13.5 with the included pinned requirements. Model artifacts generated from the shipped seed-42 dataset. No fabricated analytical scores.

## Passed (executed)
- `python train.py`: eight candidates including mean baseline, six tunable regressors and temporal stacking; 3 Optuna trials per tunable model, 3 expanding folds; 2022 selection, 2023 calibration, 2024–2025 test. See training_log.txt and metrics.json.
- `python tests/smoke.py`: five unittest groups including all 80 location/year combinations, dataset/flux consistency, original endpoint contract, all eight site scenarios, zero-change inference, SHAP additivity, error handling, PDF.
- `python tests/v3.py`: five unittest groups including Pearson/Spearman matrix symmetry/range, all ALE feature endpoints and centering, grouped SHAP reconciliation, explanation/interval outputs, beeswarm records, and evaluation counts.
- `node --check static/app.js`: JavaScript syntax.
- `python tests/live_http.py`: live Uvicorn HTTP, HTML/CSS/JS serving, inference and PDF export; Node template rendering against live API for all eight pages and alternate location/year. See tests/live_http_test_log.txt.
- Sample PDF rendered and inspected during development; report includes actual scenario values, narrative and uncertainty. Final report sample included.

## Not verified / limitations
- Full Chromium interaction test attempted and blocked by `net::ERR_BLOCKED_BY_ADMINISTRATOR` on localhost navigation. See tests/browser_test_log.txt. The Node test validates template generation, not DOM event handlers, layout, or accessibility. Run tests/browser_smoke.py locally with Playwright and Chromium installed. Windows installation not tested in this environment.
- No real-world predictive validation; outcomes and several key predictors are synthetic. GloFAS pending. No guarantee of actual intervention effects. The nominal residual interval is evaluated on simulated held-out targets only.
- Optuna search is intentionally small. Seed sensitivity is limited to three realizations of fixed assumptions. No new independent study measurements, spatial holdout or structural sensitivity experiment was performed.
- No production security, hosting or cross-browser certification. The UI remains the self-contained HTML/CSS/JS reference app, not a React rewrite. The river visualization is schematic.
