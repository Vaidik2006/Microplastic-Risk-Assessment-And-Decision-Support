"""Development-only LOSO on a coupled simulator; run from repository root.
Re-imputes model water-quality inputs, not the precomputed synthetic targets.
"""
from pathlib import Path
import argparse, json, sys
import numpy as np
import pandas as pd
import optuna

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from train import load, FEATURES, WQ, TARGET, factory, suggest, score

MODELS = ['Mean baseline', 'Ridge', 'Random Forest', 'CatBoost']
FOLDS = (2019, 2020, 2021)
DEFAULTS = dict(zip(['water_temperature_c','ph','do_mg_l','bod_mg_l','turbidity_ntu','conductivity_us_cm','tds_mg_l'], [22,7.5,8,2,30,250,150]))
KEYS = ['site_id', 'week_start']
SCOPE = ('Development-only 2022 spatial-temporal holdout of the existing coupled simulator. '
         'Held-out sites excluded from model fitting, tuning and imputation statistics. '
         'Precomputed targets and hydrology retain upstream coupling, published site anchors '
         'and original generator dependencies. Not independent spatial or field validation.')

def prepare(d, provenance, held):
    # Only development rows enter preprocessing. Recover observed cells from provenance.
    x = d.loc[d.year <= 2022].copy().reset_index(drop=True)
    if x.duplicated(KEYS).any() or provenance.duplicated(KEYS).any():
        raise ValueError('Duplicate site/week keys')
    p = x[KEYS].merge(provenance[KEYS + list(WQ)], on=KEYS, how='left', validate='one_to_one')
    if p[list(WQ)].isna().any().any():
        raise ValueError('Missing provenance')
    x['month'] = pd.to_datetime(x.week_start).dt.month
    for c in WQ:
        observed = p[c].eq('CWC observed weekly mean')
        raw = x[c].where(observed)
        for y in sorted(x.year.unique()):
            hist = x.loc[(x.year < y) & (x.site_id != held), ['site_id','month']].copy()
            hist['value'] = raw.loc[hist.index]
            by = hist.groupby(['site_id','month']).value.median().to_dict()
            site = hist.groupby('site_id').value.median().to_dict()
            glob = hist.value.median() if hist.value.notna().any() else DEFAULTS[c]
            missing = x.index[(x.year == y) & ~observed]
            for i in missing:
                candidates = [by.get((x.at[i,'site_id'],x.at[i,'month'])),site.get(x.at[i,'site_id']),glob,DEFAULTS[c]]
                x.at[i,c] = next(v for v in candidates if pd.notna(v))
    if not np.isfinite(x[FEATURES].to_numpy(dtype=float)).all():
        raise ValueError('Nonfinite features')
    return x

def masks(x, held, year, outer=False):
    tr = (x.site_id != held) & (x.year < year)
    va = (x.year == year) & ((x.site_id == held) if outer else (x.site_id != held))
    if not tr.any() or not va.any() or (tr & va).any():
        raise ValueError('Invalid fold')
    assert held not in set(x.loc[tr,'site_id'])
    assert outer or held not in set(x.loc[va,'site_id'])
    return tr, va

def run(d, provenance, trials, sites=None):
    rows, predictions = [], []
    for held in sites or sorted(d.site_id.unique()):
        x = prepare(d, provenance, held)
        tr, te = masks(x, held, 2022, outer=True)
        for name in MODELS:
            def objective(t):
                params = suggest(t,name)
                errors = []
                for y in FOLDS:
                    a,b = masks(x,held,y)
                    m = factory(name,params).fit(x.loc[a,FEATURES],x.loc[a,TARGET])
                    errors.append(score(x.loc[b,TARGET],m.predict(x.loc[b,FEATURES]))['rmse'])
                return float(np.mean(errors))
            params = {}
            if name != 'Mean baseline':
                study = optuna.create_study(direction='minimize', sampler=optuna.samplers.TPESampler(seed=42))
                study.optimize(objective,n_trials=trials)
                params = study.best_params
            model = factory(name,params).fit(x.loc[tr,FEATURES],x.loc[tr,TARGET])
            pred = model.predict(x.loc[te,FEATURES])
            result = dict(site_id=held,location=x.loc[te,'location'].iloc[0],model=name,n_train=int(tr.sum()),n_test=int(te.sum()),**score(x.loc[te,TARGET],pred),params=json.dumps(params))
            rows.append(result)
            z = x.loc[te,KEYS+['location',TARGET]].rename(columns={TARGET:'simulated_target'}).copy()
            z['model']=name; z['prediction']=pred; predictions.append(z)
            print(held,name,round(result['rmse'],4),flush=True)
    return pd.DataFrame(rows),pd.concat(predictions,ignore_index=True)

def main():
    parser=argparse.ArgumentParser(description=SCOPE)
    parser.add_argument('--trials',type=int,default=3)
    parser.add_argument('--site',help='Optional single-site smoke run')
    args=parser.parse_args()
    if args.trials < 1: parser.error('--trials must be positive')
    optuna.logging.set_verbosity(optuna.logging.WARNING)
    d=load(); p=pd.read_csv(ROOT/'data/provenance.csv')
    if args.site and args.site not in set(d.site_id): parser.error('Unknown site')
    rows,preds=run(d,p,args.trials,[args.site] if args.site else None)
    out=ROOT/'research/results'/('loso_smoke' if args.site else 'loso'); out.mkdir(parents=True,exist_ok=True)
    rows.to_csv(out/'loso_metrics.csv',index=False); preds.to_csv(out/'loso_predictions.csv',index=False)
    summary={}
    for name,g in preds.groupby('model'):
        summary[name]={'pooled':score(g.simulated_target,g.prediction),'mean_site_rmse':float(rows.loc[rows.model==name,'rmse'].mean())}
    report={'scope':SCOPE,'evaluation_year':2022,'inner_years':list(FOLDS),'trials':args.trials,'sites':sorted(rows.site_id.unique()),'models':summary}
    (out/'loso_summary.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report,indent=2))

if __name__=='__main__': main()
