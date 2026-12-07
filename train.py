from pathlib import Path
import os,json,hashlib,joblib,numpy as np,pandas as pd,optuna
from sklearn.base import clone
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor,GradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import mean_absolute_error,mean_squared_error,r2_score
from xgboost import XGBRegressor
from lightgbm import LGBMRegressor
from catboost import CatBoostRegressor
from stack_model import TemporalStack
P=Path(__file__).parent
BASE=['latitude_approx','longitude_approx','rainfall_mm','air_temperature_c','humidity_pct','wind_speed_m_s','solar_radiation_daily_mean','discharge_m3_s','flow_velocity_m_s','population_density_km2','untreated_sewage_mld','industrial_discharge_mld','urban_land_pct','agricultural_land_pct','forest_land_pct','ndvi','month_sin','month_cos']
WQ=['water_temperature_c','ph','do_mg_l','bod_mg_l','turbidity_ntu','conductivity_us_cm','tds_mg_l']
FEATURES=BASE+WQ; TARGET='mp_concentration_particles_m3'
def load(path=None):
 d=pd.read_csv(path or P/'data/scenario.csv'); dt=pd.to_datetime(d.week_start); d['year']=dt.dt.year; d['month_sin']=np.sin(2*np.pi*dt.dt.month/12); d['month_cos']=np.cos(2*np.pi*dt.dt.month/12); return d

def seasons(dt):
 m=pd.to_datetime(dt).dt.month; return np.select([m.isin([12,1,2]),m.isin([3,4,5]),m.isin([6,7,8,9])],['Winter','Pre-monsoon','Monsoon'],default='Post-monsoon')
def score(y,p):
 return dict(mae=float(mean_absolute_error(y,p)),rmse=float(np.sqrt(mean_squared_error(y,p))),r2=float(r2_score(y,p)) if len(y)>1 else None)
def factory(name,p):
 if name=='Mean baseline':return DummyRegressor()
 if name=='Ridge':return make_pipeline(StandardScaler(),Ridge(alpha=p.get('alpha',1)))
 if name=='Random Forest':return RandomForestRegressor(n_estimators=p.get('n',80),min_samples_leaf=p.get('leaf',5),max_depth=p.get('depth',10),random_state=42,n_jobs=2)
 if name=='Gradient Boosting':return GradientBoostingRegressor(n_estimators=p.get('n',80),max_depth=p.get('depth',3),learning_rate=p.get('lr',.06),random_state=42,loss='huber')
 if name=='XGBoost':return XGBRegressor(n_estimators=p.get('n',80),max_depth=p.get('depth',3),learning_rate=p.get('lr',.06),random_state=42,n_jobs=2,subsample=.85)
 if name=='LightGBM':return LGBMRegressor(n_estimators=p.get('n',80),max_depth=p.get('depth',3),learning_rate=p.get('lr',.06),num_leaves=15,verbosity=-1,n_jobs=2,random_state=42)
 if name=='CatBoost':return CatBoostRegressor(iterations=p.get('n',80),depth=p.get('depth',3),learning_rate=p.get('lr',.06),verbose=False,thread_count=2,random_seed=42,allow_writing_files=False)
def suggest(t,name):
 if name=='Ridge':return {'alpha':t.suggest_float('alpha',.01,100,log=True)}
 p={'n':t.suggest_int('n',60,120,step=30),'depth':t.suggest_int('depth',4,12) if name=='Random Forest' else t.suggest_int('depth',2,5)}
 if name=='Random Forest':p['leaf']=t.suggest_int('leaf',3,12)
 else:p['lr']=t.suggest_float('lr',.03,.12,log=True)
 return p

def main():
 optuna.logging.set_verbosity(optuna.logging.WARNING); d=load(); names=['Mean baseline','Ridge','Random Forest','Gradient Boosting','XGBoost','LightGBM','CatBoost']; folds=[2019,2020,2021]; results={}; params={}; models={}; oofs={}; trials=int(os.getenv('GANGA_TRIALS','3'))
 for name in names:
  def objective(t):
   p=suggest(t,name); vals=[]
   for yy in folds:
    tr=d.year<yy; va=d.year==yy; m=factory(name,p);m.fit(d.loc[tr,FEATURES],d.loc[tr,TARGET]);vals.append(score(d.loc[va,TARGET],m.predict(d.loc[va,FEATURES]))['rmse'])
   return float(np.mean(vals))
  if name=='Mean baseline':p={}; studies=[]
  else:
   st=optuna.create_study(direction='minimize',sampler=optuna.samplers.TPESampler(seed=42));st.optimize(objective,n_trials=trials);p=st.best_params;studies=[{'params':t.params,'mean_rmse':t.value} for t in st.trials]
  params[name]=p; fold_scores=[]; oo=[]
  for yy in folds:
   tr=d.year<yy;va=d.year==yy;m=factory(name,p);m.fit(d.loc[tr,FEATURES],d.loc[tr,TARGET]);pred=m.predict(d.loc[va,FEATURES]);oo.extend(pred);fold_scores.append({'year':yy,**score(d.loc[va,TARGET],pred)})
  oofs[name]=oo;tr=d.year<2022;va=d.year==2022;m=factory(name,p);m.fit(d.loc[tr,FEATURES],d.loc[tr,TARGET]);models[name]=m;results[name]={'rolling':fold_scores,'validation':score(d.loc[va,TARGET],m.predict(d.loc[va,FEATURES])),'params':p,'trials':studies}; print(name,results[name]['validation'],flush=True)
 stack_names=['Random Forest','XGBoost','LightGBM','CatBoost']; y_oof=np.concatenate([d.loc[d.year==yy,TARGET].to_numpy() for yy in folds]);meta=Ridge(alpha=1).fit(np.column_stack([oofs[n] for n in stack_names]),y_oof);stack=TemporalStack([models[n] for n in stack_names],meta);results['Stacking']={'validation':score(d.loc[d.year==2022,TARGET],stack.predict(d.loc[d.year==2022,FEATURES])),'rolling':[],'params':{'base_models':stack_names}};models['Stacking']=stack
 best=min(results,key=lambda n:results[n]['validation']['rmse']); fit=d.year<=2022;cal=d.year==2023;te=d.year>=2024
 def refit(name,cols):
  if name=='Stacking':
   base=[factory(n,params[n]).fit(d.loc[fit,cols],d.loc[fit,TARGET]) for n in stack_names]; return TemporalStack(base,meta)
  return factory(name,params[name]).fit(d.loc[fit,cols],d.loc[fit,TARGET])
 m=refit(best,FEATURES); pred=m.predict(d.loc[te,FEATURES]); cp=m.predict(d.loc[cal,FEATURES]); residual=np.abs(d.loc[cal,TARGET].to_numpy()-cp); level=.9; q=float(np.sort(residual)[min(len(residual)-1,int(np.ceil((len(residual)+1)*level))-1)]); results[best]['test']=score(d.loc[te,TARGET],pred)
 # water quality ablation selected on 2022, not test
 abname=min([n for n in names if n!='Mean baseline'],key=lambda n:results[n]['validation']['rmse']); ab=factory(abname,params[abname]).fit(d.loc[d.year<2022,BASE],d.loc[d.year<2022,TARGET]); ablation={'model':abname,'without_water_quality':score(d.loc[d.year==2022,TARGET],ab.predict(d.loc[d.year==2022,BASE])),'with_water_quality':results[abname]['validation']}
 test=d.loc[te,['site_id','location','week_start',TARGET]].copy().rename(columns={TARGET:'simulated_target'});test['prediction']=pred;test['residual']=test.simulated_target-test.prediction;test['season']=seasons(test.week_start);test['lower']=np.maximum(0,pred-q);test['upper']=pred+q;test.to_csv(P/'test_predictions.csv',index=False)
 groups={k:[{k:str(g), 'n':len(z),**score(z.simulated_target,z.prediction)} for g,z in test.groupby(k)] for k in ['location','season']}; coverage=float(((test.simulated_target>=test.lower)&(test.simulated_target<=test.upper)).mean());
 seed_results=[]
 for path in sorted((P/'research/seed_runs').glob('*/Ganga_Hybrid_Scenario_2016_2025.csv')):
  sd=load(path); mask=sd.year>=2024; pp=m.predict(sd.loc[mask,FEATURES]); seed_results.append({'seed':int(path.parent.name),**score(sd.loc[mask,TARGET],pp),'mean_target':float(sd[TARGET].mean()),'locations':sd.groupby('location')[TARGET].mean().to_dict()})
 joblib.dump({'model':m,'features':FEATURES,'background':d.loc[fit,FEATURES].sample(24,random_state=42),'sha256':hashlib.sha256((P/'data/scenario.csv').read_bytes()).hexdigest(),'ranges':{c:[float(d.loc[fit,c].min()),float(d.loc[fit,c].max())] for c in FEATURES},'interval_q':q},P/'model.joblib')
 report={'periods':{'train':[2016,2022],'validation':[2022],'calibration':[2023],'test':[2024,2025]},'selected':best,'metrics':results,'counts':{'train':int(fit.sum()),'validation':int((d.year==2022).sum()),'calibration':int(cal.sum()),'test':int(te.sum())},'scope':'Retrospective simulator fidelity only. Earlier-year water-quality imputation; observed same-week inputs allowed. Literature scale and assumed priors are not independent validation. Calibration intervals have no real-world coverage guarantee.','groups':groups,'uncertainty':{'nominal_level':level,'calibration_n':int(cal.sum()),'half_width':q,'test_coverage':coverage,'method':'2023 absolute residual quantile; temporal dependence limits coverage guarantees'},'ablation':ablation,'seed_sensitivity':seed_results,'optuna_trials_per_model':trials,'rolling_years':folds};(P/'metrics.json').write_text(json.dumps(report,indent=2));print('SELECTED',best,results[best]['test'],flush=True)
if __name__=='__main__':main()
