"""Independent physical-clock reconstruction; no TensorFlow/source sampler import."""
from pathlib import Path
import itertools,json,math
import numpy as np
R=Path(__file__).resolve().parents[1]
def main():
 rows=json.loads((R/'results/records.json').read_text());values=np.load(R/'results/outputs.npy');s=json.loads((R/'results/summary.json').read_text())
 expected=list(itertools.product([150,600],[.5,1.,2.,3.,4.,5.],[.5,.8,1.,1.5,2.,3.],range(4),['short','full']))
 assert len(rows)==len(expected)==576 and values.shape==(576,3,600)
 for i,(r,e) in enumerate(zip(rows,expected)):
  assert tuple(r[k] for k in ['n','frequency','speed','phase_id','mode'])==e
  n,f,speed,phase,mode=e;steps=n//3 if mode=='short' else n;assert r['steps']==steps and r['target']==f*speed
  x=np.sin(2*np.pi*f*np.arange(n)/30+phase*np.pi/2).astype(np.float32)
  length=int(np.floor(np.float32(n)/np.float32(speed))) if speed>1 else n
  for arm in range(3):
   a=r['arms'][arm];o=a['offset'];idx=(o+np.arange(steps))%length
   assert o>=0 and o<(length-(steps-1) if length>steps-1 else length)
   # Explicit linear interpolant, not np.interp and not the native implementation.
   pos=(np.arange(n,dtype=np.float32)*np.float32(speed))
   if arm<2:
    coordinate=pos*((n-1)/n) if arm==0 else pos
    coordinate=np.minimum(coordinate,n-1);low=np.floor(coordinate).astype(int);high=np.minimum(low+1,n-1);fraction=coordinate-low
    predicted=(x[low]*(1-fraction)+x[high]*fraction)[:length][idx]
   else:predicted=np.sin(2*np.pi*f*(idx*speed)/30+phase*np.pi/2)
   assert np.max(np.abs(predicted-values[i,arm,:steps]))<2e-4,(i,arm)
   assert np.all(np.isnan(values[i,arm,steps:]))
   eligible=steps<=length and max(pos[idx])<=n-1
   assert a['eligible']==bool(eligible)
   if f*speed>=15-1e-10:assert a['fitted_frequency'] is None
   else:
    estimate=a['fitted_frequency'];assert abs(a['relative_frequency_error']-abs(estimate-f*speed)/(f*speed))<1e-12
    t=np.arange(steps)/30;basis=np.array([np.sin(2*np.pi*estimate*t),np.cos(2*np.pi*estimate*t),np.ones(steps)]).T
    coef=np.linalg.pinv(basis)@values[i,arm,:steps];residual=np.mean((basis@coef-values[i,arm,:steps])**2)
    assert math.isclose(residual,a['fit_mse'],rel_tol=1e-7,abs_tol=1e-12)
 primary=[r for r in rows if r['mode']=='short' and r['target']<15-1e-10];assert s['primary_cases']==len(primary)==280
 delta=[r['arms'][1]['relative_frequency_error']-r['arms'][0]['relative_frequency_error'] for r in primary]
 assert s['corrected_minus_released']=={'wins':sum(d< -1e-6 for d in delta),'ties':sum(abs(d)<=1e-6 for d in delta),'losses':sum(d>1e-6 for d in delta)}
 for j,name in enumerate(['released','endpoint_corrected','analytic_reference']):
  assert math.isclose(s['primary_mean_relative_error'][name],np.mean([r['arms'][j]['relative_frequency_error'] for r in primary]),rel_tol=1e-12)
  assert s['primary_threshold_pass'][name]==sum(r['arms'][j]['relative_frequency_error']<=.001 for r in primary)
  assert s['eligible_cases'][name]==sum(r['arms'][j]['eligible'] for r in rows)
 print('Independent census, all1728physical sequences, crop offsets, support flags, fit residuals and primary summaries pass')
if __name__=='__main__':main()
