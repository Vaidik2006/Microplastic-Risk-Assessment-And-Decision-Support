"""Development-only seasonal baselines; does not modify production artifacts."""
from pathlib import Path
import argparse
import json
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
TARGET = 'mp_concentration_particles_m3'


def prepare(path):
    d = pd.read_csv(path)
    dates = pd.to_datetime(d.week_start)
    d['year'] = dates.dt.year
    m = dates.dt.month
    d['season'] = np.select([m.isin([12,1,2]), m.isin([3,4,5]), m.isin([6,7,8,9])], ['Winter','Pre-monsoon','Monsoon'], default='Post-monsoon')
    return d


def predict(train, test, method):
    if train.empty or train[TARGET].isna().any():
        raise ValueError('Training targets required')
    if method not in ('Mean baseline', 'Season baseline', 'Site-season baseline'):
        raise ValueError(method)
    global_mean = train[TARGET].mean()
    season = train.groupby('season')[TARGET].mean().to_dict()
    site_season = train.groupby(['site_id','season'])[TARGET].mean().to_dict()
    return np.array([global_mean if method == 'Mean baseline' else
        site_season.get((s,k), season.get(k,global_mean)) if method == 'Site-season baseline' else
        season.get(k,global_mean) for s,k in zip(test.site_id,test.season)])


def score(y,p):
    y,p = np.asarray(y),np.asarray(p)
    err = y-p
    ss = np.sum((y-y.mean())**2)
    return {'n':len(y),'mae':float(np.mean(abs(err))), 'rmse':float(np.sqrt(np.mean(err**2))), 'r2':float(1-np.sum(err**2)/ss) if ss>0 else None}


def run(d):
    rows=[]
    for protocol, held in [('temporal',None)]+[('loso',s) for s in sorted(d.site_id.unique())]:
        tr=d[d.year<2022]; te=d[d.year==2022]
        if held is not None:
            tr=tr[tr.site_id!=held]; te=te[te.site_id==held]
        assert not tr.empty and not te.empty and tr.year.max()<te.year.min()
        if held is not None: assert held not in set(tr.site_id)
        for method in ['Mean baseline','Season baseline','Site-season baseline']:
            out=te[['site_id','location','week_start','season',TARGET]].copy().rename(columns={TARGET:'simulated_target'})
            out['prediction']=predict(tr,te,method); out['protocol']=protocol; out['model']=method
            rows.append(out)
    pred=pd.concat(rows,ignore_index=True)
    metrics=[]
    for (protocol,model),g in pred.groupby(['protocol','model']):
        metrics.append({'protocol':protocol,'model':model,'site_id':'ALL',**score(g.simulated_target,g.prediction)})
        for site,z in g.groupby('site_id'):
            metrics.append({'protocol':protocol,'model':model,'site_id':site,**score(z.simulated_target,z.prediction)})
    return pred,pd.DataFrame(metrics)


def main():
    p=argparse.ArgumentParser(); p.add_argument('--data',type=Path,default=ROOT/'data/scenario.csv'); p.add_argument('--out',type=Path,default=ROOT/'research/results/site_season'); a=p.parse_args()
    pred,metrics=run(prepare(a.data)); a.out.mkdir(parents=True,exist_ok=True)
    pred.to_csv(a.out/'baseline_predictions.csv',index=False); metrics.to_csv(a.out/'baseline_metrics.csv',index=False)
    summary={'scope':'2022 development only; simulated targets; training through 2021. LOSO unseen sites fall back to training-site seasonal means, then global mean. No production artifacts changed.', 'pooled':metrics[metrics.site_id=='ALL'].drop(columns='site_id').to_dict('records')}
    (a.out/'baseline_summary.json').write_text(json.dumps(summary,indent=2,allow_nan=False),encoding='utf-8'); print(json.dumps(summary,indent=2))

if __name__=='__main__': main()
