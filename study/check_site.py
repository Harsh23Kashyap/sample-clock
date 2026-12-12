from pathlib import Path
import hashlib,json
import numpy as np
r=Path(__file__).resolve().parents[1]
for p,h in json.loads((r/'EVIDENCE_SEAL.json').read_text()).items():assert hashlib.sha256((r/p).read_bytes()).hexdigest()==h,p
source=json.loads((r/'results/records.json').read_text());data=json.loads((r/'website/data.json').read_text());raw=np.load(r/'results/outputs.npy');body=(r/'website/waves.bin').read_bytes();pin=json.loads((r/'website/data-pin.json').read_text())
assert hashlib.sha256(body).hexdigest()==pin['waves_sha256'];assert hashlib.sha256((r/'website/data.json').read_bytes()).hexdigest()==pin['data_sha256'];assert data['summary']==json.loads((r/'results/summary.json').read_text());assert len(source)==len(data['records'])==576
for i,(a,b) in enumerate(zip(source,data['records'])):
 assert a=={k:v for k,v in b.items() if k!='wave_offset'}
 for j in range(3):
  start=b['wave_offset']+j*b['steps']*8;actual=np.frombuffer(body[start:start+b['steps']*8],dtype='<f8');assert np.array_equal(actual,raw[i,j,:b['steps']])
assert (r/'website/SOURCE_LICENSE.txt').read_bytes()==(r/'LICENSE').read_bytes()
print('All576records/1728waveforms match sealed source;19seals unchanged')
