"""Development-only raw/log1p target comparison; no production artifacts written."""
from pathlib import Path
import sys
import argparse
import json
import numpy as np
import pandas as pd
import optuna
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from train import load, FEATURES, TARGET, factory, suggest, score
from research.feature_ablation import development_data, masks, FOLDS, EVAL_YEAR, MODELS

SCOPE = ('Known-location 2022 development validation of synthetic targets. Each model/target '
         'variant independently tuned on expanding 2019–2021 folds using original-scale RMSE. '
         'No final-test selection or independent field validation. No bias correction or clipping applied.')
VARIANTS = ('raw', 'log1p')

def transform(y, variant):
    y = np.asarray(y, dtype=float)
    if not np.isfinite(y).all() or (y < 0).any():
        raise ValueError('Targets must be finite and nonnegative')
    if variant == 'raw': return y
    if variant == 'log1p': return np.log1p(y)
    raise ValueError('Unknown target variant')

def inverse(p, variant):
    p = np.asarray(p, dtype=float)
    if variant == 'log1p': p = np.expm1(p)
    elif variant != 'raw': raise ValueError('Unknown target variant')
    if not np.isfinite(p).all(): raise ValueError('Nonfinite prediction')
    return p

def predict_fold(d, name, params, variant, year):
    tr, va = masks(d, year)
    m = factory(name, params).fit(d.loc[tr, FEATURES], transform(d.loc[tr, TARGET], variant))
    return inverse(m.predict(d.loc[va, FEATURES]), variant)

def diagnostics(y, p, threshold):
    y, p = np.asarray(y), np.asarray(p)
    high = y >= threshold
    residual = y-p
    return dict(**score(y,p), mean_residual=float(residual.mean()),
                residual_skew=float(pd.Series(residual).skew()) if len(y)>2 and np.std(residual)>0 else 0.,
                negative_predictions=int((p<0).sum()), high_n=int(high.sum()),
                high_mae=float(np.mean(np.abs(residual[high]))) if high.any() else None,
                high_rmse=float(np.sqrt(np.mean(residual[high]**2))) if high.any() else None)

def run(d, trials=3, models=MODELS):
    if trials < 1: raise ValueError('Trials must be positive')
    d = development_data(d)
    transform(d[TARGET], 'raw')
    tr, va = masks(d, EVAL_YEAR)
    y = d.loc[tr, TARGET]
    threshold = float(y.quantile(.9))
    distribution = dict(n=int(len(y)), minimum=float(y.min()), maximum=float(y.max()),
                        mean=float(y.mean()), median=float(y.median()), raw_skew=float(y.skew()),
                        log1p_skew=float(np.log1p(y).skew()), high_threshold=threshold)
    rows, preds, tuning = [], [], []
    for name in models:
        for variant in VARIANTS:
            def objective(t):
                params = suggest(t, name)
                errors = [score(d.loc[d.year==year, TARGET], predict_fold(d,name,params,variant,year))['rmse'] for year in FOLDS]
                t.set_user_attr('fold_rmse', errors)
                return float(np.mean(errors))
            study = optuna.create_study(direction='minimize', sampler=optuna.samplers.TPESampler(seed=42))
            study.optimize(objective, n_trials=trials)
            p = predict_fold(d,name,study.best_params,variant,EVAL_YEAR)
            row = dict(model=name, variant=variant, rolling_rmse=float(study.best_value),
                       **diagnostics(d.loc[va,TARGET],p,threshold), params=json.dumps(study.best_params))
            rows.append(row)
            z = d.loc[va,['site_id','location','week_start',TARGET]].rename(columns={TARGET:'simulated_target'}).copy()
            z['model'], z['variant'], z['prediction'] = name, variant, p
            z['residual'] = z.simulated_target-z.prediction
            z['high_concentration'] = z.simulated_target>=threshold
            preds.append(z)
            tuning.append(dict(model=name, variant=variant, trials=[dict(params=t.params,mean_rmse=t.value,fold_rmse=t.user_attrs['fold_rmse']) for t in study.trials]))
            print(name, variant, f"RMSE={row['rmse']:.6f} high_RMSE={row['high_rmse']} bias={row['mean_residual']:.6f}", flush=True)
    metrics = pd.DataFrame(rows)
    raw = metrics[metrics.variant=='raw'].set_index('model').rmse
    metrics['delta_rmse_pct'] = 100*(metrics.rmse-metrics.model.map(raw))/metrics.model.map(raw)
    return metrics,pd.concat(preds,ignore_index=True),distribution,tuning

def main():
    parser=argparse.ArgumentParser(description=SCOPE)
    parser.add_argument('--trials',type=int,default=3)
    parser.add_argument('--smoke',action='store_true')
    args=parser.parse_args()
    if args.trials<1: parser.error('--trials must be positive')
    optuna.logging.set_verbosity(optuna.logging.WARNING)
    metrics,preds,distribution,tuning=run(load(),args.trials,('Ridge',) if args.smoke else MODELS)
    out=ROOT/'research/results'/('target_transform_smoke' if args.smoke else 'target_transform')
    out.mkdir(parents=True,exist_ok=True)
    metrics.to_csv(out/'target_metrics.csv',index=False)
    preds.to_csv(out/'target_predictions.csv',index=False)
    report=dict(scope=SCOPE, evaluation_year=EVAL_YEAR,inner_years=list(FOLDS),trials=args.trials,
                distribution=distribution, residual_definition='observed simulated target minus prediction',
                results=json.loads(metrics.to_json(orient='records')),tuning=tuning)
    (out/'target_summary.json').write_text(json.dumps(report,indent=2,allow_nan=False),encoding='utf-8')
    print(json.dumps(distribution,indent=2)); print(metrics.drop(columns='params').to_string(index=False)); print('Results:',out)

if __name__=='__main__': main()
