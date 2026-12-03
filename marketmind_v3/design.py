"""Locked train-validation-holdout protocol; CLI and study bundle.
Finite candidate grid, pooled-ratio contrasts, common seeds, conservative bounds.
"""
import argparse,json,hashlib,time,statistics as st
from pathlib import Path
from .experiment import plan,create,run,report,export,read_rows,paired,GUARDS,dump,Config
from .config import code_hash

def execute(req,folder,name):
    path=folder/(name+'.sqlite');p=plan(req)
    if path.exists():raise ValueError(f'Output exists: {path}')
    create(path,p);run(path);r=export(path,folder/(name+'.zip'));print(name,p['sessions'],r['analysis']['winner'],flush=True);return r,path

def select_fixed(r):
    rs=[x for x in r['analysis']['ranking'] if x['policy'].startswith('fixed_') and x['mean_pool_delta'] is not None]
    return min(rs,key=lambda x:(not x['feasible'],x['mean_pool_delta'],x['worst_mse_delta'],x['worst_cost_per_turn'],x['policy']))['policy'] if rs else None

def validate_protocol(d):
    needed={'base','train_environments','validation_environments','holdout_environments','policies','seed','train_seeds','validation_seeds','holdout_seeds','workers'}
    if not needed<=set(d):raise ValueError('Missing protocol fields '+str(needed-set(d)))
    for key in ['train_environments','validation_environments','holdout_environments']:
        if not isinstance(d[key],list) or not d[key]:raise ValueError(key)
    # Disjoint environment definitions after canonicalization, not merely label.
    sets=[]
    for key in ['train_environments','validation_environments','holdout_environments']:
        p=plan(dict(base=d['base'],environments=d[key],policies=['none'],seeds=1))
        sets.append({x['config_id'] for x in p['combos']})
    if any(a&b for i,a in enumerate(sets) for b in sets[i+1:]):raise ValueError('Environment overlap across phases')
    names=[p if isinstance(p,str) else p['name'] for p in d['policies']]
    if len(names)!=len(set(names)):raise ValueError('duplicate policy names')
    return d

def comparator_report(path,selected,fixed,matched=None,alpha_family=.05):
    p,rows=read_rows(path);groups={}
    for r in rows:groups.setdefault((r['environment'],r['policy']),[]).append(r)
    for v in groups.values():v.sort(key=lambda r:r['seed'])
    ens=sorted({r['environment'] for r in rows});cs=[];comparators=list(dict.fromkeys(k for k in ['none',fixed,matched] if k and k!=selected));alpha=alpha_family/max(1,len(ens)*len(comparators)*7)
    if not selected:return {'status':'no_candidate','comparisons':[],'alpha':alpha}
    for comp in comparators:
        for en in ens:
            b=groups[en,comp];a=groups[en,selected];c=Config.parse(next(x['config'] for x in p['combos'] if x['environment']==en and x['policy']==selected));widths={k:8 if k=='path_mse' else 2*(float(c.benefit)+c.budget*float(c.cost)/c.T) if k=='surplus_per_turn' else 2 for k in GUARDS}
            # Comparator fixed has same budget ceiling by protocol; use largest budget in bound.
            cb=Config.parse(next(x['config'] for x in p['combos'] if x['environment']==en and x['policy']==comp));widths['surplus_per_turn']=2*(float(c.benefit)+max(cb.budget,c.budget)*float(c.cost)/c.T)
            ms={k:paired(b,a,k,alpha,widths.get(k)) for k in [*GUARDS,'pool_given_informed']}
            guards=[]
            for k,(direction,margin) in p['guards'].items():
                m=ms[k];bound=m['upper'] if direction=='max' else -m['lower'] if m['lower'] is not None else None;d=m['delta'];d=d if direction=='max' else -d if d is not None else None
                guards.append(dict(metric=k,margin=margin,delta_deterioration=d,upper_deterioration=bound,passed=bound is not None and bound<=margin))
            cs.append(dict(environment=en,comparator=comp,metrics=ms,guards=guards,eligible=c.event*c.mu>0))
    results=[]
    for comp in comparators:
        cr=[x for x in cs if x['comparator']==comp];eligible=[r['metrics']['pool_given_informed'] for r in cr if r['eligible']];mean=st.fmean(x['delta'] for x in eligible) if eligible and all(x['delta'] is not None for x in eligible) else None;up=st.fmean(x['upper'] for x in eligible) if eligible and all(x['upper'] is not None for x in eligible) else None
        results.append(dict(comparator=comp,mean_pool_delta=mean,upper_mean_pool_delta=up,pass_superiority=up is not None and up<0,pass_guards=all(g['passed'] for r in cr for g in r['guards'])))
    status='confirmed' if results and all(r['pass_superiority'] and r['pass_guards'] for r in results) else 'inconclusive' if any(r['upper_mean_pool_delta'] is None for r in results) else 'not_confirmed'
    return dict(status=status,selected=selected,fixed=fixed,alpha=alpha,comparisons=cs,tests=results,method='Bonferroni one-sided Hoeffding; pooled paired ratio bounds; equal weights on eligible environments')

def study(d,folder):
    validate_protocol(d);folder.mkdir(parents=True,exist_ok=True);(folder/'protocol.json').write_text(json.dumps(d,indent=2,ensure_ascii=False),encoding='utf-8')
    seed=d['seed'];base=d['base'];ps=d['policies'];common=dict(base=base,workers=d['workers'],guards=d.get('guards',{}));tn=d['train_seeds'];vn=d['validation_seeds'];hn=d['holdout_seeds']
    tr,tp=execute(dict(**common,environments=d['train_environments'],policies=ps,seed=seed,seeds=tn,phase='train'),folder,'train')
    # Training-only expected activation match across equally weighted environments, then frozen.
    adaptive_candidates=[r for r in tr['analysis']['ranking'] if r['policy'] in ('pool_event','pool_voi','adaptive','pool_adaptive_voi') and r['feasible'] and r['mean_pool_delta'] is not None and r['mean_pool_delta']<0]
    adaptive_name=adaptive_candidates[0]['policy'] if adaptive_candidates else None
    poolrows=[r for r in tr['analysis']['summaries'] if r['policy']==adaptive_name]
    act=round(st.fmean(x['counts']['interventions']/x['n'] for x in poolrows),8) if poolrows else 0
    act=min(1,act);random={'name':'random_event_matched','config':{'policy':'random_event','activation':act}}
    fixed=select_fixed(tr);cand=tr['analysis']['winner'];candidate=None if cand=='none' else cand
    def find(name):return next(p for p in ps if (p if isinstance(p,str) else p['name'])==name)
    chosen=['none']+[find(k) for k in dict.fromkeys([candidate,fixed,adaptive_name]) if k and k!='none']+[random]
    va,vp=execute(dict(**common,environments=d['validation_environments'],policies=chosen,seed=seed+tn,seeds=vn,phase='validation'),folder,'validation')
    # Predeclared: retain training candidate; validation descriptive only, not used to tune it.
    lock={'model_hash':code_hash(),'protocol_sha256':hashlib.sha256((folder/'protocol.json').read_bytes()).hexdigest(),'candidate':candidate,'fixed':fixed,'adaptive_candidate':adaptive_name,'matched_activation':act,'policies':chosen,'holdout_environments':d['holdout_environments'],'seed':seed+tn+vn,'seeds':hn,'guards':tr['manifest']['guards'],'rule':'training-only overall and adaptive selection; validation descriptive; fresh holdout fixed before execution; alpha split .025/.025 between two families','created':time.time()}
    (folder/'LOCK.json').write_text(json.dumps(lock,indent=2,ensure_ascii=False),encoding='utf-8')
    ho,hp=execute(dict(**common,environments=d['holdout_environments'],policies=chosen,seed=seed+tn+vn,seeds=hn,phase='holdout'),folder,'holdout')
    conf=comparator_report(hp,candidate,fixed,alpha_family=.025) if candidate else {'status':'no_candidate','selected':None,'fixed':fixed}
    adapt=comparator_report(hp,adaptive_name,fixed,'random_event_matched',alpha_family=.025) if adaptive_name else {'status':'no_candidate','selected':None,'fixed':fixed}
    summary={'lock':lock,'confirmation':conf,'adaptive_confirmation':adapt,'total_sessions':sum(r['manifest']['sessions'] for r in [tr,va,ho]),'total_turns':sum(r['manifest']['turns'] for r in [tr,va,ho]),'training_ranking':tr['analysis']['ranking'],'validation_summaries':va['analysis']['summaries'],'holdout_summaries':ho['analysis']['summaries'],'note':'Matched random event activation calibrated on training for the adaptive candidate (exact match in expectation only for that calibration, may differ outside). If adaptive candidate is VOI selecting multiple sensor kinds, random event is a timing comparator, not type-matched. Not a real-market validation.'}
    (folder/'study.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False,allow_nan=False),encoding='utf-8');return summary

def main():
    ap=argparse.ArgumentParser();ap.add_argument('request');ap.add_argument('--out',required=True);ap.add_argument('--study',action='store_true');a=ap.parse_args();d=json.loads(Path(a.request).read_text(encoding='utf8'));folder=Path(a.out)
    if a.study:study(d,folder)
    else:folder.mkdir(parents=True,exist_ok=True);execute(d,folder,'batch')
if __name__=='__main__':main()
