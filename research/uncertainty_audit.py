"""Audit the frozen production interval; never train or select a model."""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
TARGET = 'mp_concentration_particles_m3'


def summarize(frame):
    y, lo, hi = (frame[c].to_numpy() for c in ['target','lower','upper'])
    return {'n': len(frame), 'coverage': float(np.mean((y >= lo) & (y <= hi))),
            'mean_width': float(np.mean(hi-lo)), 'median_width': float(np.median(hi-lo)),
            'below_interval': int(np.sum(y < lo)), 'above_interval': int(np.sum(y > hi)),
            'rmse': float(np.sqrt(np.mean((y-frame.prediction.to_numpy())**2)))}


def audit_rows(data, bundle):
    features = bundle['features']
    x = data[features]
    pred = np.asarray(bundle['model'].predict(x), dtype=float)
    q = float(bundle['interval_q'])
    if not np.isfinite(q) or q < 0 or not np.isfinite(pred).all():
        raise ValueError('Invalid predictions or interval radius')
    outside = pd.DataFrame({c: ~x[c].between(*bundle['ranges'][c]) for c in features}, index=x.index)
    out = data[['site_id','location','week_start','year','season']].copy()
    out['target'] = data[TARGET]
    out['prediction'] = pred
    out['lower'] = np.maximum(0, pred-q)
    out['upper'] = pred+q
    if (out.upper < out.lower).any():
        raise ValueError('Invalid interval: frozen prediction is too negative')
    out['outside_count'] = outside.sum(axis=1)
    out['outside_features'] = outside.apply(lambda r: ';'.join(r.index[r]), axis=1)
    out['range_status'] = np.where(out.outside_count > 0, 'outside', 'within')
    out['covered'] = out.target.between(out.lower,out.upper)
    return out, outside


def run(root, output):
    import joblib
    d = pd.read_csv(root/'data/scenario.csv')
    dates = pd.to_datetime(d.week_start)
    d['year'] = dates.dt.year
    month = dates.dt.month
    d['month_sin'] = np.sin(2*np.pi*month/12)
    d['month_cos'] = np.cos(2*np.pi*month/12)
    d['season'] = np.select([month.isin([12,1,2]),month.isin([3,4,5]),month.isin([6,7,8,9])],['Winter','Pre-monsoon','Monsoon'],default='Post-monsoon')
    b = joblib.load(root/'model.joblib')
    m = json.loads((root/'metrics.json').read_text())
    if b['sha256'] != hashlib.sha256((root/'data/scenario.csv').read_bytes()).hexdigest():
        raise ValueError('Dataset does not match frozen model')
    nominal = float(m['uncertainty']['nominal_level'])
    if not np.isclose(b['interval_q'], m['uncertainty']['half_width']):
        raise ValueError('Model and metrics disagree on interval radius')
    records, summaries, ranges = [], [], []
    for period, years in [('calibration',[2023]),('test',[2024,2025])]:
        subset = d[d.year.isin(years)]
        if subset.empty: raise ValueError(f'Missing {period} records')
        a, flags = audit_rows(subset,b)
        a['period'] = period
        records.append(a)
        summaries.append({'period':period,'group':'overall','value':'all',**summarize(a)})
        for group in ['year','location','season','range_status']:
            for value, rows in a.groupby(group):
                summaries.append({'period':period,'group':group,'value':str(value),**summarize(rows)})
        for feature in flags:
            ranges.append({'period':period,'feature':feature,'n':len(a),'outside_n':int(flags[feature].sum()),'outside_fraction':float(flags[feature].mean())})
    table = pd.DataFrame(summaries)
    table['nominal_coverage'] = nominal
    table['coverage_gap'] = table.coverage-nominal
    output.mkdir(parents=True,exist_ok=True)
    pd.concat(records,ignore_index=True).to_csv(output/'interval_predictions.csv',index=False)
    table.to_csv(output/'coverage_metrics.csv',index=False)
    pd.DataFrame(ranges).to_csv(output/'range_audit.csv',index=False)
    summary = {'scope':'Descriptive audit of frozen simulator model and existing intervals; not selection, recalibration, or independent field validation. Temporal dependence and small subgroups limit interpretation; individual feature ranges do not establish joint support.', 'model':m['selected'],'nominal_coverage':nominal,'half_width':float(b['interval_q']),'overall':table[table.group=='overall'].to_dict('records')}
    (output/'uncertainty_summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    print(table.to_string(index=False)); print(json.dumps(summary,indent=2))

if __name__ == '__main__':
    p=argparse.ArgumentParser(); p.add_argument('--root',type=Path,default=ROOT); p.add_argument('--out',type=Path,default=None); a=p.parse_args(); run(a.root,a.out or a.root/'research/results/uncertainty')
