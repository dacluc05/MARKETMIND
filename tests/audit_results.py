"""Independent check of exported MC data; replays sample of exact original config/seed."""
import csv,json,hashlib,io,zipfile,random,statistics,sys
from pathlib import Path
from collections import defaultdict
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from marketmind_v3.engine import session
from marketmind_v3.config import Config,code_hash
ROOT=Path(__file__).resolve().parent.parent

def main():
 folder=ROOT/'results'/'representative';lock=json.loads((folder/'LOCK.json').read_text());assert lock['protocol_sha256']==hashlib.sha256((folder/'protocol.json').read_bytes()).hexdigest();seeds=[];envsets=[];total=0;replayed=0;fields=0;ratios=0;rng=random.Random(20261201)
 print('Archived Engine:',lock['model_hash'],'Replay Engine:',code_hash())
 for phase in ('train','validation','holdout'):
  with zipfile.ZipFile(folder/(phase+'.zip')) as z:
   assert z.testzip() is None;r=json.loads(z.read('report.json'));p=r['manifest'];assert p['code_hash']==lock['model_hash'];rows=list(csv.DictReader(io.StringIO(z.read('rows.csv').decode())));assert len(rows)==p['sessions'];total+=len(rows);keys={(v['environment'],v['policy'],v['seed']) for v in rows};assert len(keys)==len(rows);seeds.append({int(v['seed']) for v in rows});envsets.append({(v['environment'],v['config_id']) for v in rows if v['policy']=='none'});assert len(seeds[-1])==p['seeds'];groups=defaultdict(list)
   for v in rows:groups[v['environment'],v['policy']].append(v)
   for g in r['analysis']['summaries']:
    rs=groups[g['environment'],g['policy']];assert g['n']==len(rs)
    for k,num,den in [('pool_given_informed','pool','informed'),('liquidity_fulfillment','fulfilled','demand'),('wrong_trade_given_trade','wrong_trade','trades'),('wrong_herd_rate','wrong_herd','T')]:
     d=sum(float(v[den]) for v in rs);a=sum(float(v[num]) for v in rs)/d if d else None;b=g['metrics'][k];assert a==b or (a is not None and b is not None and abs(a-b)<1e-12),(phase,k,a,b);ratios+=1
   combos={(x['environment'],x['policy']):x for x in p['combos']}
   for v in rng.sample(rows,60):
    c=Config.parse(combos[v['environment'],v['policy']]['config']);a=session(c,int(v['seed']))['summary'];assert c.id()==v['config_id'];replayed+=1
    for k,actual in a.items():
     saved=v[k];assert (saved=='' if actual is None else saved==str(actual) if isinstance(actual,bool) else abs(float(saved)-float(actual))<=1e-12*max(1,abs(float(actual)))),(phase,k,saved,actual);fields+=1
  print(phase,len(rows),'unique rows, 60 replays')
 for i,a in enumerate(seeds):
  for b in seeds[i+1:]:assert not a&b
 for i,a in enumerate(envsets):
  for b in envsets[i+1:]:assert not {x[1] for x in a}&{x[1] for x in b}
 print('PASS',total,'unique rows;',replayed,'replayed;',fields,'summary fields;',ratios,'independent pooled/mean ratio checks; disjoint seeds and environments; archive manifests match the archived engine hash.')
if __name__=='__main__':main()
