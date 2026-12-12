"""Execute frozen native interpolation census; do not import the training pipeline."""
from pathlib import Path
import ast, itertools, json, math, os, hashlib
os.environ['CUDA_VISIBLE_DEVICES']='-1'
os.environ['TF_CPP_MIN_LOG_LEVEL']='2'
import numpy as np
import tensorflow as tf
import tensorflow_probability as tfp
from typing import Optional
ROOT=Path(__file__).resolve().parents[1]
tf.config.threading.set_intra_op_parallelism_threads(1)
tf.config.threading.set_inter_op_parallelism_threads(1)

def native(correct=False):
    src=(ROOT/'vendor/augmentation.py').read_text()
    tree=ast.parse(src)
    names={'_sample_or_pad_sequence_indices','arbitrary_speed_subsample'}
    selected=ast.Module(body=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in names],type_ignores=[])
    if correct:
        # Exactly one endpoint change in the selected source, without reimplementing the sampler.
        class Fix(ast.NodeTransformer):
            def visit_keyword(self,node):
                if node.arg=='x_ref_max':
                    node.value=ast.parse('[len(frames)-1] * (img_size * img_size * channels)',mode='eval').body
                return node
        selected=Fix().visit(selected)
    ns={'tf':tf,'tfp':tfp,'Optional':Optional}
    exec(compile(ast.fix_missing_locations(selected),'native-augmentation','exec'),ns)
    return ns['arbitrary_speed_subsample']

def fit(y,target):
    if target>=15-1e-10:return None,None
    t=np.arange(len(y))/30
    def loss(f):
        a=np.column_stack([np.sin(2*np.pi*f*t),np.cos(2*np.pi*f*t),np.ones(len(t))])
        z=np.linalg.lstsq(a,y,rcond=None)[0]
        return float(np.mean((y-a@z)**2))
    grid=np.linspace(max(.01,.8*target),min(14.999999,1.2*target),401)
    idx=min(range(401),key=lambda i:loss(grid[i]));lo=grid[max(0,idx-1)];hi=grid[min(400,idx+1)]
    ratio=(math.sqrt(5)-1)/2
    for _ in range(60):
        a=hi-ratio*(hi-lo);b=lo+ratio*(hi-lo)
        if loss(a)<loss(b):hi=b
        else:lo=a
    f=(lo+hi)/2
    return f,loss(f)

def locate(output,source):
    # Independent candidate crop enumeration is also checked in check.py.
    n=len(output);length=len(source);maxoff=length-(n-1) if length>n-1 else length
    errors=[np.max(np.abs(output-source[(o+np.arange(n))%length])) for o in range(maxoff)]
    off=int(np.argmin(errors));assert errors[off]<2e-4,(off,errors[off])
    return off,float(errors[off])

def main():
    functions=[native(),native(True)]
    inputs=list(itertools.product([150,600],[.5,1.,2.,3.,4.,5.],[.5,.8,1.,1.5,2.,3.],range(4),['short','full']))
    arrays=np.full((len(inputs),3,600),np.nan,dtype=np.float64);records=[]
    for i,(n,f,s,phase_id,mode) in enumerate(inputs):
        phase=phase_id*np.pi/2;steps=n//3 if mode=='short' else n
        frames=np.sin(2*np.pi*f*np.arange(n)/30+phase).astype(np.float32)
        row={'id':i,'n':n,'frequency':f,'speed':s,'phase_id':phase_id,'mode':mode,'steps':steps,'target':f*s,'arms':[]}
        corrected_offset=None;length=int(n//np.float32(s)) if s>1 else n
        for arm,func in enumerate(functions):
            tf.random.set_seed(20261213)
            y=func((tf.constant(frames.reshape(n,1,1,1)),tf.constant(s,tf.float32)),num_steps=steps,random=True,img_size=1,channels=1).numpy().reshape(-1)
            # TFP grid is closed at N (released) or N-1 (corrected).
            z=np.arange(n,dtype=np.float32)*np.float32(s)
            coords=z*(n-1)/n if arm==0 else z
            interp=np.interp(coords,np.arange(n),frames)[:length]
            off,match=locate(y,interp)
            if arm==1:corrected_offset=off
            eligible=steps<=length and float(np.max(z[(off+np.arange(steps))%length]))<=n-1
            freq,resid=fit(y,f*s);arrays[i,arm,:steps]=y
            row['arms'].append({'name':['released','endpoint_corrected'][arm],'offset':off,'independent_sample_max_error':match,'eligible':bool(eligible),'fitted_frequency':freq,'relative_frequency_error':None if freq is None else abs(freq-f*s)/(f*s),'fit_mse':resid})
        z=(corrected_offset+np.arange(steps))%length
        y=np.sin(2*np.pi*f*(z*s)/30+phase);freq,resid=fit(y,f*s);arrays[i,2,:steps]=y
        row['arms'].append({'name':'analytic_reference','offset':corrected_offset,'eligible':row['arms'][1]['eligible'],'fitted_frequency':freq,'relative_frequency_error':None if freq is None else abs(freq-f*s)/(f*s),'fit_mse':resid})
        records.append(row)
        if (i+1)%48==0:print('Recorded',i+1,'/',len(inputs),flush=True)
    primary=[r for r in records if r['mode']=='short' and r['target']<15-1e-10]
    diffs=[r['arms'][1]['relative_frequency_error']-r['arms'][0]['relative_frequency_error'] for r in primary]
    summary={'cases':len(records),'primary_cases':len(primary),'primary_mean_relative_error':{a:float(np.mean([r['arms'][j]['relative_frequency_error'] for r in primary])) for j,a in enumerate(['released','endpoint_corrected','analytic_reference'])},'corrected_minus_released':{'wins':sum(d< -1e-6 for d in diffs),'ties':sum(abs(d)<=1e-6 for d in diffs),'losses':sum(d>1e-6 for d in diffs)},'primary_threshold_pass':{a:sum(r['arms'][j]['relative_frequency_error']<=.001 for r in primary) for j,a in enumerate(['released','endpoint_corrected','analytic_reference'])},'eligible_cases':{a:sum(r['arms'][j]['eligible'] for r in records) for j,a in enumerate(['released','endpoint_corrected','analytic_reference'])},'versions':{'tensorflow':tf.__version__,'tfp':tfp.__version__,'numpy':np.__version__}}
    (ROOT/'results').mkdir(exist_ok=True)
    for name,obj in [('records',records),('summary',summary)]: (ROOT/f'results/{name}.json').write_text(json.dumps(obj,indent=2,allow_nan=False,default=lambda x:x.item() if isinstance(x,np.generic) else str(x))+'\n')
    np.save(ROOT/'results/outputs.npy',arrays)
    print((ROOT/'results/summary.json').read_text(),flush=True)
if __name__=='__main__':main()
