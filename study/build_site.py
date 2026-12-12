from pathlib import Path
import json,hashlib
import numpy as np
R=Path(__file__).resolve().parents[1];out=R/'website';out.mkdir(exist_ok=True)
records=json.loads((R/'results/records.json').read_text());raw=np.load(R/'results/outputs.npy');parts=[];offset=0
for i,r in enumerate(records):
 r['wave_offset']=offset
 for j in range(3):
  b=raw[i,j,:r['steps']].astype('<f8').tobytes();parts.append(b);offset+=len(b)
data={'records':records,'summary':json.loads((R/'results/summary.json').read_text()),'source_revision':'1f55d006596596adff2aa116cbd94351ee30741c','fps':30,'arms':['released','endpoint_corrected','analytic_reference']}
b=(json.dumps(data,separators=(',',':'))+'\n').encode();waves=b''.join(parts);(out/'data.json').write_bytes(b);(out/'waves.bin').write_bytes(waves)
(out/'data-pin.json').write_text(json.dumps({'data_sha256':hashlib.sha256(b).hexdigest(),'waves_sha256':hashlib.sha256(waves).hexdigest()})+'\n');(out/'SOURCE_LICENSE.txt').write_bytes((R/'LICENSE').read_bytes());print(len(records),'records;',len(waves),'wave bytes')
