from pathlib import Path
from io import BytesIO
import hashlib,json,threading,os
import pandas as pd,numpy as np,joblib,shap
from fastapi import FastAPI,HTTPException
from fastapi.responses import FileResponse,StreamingResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel,Field,ConfigDict
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,Table,TableStyle,PageBreak
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.pagesizes import A4
from train import load,TARGET,seasons
from functools import lru_cache
P=Path(__file__).resolve().parent; d=load(); b=joblib.load(P/'model.joblib'); model=b['model']; features=b['features']; metrics=json.loads((P/'metrics.json').read_text()); prov=pd.read_csv(P/'data/provenance.csv'); lit=pd.read_csv(P/'data/literature.csv'); tests=pd.read_csv(P/'test_predictions.csv'); lock=threading.RLock()
assert b['sha256']==hashlib.sha256((P/'data/scenario.csv').read_bytes()).hexdigest(), 'Dataset changed: run python train.py'
assert not d.duplicated(['site_id','week_start']).any() and not d.isna().any().any()
assert np.allclose(d[TARGET]*d.discharge_m3_s,d.mp_flux_particles_s)
SCOPE='Research simulation: microplastic targets, discharge and anthropogenic inputs are synthetic. Not measured pollution, causal evidence or an operational forecast.'
LABELS={'mp_concentration_particles_m3':('Microplastic concentration','particles/m³'),'mp_flux_particles_s':('Nominal particle flux','particles/s'),'rainfall_mm':('Rainfall total','mm'),'air_temperature_c':('Air temperature','°C'),'water_temperature_c':('Water temperature','°C'),'discharge_m3_s':('River discharge','m³/s'),'flow_velocity_m_s':('Flow velocity','m/s'),'ph':('pH','pH'),'do_mg_l':('Dissolved oxygen','mg/L'),'bod_mg_l':('BOD','mg/L'),'cod_mg_l':('COD proxy','mg/L'),'tss_mg_l':('TSS proxy','mg/L'),'turbidity_ntu':('Turbidity','NTU'),'conductivity_us_cm':('Conductivity','µS/cm'),'tds_mg_l':('Dissolved solids','mg/L'),'total_solids_mg_l':('Total solids','mg/L'),'fecal_coliform_mpn_100ml':('Faecal coliform','MPN/100mL'),'population_density_km2':('Population density','people/km²'),'untreated_sewage_mld':('Untreated sewage','MLD'),'industrial_discharge_mld':('Industrial discharge','MLD'),'urban_land_pct':('Urban land','%'),'agricultural_land_pct':('Agricultural land','%'),'forest_land_pct':('Forest land','%'),'other_land_pct':('Other land','%'),'ndvi':('NDVI','index'),'humidity_pct':('Humidity','%'),'wind_speed_m_s':('Wind speed','m/s'),'solar_radiation_daily_mean':('Solar radiation daily mean','kWh/m²/day'),'surface_pressure_kpa':('Surface pressure','kPa'),'max_temperature_c':('Maximum air temperature','°C'),'min_temperature_c':('Minimum air temperature','°C'),'resuspension_index':('Resuspension proxy','index'),'runoff_proxy_mm':('Runoff proxy','mm')}
LABELS_MODEL={'month_sin':('Seasonal timing (sine)','index'),'month_cos':('Seasonal timing (cosine)','index'),'latitude_approx':('Approximate latitude','degrees'),'longitude_approx':('Approximate longitude','degrees')}
app=FastAPI(title='GangaLens AI',version='3.0'); app.add_middleware(CORSMiddleware,allow_origins=['http://localhost:5173','http://127.0.0.1:5173'],allow_methods=['GET','POST'],allow_headers=['*']); app.mount('/static',StaticFiles(directory=P/'static'),name='static')
@app.get('/')
def home(): return FileResponse(P/'static/index.html')
@app.get('/api/health')
def health(): return {'status':'ok','model':metrics['selected'],'rows':len(d),'dataset_sha256':b['sha256']}
@app.get('/api/sites')
def sites(): return d[['site_id','location','latitude_approx','longitude_approx']].drop_duplicates().sort_values('site_id').to_dict('records')
@app.get('/api/meta')
def meta(): return {'sites':sites(),'years':sorted(d.year.unique().tolist()),'rows':len(d),'columns':len(pd.read_csv(P/'data/scenario.csv',nrows=0).columns),'scope':SCOPE,'fields':{k:{'label':v[0],'unit':v[1]} for k,v in LABELS.items()},'selected_model':metrics['selected'],'controls':{'rainfall_change':{'label':'Rainfall','min':-100,'max':100},'discharge_change':{'label':'River discharge','min':-50,'max':100},'sewage_change':{'label':'Untreated sewage','min':-100,'max':100},'industry_change':{'label':'Industrial discharge','min':-100,'max':100}}}
def subset(site_id,year):
 x=d[(d.site_id==site_id)&(d.year==year)].sort_values('week_start');
 if x.empty: raise HTTPException(404,'Unknown site or year')
 return x
@app.get('/api/history/{site_id}/{year}')
def history(site_id:str,year:int):
 x=subset(site_id,year); q=prov[(prov.site_id==site_id)&prov.week_start.isin(x.week_start)]; return {'location':x.location.iloc[0],'rows':x[['week_start','week_end','days_in_period',*LABELS]].to_dict('records'),'provenance':q.to_dict('records'),'scope':SCOPE}
@app.get('/api/overview/{year}')
def overview(year:int):
 x=d[d.year==year];
 if x.empty: raise HTTPException(404,'Unknown year')
 out=[]
 for (sid,loc),g in x.groupby(['site_id','location']):
  w=g.days_in_period; out.append({'site_id':sid,'location':loc,'concentration':float(np.average(g[TARGET],weights=w)),'discharge':float(np.average(g.discharge_m3_s,weights=w)),'rainfall':float(g.rainfall_mm.sum()),'flux':float(np.average(g.mp_flux_particles_s,weights=w)),'records':len(g)})
 return out
from feature_contract import contract
@app.get('/api/feature-contract')
def feature_contract(): return contract()
@app.get('/api/metrics')
def get_metrics(): return metrics
@app.get('/api/evaluation')
def evaluation(): return tests.to_dict('records')
@app.get('/api/literature')
def literature(): return lit.to_dict('records')
@app.get('/api/sources')
def sources():
 counts={c:{str(k):int(v) for k,v in prov[c].value_counts().items()} for c in LABELS if c in prov}; return {'methodology':(P/'data/Ganga_Methodology.txt').read_text(),'counts':counts,'scope':SCOPE,'links':{'NASA POWER':'https://power.larc.nasa.gov/','CWC':'https://nwdp.nwic.gov.in/','Toxics Link':str(lit.source_url.iloc[0])},'literature_records':len(lit),'discharge_status':'Provisional synthetic; no GloFAS file supplied'}
class Scenario(BaseModel):
 model_config=ConfigDict(extra='forbid',allow_inf_nan=False)
 site_id:str; week_start:str; rainfall_change:float=Field(0,ge=-100,le=100); discharge_change:float=Field(0,ge=-50,le=100); sewage_change:float=Field(0,ge=-100,le=100); industry_change:float=Field(0,ge=-100,le=100)
def row_for(site,week):
 x=d[(d.site_id==site)&(d.week_start==week)];
 if x.empty: raise HTTPException(404,'Unknown site/week')
 return x
# Tree SHAP is evaluated on the fitted tree model; fallback permutation SHAP for non-tree models.
try:
 if metrics['selected']=='CatBoost':explainer=shap.TreeExplainer(model,feature_perturbation='tree_path_dependent')
 else:explainer=shap.TreeExplainer(model,data=b['background'],feature_perturbation='interventional') if metrics['selected'] in ['Random Forest'] else shap.Explainer(model.predict,b['background'],algorithm='permutation',seed=42)
except Exception:
 explainer=shap.Explainer(model.predict,b['background'],algorithm='permutation',seed=42)
def explain(X):
 with lock:
  e=explainer(X,check_additivity=False) if isinstance(explainer,shap.TreeExplainer) else explainer(X,max_evals=2*len(features)+1)
 return e
@app.post('/api/scenario')
def scenario(s:Scenario):
 x=row_for(s.site_id,s.week_start); base=x[features].copy(); z=base.copy()
 for c,p in [('rainfall_mm',s.rainfall_change),('discharge_m3_s',s.discharge_change),('untreated_sewage_mld',s.sewage_change),('industrial_discharge_mld',s.industry_change)]: z[c]*=1+p/100
 z['flow_velocity_m_s']*=(1+s.discharge_change/100)**.22
 baseline=float(model.predict(base)[0]); estimate=float(model.predict(z)[0]); e=explain(z); expected=float(np.asarray(e.base_values).ravel()[0]); vals=np.asarray(e.values)[0]; effects=[{'feature':c,'label':LABELS.get(c,LABELS_MODEL.get(c,(c.replace('_',' '),'')))[0],'value':float(z[c].iloc[0]),'shap':float(v)} for c,v in zip(features,vals)]
 warnings=[c for c in features if not b['ranges'][c][0]<=float(z[c].iloc[0])<=b['ranges'][c][1]]
 details=interpret(effects,expected,estimate,baseline,warnings); q=b['interval_q']; groups=group_effects(effects)
 return {'interpretation':details,'groups':groups,'interval':[max(0,estimate-q),estimate+q],'interval_note':'90% nominal residual interval calibrated on 2023 synthetic targets; not validated for modified scenarios or real pollution.','location':x.location.iloc[0],'week_start':s.week_start,'baseline':baseline,'scenario':estimate,'change_pct':100*(estimate-baseline)/baseline if baseline else None,'baseline_flux':baseline*float(base.discharge_m3_s.iloc[0]),'flux':estimate*float(z.discharge_m3_s.iloc[0]),'simulated_target':float(x[TARGET].iloc[0]),'expected_value':expected,'shap_sum':expected+float(vals.sum()),'contributions':sorted(effects,key=lambda a:abs(a['shap']),reverse=True),'outside_training_range':warnings,'scope':SCOPE+' Changes are conditional sensitivity, not causal; other inputs held fixed, velocity scaled with discharge.'}
@app.get('/api/explain/global')
@lru_cache(maxsize=1)
def global_explanation():
 # Deterministic sample of held-out rows, not fabricated chart values.
 X=d[d.year.isin(metrics['periods']['test'])][features].sample(min(60,metrics['counts']['test']),random_state=42); e=explain(X); a=np.asarray(e.values); return {'beeswarm':[{ 'feature':c,'label':LABELS.get(c,LABELS_MODEL.get(c,(c.replace('_',' '),'')))[0],'points':[{'shap':float(a[j,i]),'value':float(X.iloc[j,i])} for j in range(len(X))]} for i,c in enumerate(features)],'sample_count':len(X),'method':('Tree-path-dependent SHAP' if metrics['selected']=='CatBoost' else 'Interventional Tree SHAP') if isinstance(explainer,shap.TreeExplainer) else 'Permutation SHAP','features':sorted([{'feature':c,'label':LABELS.get(c,LABELS_MODEL.get(c,(c.replace('_',' '),'')))[0],'importance':float(np.abs(a[:,i]).mean())} for i,c in enumerate(features)],key=lambda q:q['importance'],reverse=True),'scope':SCOPE}
@app.get('/api/download')
def download(): return FileResponse(P/'data/scenario.csv',filename='Ganga_hybrid.csv')
@app.get('/api/download/{kind}')
def downloads(kind:str):
 options={'provenance':P/'data/provenance.csv','observed':P/'data/observed.csv','literature':P/'data/literature.csv','evaluation':P/'test_predictions.csv','methodology':P/'data/Ganga_Methodology.txt','history':P/'research/Ganga_Weekly_Phase3_Water_Quality.csv','seine':P/'research/ganga_phase1/04_seine_reference.csv'}
 if kind not in options: raise HTTPException(404,'Unknown download')
 return FileResponse(options[kind],filename=options[kind].name)
@app.post('/api/report')
def report(s:Scenario):
 from xml.sax.saxutils import escape
 x=row_for(s.site_id,s.week_start); y=int(x.year.iloc[0]); h=subset(s.site_id,y); r=scenario(s); out=BytesIO(); styles=getSampleStyleSheet(); doc=SimpleDocTemplate(out,pagesize=A4,rightMargin=40,leftMargin=40,topMargin=38,bottomMargin=38); story=[Paragraph('GangaLens AI | Environmental scenario report',styles['Title']),Paragraph(f'{escape(r["location"])} | {s.week_start} | {metrics["selected"]}',styles['Heading2']),Paragraph(escape(SCOPE),styles['BodyText']),Spacer(1,12)]
 def table(rows,widths):
  t=Table(rows,colWidths=widths,repeatRows=1); t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#153d42')),('TEXTCOLOR',(0,0),(-1,0),colors.white),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#edf5f4')]),('VALIGN',(0,0),(-1,-1),'TOP'),('FONTSIZE',(0,0),(-1,-1),9),('BOTTOMPADDING',(0,0),(-1,-1),5),('TOPPADDING',(0,0),(-1,-1),5)])); story.extend([t,Spacer(1,10)])
 table([['Annual context','Value'],['Weekly periods',str(len(h))],['Mean simulated concentration (particles/m3)',f'{np.average(h[TARGET],weights=h.days_in_period):.3f}'],['Total rainfall (mm)',f'{h.rainfall_mm.sum():.1f}'],['Mean simulated discharge (m3/s)',f'{np.average(h.discharge_m3_s,weights=h.days_in_period):.1f}']],[345,160]); story.append(Paragraph('Scenario results (conditional model response)',styles['Heading2'])); table([['Metric','Value'],['Baseline prediction (particles/m3)',f'{r["baseline"]:.3f}'],['Scenario prediction (particles/m3)',f'{r["scenario"]:.3f}'],['Nominal scenario flux (particles/s)',f'{r["flux"]:.1f}'],*[[k.replace('_change','').replace('_',' ').title()+' change',f'{v:+.0f}%'] for k,v in s.model_dump().items() if k.endswith('_change')]], [345,160]); story.append(Paragraph('Leading SHAP contributions (particles/m3)',styles['Heading2'])); table([['Feature','Contribution']]+[[a['label'].replace('µ','u'),f'{a["shap"]:+.4f}'] for a in r['contributions'][:6]],[345,160]); story.append(PageBreak()); story.append(Paragraph('Plain-language interpretation',styles['Heading2'])); story.extend([Paragraph(escape(t),styles['BodyText']) for t in r['interpretation']]); story.append(Spacer(1,10)); table([['Uncertainty and grouped attribution','Value'],['Nominal scenario interval',f'{r["interval"][0]:.3f} to {r["interval"][1]:.3f} particles/m3']]+[[g['group'],f'{g["net"]:+.4f}'] for g in r['groups']],[345,160]); story.append(Paragraph(escape(r['interval_note']),styles['BodyText'])); story.append(Paragraph('Limitations: '+escape(metrics['scope'])+' Out-of-range features: '+escape(', '.join(r['outside_training_range']) or 'None')+'. Data: NASA POWER, CWC, assumed scenario parameters and supplied published extraction.',styles['BodyText'])); doc.build(story); out.seek(0); return StreamingResponse(out,media_type='application/pdf',headers={'Content-Disposition':f'attachment; filename="GangaLens_{s.site_id}_{s.week_start}.pdf"'})
@app.get('/api/analytics')
def analytics():
 x=d.copy(); x['month']=pd.to_datetime(x.week_start).dt.month; x['season']=np.select([x.month.isin([12,1,2]),x.month.isin([3,4,5]),x.month.isin([6,7,8,9])],['Winter','Pre-monsoon','Monsoon'],default='Post-monsoon'); annual=[]
 for (year,sid),g in x.groupby(['year','site_id']): annual.append({'year':int(year),'site_id':sid,'location':g.location.iloc[0],'concentration':float(np.average(g[TARGET],weights=g.days_in_period))})
 corr=x[[TARGET,*features]].corr()[TARGET].drop(TARGET).sort_values(key=abs,ascending=False); return {'annual':annual,'seasonal':[{'site_id':sid,'location':loc,'season':ss,'mean_concentration':float(np.average(g[TARGET],weights=g.days_in_period))} for (sid,loc,ss),g in x.groupby(['site_id','location','season'])],'correlations':[{'feature':k,'label':LABELS.get(k,(k.replace('_',' '),''))[0],'correlation':float(v)} for k,v in corr.items()],'scope':'Descriptive analysis of simulated outcomes, not observed environmental associations. Seasonal assignment uses the week-start month.'}

# Signed sums are group attributions, not causal estimates.
NATURAL={'rainfall_mm','air_temperature_c','humidity_pct','wind_speed_m_s','solar_radiation_daily_mean','discharge_m3_s','flow_velocity_m_s','ndvi','forest_land_pct'}
HUMAN={'population_density_km2','untreated_sewage_mld','industrial_discharge_mld','urban_land_pct','agricultural_land_pct'}
WATER={'water_temperature_c','ph','do_mg_l','bod_mg_l','turbidity_ntu','conductivity_us_cm','tds_mg_l'}
def group_effects(effects):
 groups={'Natural / hydrometeorological':NATURAL,'Human pressure proxies':HUMAN,'Water quality (mixed drivers)':WATER,'Geography / season':set(features)-NATURAL-HUMAN-WATER}
 return [{'group':g,'net':sum(a['shap'] for a in effects if a['feature'] in cols),'absolute':sum(abs(a['shap']) for a in effects if a['feature'] in cols)} for g,cols in groups.items()]
def interpret(effects,expected,estimate,baseline,warnings):
 pos=sorted([a for a in effects if a['shap']>1e-8],key=lambda a:-a['shap'])[:3]; neg=sorted([a for a in effects if a['shap']< -1e-8],key=lambda a:a['shap'])[:3]
 def describe(rows):return '; '.join(f"{a['label']} (input {a['value']:.3g} {LABELS.get(a['feature'],LABELS_MODEL.get(a['feature'],('','')))[1]}, contribution {a['shap']:+.3f} particles/m3)" for a in rows) or 'none of material size'
 mechanisms={'rainfall_mm':'Rainfall may mobilize particles through runoff, but can also dilute concentration.','discharge_m3_s':'Discharge can dilute concentration while increasing particle transport; these are different quantities.','untreated_sewage_mld':'Untreated sewage is a potential source of fibres and other particles; the input here is simulated.','industrial_discharge_mld':'Industrial effluent may carry particles, but this discharge input is an assumed proxy.','turbidity_ntu':'Turbidity can reflect suspended material, but is not a measurement of microplastics.','population_density_km2':'Population is a proxy for potential waste pressure, not a measured particle source.','month_sin':'Seasonal timing encodes the repeating calendar cycle. It may capture monsoon and dry-season differences, rather than a direct pollution source.','month_cos':'Seasonal timing encodes the repeating calendar cycle; it is not a direct pollution source.','latitude_approx':'Geographical position can proxy differences between simulated river reaches, rather than being a physical cause of pollution.','longitude_approx':'Geographical position may proxy differences between river reaches; it is not a direct cause.'}
 leading=sorted(effects,key=lambda a:-abs(a['shap']))[:5]; context=' '.join(dict.fromkeys(mechanisms[a['feature']] for a in leading if a['feature'] in mechanisms)) or 'The leading variables describe associations learned from the simulated environment, not identified pollution sources.'
 direction='higher' if estimate>expected else 'lower' if estimate<expected else 'equal to'; delta=estimate-baseline
 return [f'The model estimates {estimate:.3f} particles/m3, {direction} than its reference output of {expected:.3f}. Relative to the selected historical scenario baseline ({baseline:.3f}), the change is {delta:+.3f} particles/m3. These are different reference points.',f'The largest upward contributions are {describe(pos)}. The largest downward contributions are {describe(neg)}. SHAP contributions are relative to the fitting-period reference distribution; they do not measure causal effects.',context,'Interpret this as a conditional simulation, not an observed pollution reading. Other inputs are held fixed except velocity when discharge changes. '+('Inputs outside the fitting range: '+', '.join(warnings)+'. Extrapolation is especially uncertain.' if warnings else 'No individual feature is outside its fitting range; joint conditions may still be unfamiliar.') ]
@app.get('/api/heatmaps')
def heatmaps(site_id:str|None=None):
 x=d if site_id is None else d[d.site_id==site_id]
 if x.empty:raise HTTPException(404,'Unknown site')
 cols=[TARGET,*features]; out={}
 for method in ['pearson','spearman']:
  a=x[cols].corr(method=method);out[method]=[[None if pd.isna(v) else float(v) for v in row] for row in a.to_numpy()]
 return {'features':cols,'labels':[LABELS.get(c,LABELS_MODEL.get(c,(c.replace('_',' '),'')))[0] for c in cols],'n':len(x),'scope':'Unweighted descriptive correlations; serial dependence and simulated assumptions limit inference.',**out}
@app.get('/api/ale/{feature}')
def ale(feature:str):
 if feature not in features:raise HTTPException(404,'Unknown model feature')
 X=d[d.year<=2022][features].copy(); edges=np.unique(np.quantile(X[feature],np.linspace(0,1,11)))
 if len(edges)<2:return {'feature':feature,'points':[],'scope':'Constant feature; ALE unavailable.'}
 ids=np.clip(np.searchsorted(edges,X[feature],side='right')-1,0,len(edges)-2); deltas=[]; counts=[]
 for i in range(len(edges)-1):
  rows=X.loc[ids==i].copy();counts.append(len(rows));lo=rows.copy();hi=rows.copy();lo[feature]=edges[i];hi[feature]=edges[i+1];deltas.append(float(np.mean(model.predict(hi)-model.predict(lo))) if len(rows) else 0.)
 accum=np.cumsum(deltas)-np.asarray(deltas)/2;accum-=np.average(accum,weights=counts)
 return {'feature':feature,'points':[{'x':float((edges[i]+edges[i+1])/2),'lower':float(edges[i]),'upper':float(edges[i+1]),'effect':float(accum[i]),'n':counts[i]} for i in range(len(counts))],'scope':'First-order centered ALE on fitting rows; conditional model effect, not causal.'}
