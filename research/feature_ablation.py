"""Controlled development-only feature-group ablation; run from repository root."""
from pathlib import Path
import argparse
import json
import sys
import numpy as np
import pandas as pd
import optuna

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from train import load, FEATURES, TARGET, factory, suggest, score
from feature_contract import GROUPS

MODELS = ('Ridge', 'Random Forest', 'CatBoost')
FOLDS = (2019, 2020, 2021)
EVAL_YEAR = 2022
SCOPE = ('Development-only retrospective simulator fidelity at known sites. '
         'Each model and feature subset is independently tuned on identical expanding folds. '
         'Precomputed inputs and targets retain generator dependencies; ablation measures '
         'conditional predictive contribution, not causal effects or field accuracy.')


def feature_sets():
    groups = {**GROUPS}
    flat = [c for cols in groups.values() for c in cols]
    if len(flat) != len(set(flat)) or set(flat) != set(FEATURES):
        raise ValueError('Feature groups must partition model inputs exactly')
    sets = {'full': list(FEATURES)}
    for name, cols in groups.items():
        sets['without_' + name] = [c for c in FEATURES if c not in cols]
    keep = set(groups['geography'] + groups['calendar'] + groups['weather'] + groups['hydrology'])
    sets['weather_hydrology_context'] = [c for c in FEATURES if c in keep]
    return sets


def development_data(d):
    x = d.loc[d.year <= EVAL_YEAR].copy()
    if x.duplicated(['site_id', 'week_start']).any():
        raise ValueError('Duplicate site/week records')
    if not np.isfinite(x[list(FEATURES) + [TARGET]].to_numpy(dtype=float)).all():
        raise ValueError('Nonfinite inputs or targets')
    return x


def masks(d, year):
    if year not in (*FOLDS, EVAL_YEAR):
        raise ValueError('Only development folds are allowed')
    tr, va = d.year < year, d.year == year
    if not tr.any() or not va.any() or (tr & va).any():
        raise ValueError('Invalid split')
    return tr, va


def run(d, trials, models=MODELS, variants=None):
    if trials < 1:
        raise ValueError('Trials must be positive')
    d = development_data(d)
    sets = feature_sets()
    variants = list(sets) if variants is None else list(variants)
    if 'full' not in variants:
        raise ValueError('Full reference required')
    tr, va = masks(d, EVAL_YEAR)
    rows, preds, tuning = [], [], []
    for name in models:
        for variant in variants:
            cols = sets[variant]
            def objective(t):
                p = suggest(t, name)
                errors = []
                for year in FOLDS:
                    a, b = masks(d, year)
                    m = factory(name, p).fit(d.loc[a, cols], d.loc[a, TARGET])
                    errors.append(score(d.loc[b, TARGET], m.predict(d.loc[b, cols]))['rmse'])
                t.set_user_attr('fold_rmse', errors)
                return float(np.mean(errors))
            study = optuna.create_study(direction='minimize', sampler=optuna.samplers.TPESampler(seed=42))
            study.optimize(objective, n_trials=trials)
            p = study.best_params
            m = factory(name, p).fit(d.loc[tr, cols], d.loc[tr, TARGET])
            pred = m.predict(d.loc[va, cols])
            row = dict(model=name, variant=variant, n_features=len(cols), n_train=int(tr.sum()),
                       n_eval=int(va.sum()), rolling_rmse=float(study.best_value),
                       **score(d.loc[va, TARGET], pred), params=json.dumps(p))
            rows.append(row)
            z = d.loc[va, ['site_id', 'week_start', 'location', TARGET]].rename(columns={TARGET:'simulated_target'}).copy()
            z['model'], z['variant'], z['prediction'] = name, variant, pred
            preds.append(z)
            tuning.append(dict(model=name, variant=variant, features=cols, trials=[
                dict(number=t.number, params=t.params, mean_rmse=t.value, fold_rmse=t.user_attrs['fold_rmse']) for t in study.trials]))
            print(name, variant, f"RMSE={row['rmse']:.4f}", flush=True)
    metrics = pd.DataFrame(rows)
    full = metrics.loc[metrics.variant=='full'].set_index('model').rmse
    metrics['delta_rmse'] = metrics.rmse - metrics.model.map(full)
    metrics['delta_rmse_pct'] = 100 * metrics.delta_rmse / metrics.model.map(full)
    return metrics, pd.concat(preds, ignore_index=True), tuning


def main():
    parser = argparse.ArgumentParser(description=SCOPE)
    parser.add_argument('--trials', type=int, default=3)
    parser.add_argument('--smoke', action='store_true', help='Ridge, full and without water quality only; separate outputs')
    args = parser.parse_args()
    if args.trials < 1: parser.error('--trials must be positive')
    optuna.logging.set_verbosity(optuna.logging.WARNING)
    metrics, preds, tuning = run(load(), args.trials, ('Ridge',) if args.smoke else MODELS,
                                 ['full', 'without_water_quality'] if args.smoke else None)
    out = ROOT / 'research/results' / ('ablation_smoke' if args.smoke else 'ablation')
    out.mkdir(parents=True, exist_ok=True)
    metrics.to_csv(out/'ablation_metrics.csv', index=False)
    preds.to_csv(out/'ablation_predictions.csv', index=False)
    report = dict(scope=SCOPE, evaluation_year=EVAL_YEAR, inner_years=list(FOLDS), trials=args.trials,
                  delta_definition='Variant RMSE minus full RMSE for same model; positive means removal worsened error',
                  results=metrics.to_dict('records'), tuning=tuning)
    (out/'ablation_summary.json').write_text(json.dumps(report, indent=2, allow_nan=False), encoding='utf-8')
    print(metrics[['model','variant','rmse','delta_rmse_pct']].to_string(index=False))
    print('Results:', out)

if __name__ == '__main__':
    main()
