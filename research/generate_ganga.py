import numpy as np,pandas as pd
from pathlib import Path
P=Path(__file__).resolve().parent
import argparse
parser=argparse.ArgumentParser(); parser.add_argument("--seed",type=int,default=42); parser.add_argument("--out",type=Path,default=P); args=parser.parse_args(); args.out.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(args.seed)
d=pd.read_csv(P/'Ganga_Weekly_Phase3_Water_Quality.csv'); original=d.copy(); dates=pd.to_datetime(d.week_start); year=dates.dt.year; month=dates.dt.month
sites=sorted(d.site_id.unique()); n=len(d); provenance=pd.DataFrame({'site_id':d.site_id,'week_start':d.week_start})
def put(c,v,label='synthetic scenario'):
 d[c]=np.asarray(v); provenance[c]=label
# Explicit scenario priors, not measured local statistics. Population per km2 in local buffer.
priors=pd.DataFrame({'site_id':sites,'dry_discharge':[180,230,300,450,900,1200,2400,3500],'population':[1200,2200,650,4500,3200,4700,5200,950],'urban':[12,22,8,48,35,48,50,12],'agriculture':[20,35,65,32,40,32,30,55],'forest':[55,30,12,5,8,5,4,15],'sewage':[8,18,4,110,65,95,125,8],'industry':[2,4,2,35,12,15,12,5]}); priors.to_csv(args.out/'Ganga_scenario_priors.csv',index=False)
q=np.zeros(n); pop=q.copy(); urban=q.copy(); ag=q.copy(); forest=q.copy(); sewage=q.copy(); ind=q.copy(); latent=q.copy(); ndvi=q.copy()
def ar(k,phi=.75):
 a=rng.normal(size=k)
 for j in range(1,k): a[j]=phi*a[j-1]+np.sqrt(1-phi**2)*a[j]
 return a
for i,s in enumerate(sites):
 ix=np.flatnonzero(d.site_id==s); k=len(ix); p=priors.iloc[i]; t=(year.iloc[ix].to_numpy()-2016); rain=d.rainfall_mm.iloc[ix].to_numpy()*7/d.days_in_period.iloc[ix].to_numpy(); wet=pd.Series(rain).ewm(span=5).mean().to_numpy(); m=month.iloc[ix].to_numpy(); mon=np.exp(-((m-8)/1.9)**2); z=ar(k); latent[ix]=z
 q[ix]=p.dry_discharge*(1+ (3.2+i*.32)*mon+0.012*wet)*np.exp(.18*z)
 pop[ix]=p.population*1.017**t; urban[ix]=p.urban+.35*t; ag[ix]=p.agriculture-.2*t; forest[ix]=p.forest-.1*t
 sewage[ix]=p.sewage*1.015**t*np.exp(.12*ar(k)); ind[ix]=p.industry*1.02**t*np.exp(.15*ar(k)); ndvi[ix]=np.clip(.18+.004*forest[ix]+.002*ag[ix]+.12*mon+.025*z,.05,.85)
# couple adjacent reaches through shared upstream flow component, allowing withdrawals
for i in range(1,len(sites)):
 ix=np.flatnonzero(d.site_id==sites[i]); prev=np.flatnonzero(d.site_id==sites[i-1]); q[ix]=.75*q[ix]+.25*q[prev]
for c,v in [('discharge_m3_s',q),('population_density_km2',pop),('urban_land_pct',urban),('agricultural_land_pct',ag),('forest_land_pct',forest),('other_land_pct',100-urban-ag-forest),('ndvi',ndvi),('untreated_sewage_mld',sewage),('industrial_discharge_mld',ind),('flow_velocity_m_s',np.clip(.65*(q/500)**.22*np.exp(.1*latent),.2,3.5))]: put(c,v)
# impute by site and calendar month, fallback site then global; robust observed distribution, preserve raw values separately
bounds={'water_temperature_c':(0,45),'ph':(4,10),'do_mg_l':(0,18),'bod_mg_l':(0,40),'turbidity_ntu':(0,3000),'conductivity_us_cm':(1,5000),'tds_mg_l':(0,3000),'total_solids_mg_l':(0,5000),'fecal_coliform_mpn_100ml':(0,1e7)}
for c,(lo,hi) in bounds.items():
 raw=d[c].copy(); valid=raw.between(lo,hi); clean=raw.where(valid); log=c in ['bod_mg_l','turbidity_ntu','conductivity_us_cm','tds_mg_l','total_solids_mg_l','fecal_coliform_mpn_100ml']; a=np.log1p(clean) if log else clean
 defaults={'water_temperature_c':22,'ph':7.5,'do_mg_l':8,'bod_mg_l':2,'turbidity_ntu':30,'conductivity_us_cm':250,'tds_mg_l':150,'total_solids_mg_l':200,'fecal_coliform_mpn_100ml':1000}
 med=np.zeros(n); spread=np.zeros(n)
 for yy in sorted(year.unique()):
  past=year<yy; current=year==yy; hist=pd.DataFrame({'a':a[past],'site':d.site_id[past],'month':month[past]}); by=hist.groupby(['site','month']).a.median(); bysite=hist.groupby('site').a.median(); glob=hist.a.median(); default=np.log1p(defaults[c]) if log else defaults[c]; glob=glob if pd.notna(glob) else default
  ix=np.flatnonzero(current); med[ix]=[next((v for v in [by.get((d.site_id.iloc[j],month.iloc[j]),np.nan),bysite.get(d.site_id.iloc[j],np.nan),glob] if pd.notna(v)),default) for j in ix]
  st=(hist.a-hist.a.median()).abs().median(); spread[ix]=float(st)*1.4826 if pd.notna(st) and st>0 else (.2 if log else max(.1,abs(default)*.08))
 sim=med+spread*(.5*latent+.65*rng.normal(size=n)); sim=np.expm1(sim) if log else sim
 d[c]=raw.where(valid,np.clip(sim,lo,hi)); provenance[c]=np.where(valid,'CWC observed weekly mean',np.where(raw.notna(),'synthetic replacement; raw flagged','synthetic imputation using earlier years / cold-start assumptions'))

# No COD measurements: explicit proxy scenario; TSS not inferred as observed
put('cod_mg_l',np.clip(d.bod_mg_l*(2.5+ rng.uniform(.5,2,n)),0,180)); put('tss_mg_l',np.clip(8+1.1*d.turbidity_ntu+0.25*d.rainfall_mm,1,3500)); put('resuspension_index',np.clip((d.flow_velocity_m_s/2)**2*(1+d.tss_mg_l/300),0,10)); put('runoff_proxy_mm',d.rainfall_mm*(.12+.005*urban+.002*ag));
# concentration scale anchored only to supplied published-extraction table; not independent validation
obs=pd.read_csv(P/'ganga_phase1/03_observed_microplastics.csv'); means=obs.groupby('site_id').mp_particles_m3.mean(); base=np.interp(np.arange(8),[1,3,5],[means['G02'],means['G04'],means['G06']]); base[0]*=.8; base[6:]*=1.05
conc=np.zeros(n); load=np.zeros(n)
for i,s in enumerate(sites):
 ix=np.flatnonzero(d.site_id==s); p=priors.iloc[i]; local=base[i]*p.dry_discharge*(.65+.35*sewage[ix]/p.sewage+.12*ind[ix]/p.industry+.025*d.runoff_proxy_mm.iloc[ix].to_numpy()+.12*d.resuspension_index.iloc[ix].to_numpy())*np.exp(.24*latent[ix]+.25*rng.normal(size=len(ix)))
 incoming=0 if i==0 else .30*load[prev]; load[ix]=local+incoming; conc[ix]=load[ix]/q[ix]; prev=ix
put('mp_concentration_particles_m3',conc,'synthetic scenario; published concentration scale only'); put('mp_flux_particles_s',conc*q,'derived from synthetic concentration and discharge'); d['data_status']='hybrid scenario; not measured microplastic history'; d['water_quality_source']='mixed; see cell provenance';
for c in original.columns:
 if c not in provenance and c not in ['site_id','week_start']: provenance[c]='NASA POWER gridded estimate' if c in original.columns[19:29] else 'original metadata / updated status'
d.to_csv(args.out/'Ganga_Hybrid_Scenario_2016_2025.csv',index=False); provenance.to_csv(args.out/'Ganga_Cell_Provenance.csv',index=False)
assert not d.isna().any().any(); assert np.allclose(d.mp_flux_particles_s,d.mp_concentration_particles_m3*d.discharge_m3_s)
print(d.shape); print(d.groupby('location')[['discharge_m3_s','mp_concentration_particles_m3']].mean()); print('replaced flagged',sum((provenance[c]=='synthetic replacement; raw flagged').sum() for c in bounds)); print(d.mp_concentration_particles_m3.describe())
