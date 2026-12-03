"""Small-horizon exact public history integration, NOT a production ABM.
No samples or seeds: branches weighted by exact model probabilities.
Information metrics use float logs. Run python exact_study.py.
"""
from reference import *
from dataclasses import replace
from pathlib import Path
import csv,json,hashlib,time

OUT=Path(__file__).parent/'results'
OUT.mkdir(exist_ok=True)

def fmt(x):return None if x is None else float(x)

def evaluate(model,T,policy='none',tick=1,q=F(4,5),cost=F(1,100),lam=F(10),budget=1,kind='sign'):
    """Policy selected only using public info. Fixed or random (independent uniform tick).
    In adaptive, choose sign/event signal with largest next-step net monetary score gain.
    Intervention is public before quotes. If no positive net gain, skip.
    All stats are unconditional expectations; conditional denominators aggregated as ratios.
    """
    if type(T) is not int or not 1<=T<=12 or policy not in ('none','fixed','adaptive','pool_event') or type(budget) is not int or not 0<=budget<=T or not 1<=tick<=T or not F(1,2)<=q<=1 or cost<0 or lam<0 or kind not in ('sign','event'):raise ValueError('invalid exact study config')
    c=model.c;acc=defaultdict(F);info=defaultdict(float);total=F(0);nodes=0
    def rec(w,inv,h,left,prob,spent,t):
        nonlocal total,nodes
        if t>T:
            total+=prob;acc['terminal_mse']+=prob*model.variance(w)/400
            acc['cost']+=prob*spent
            return
        nodes+=1
        if left and policy=='adaptive':
            candidates=[(model.gain(w,inv,k,q,lam),k) for k in ('event','sign')]
            gain,k=max(candidates,key=lambda v:(v[0],v[1]))
            chosen=k if gain>cost else None
        elif left and policy=='pool_event':
            chosen='event' if any(model.pooling(model.node(w,inv))) else None
        else:chosen=kind if left and policy=='fixed' and tick==t else None
        if chosen:
            acc['interventions']+=prob
            for z,p,wz in model.news(w,chosen,q):trade(wz,inv,h,left-1,prob*p,spent+cost,t)
        else:trade(w,inv,h,left,prob,spent,t)
    def trade(w,inv,h,left,prob,spent,t):
        n=model.node(w,inv);labels=model.labels(n,h);pool=model.pooling(n)
        acc['trade']+=prob*(n['pa'][0]+n['pa'][2]);acc['demand']+=prob*sum(n['m'][:2]);acc['fulfilled']+=prob*sum(n['m'][j] for j in (0,1) if n['a'][j])
        acc['informed']+=prob*sum(n['m'][2:]);acc['informed_trade']+=prob*sum(n['m'][j] for j in range(2,len(n['a'])) if n['a'][j])
        acc['herd']+=prob*sum(m for m,a in zip(n['m'],labels) if a);acc['pool']+=prob*sum(m for m,a in zip(n['m'],pool) if a)
        acc['capacity']+=prob*(n['bid'] is not None and n['ask'] is not None)
        if n['bid'] is not None and n['ask'] is not None:acc['spread_sum']+=prob*(n['ask']-n['bid'])
        acc['path_mse']+=prob*sum(p*model.variance(w2) for p,w2 in zip(n['pa'],n['post']) if p)/400
        for wj,k,v in zip(w,model.k,model.v):
            if v==100:continue
            for j,(mass,a,herd) in enumerate(zip(k,n['a'],labels)):
                if a*(v-100)<0:
                    acc['wrong_trade']+=prob*wj*mass
                    if j>=2:acc['wrong_informed_trade']+=prob*wj*mass
                    if herd:acc['wrong_herd']+=prob*wj*mass
        it=model.info(w,n)
        for key in ('I_V_A','I_E_A'):info[key]+=float(prob)*it[key]
        if it['private_value_info_loss'] is not None:
            info['private_loss_weighted']+=float(prob*sum(n['m'][2:]))*it['private_value_info_loss']
        for a,p,w2 in zip(A,n['pa'],n['post']):
            if p:rec(w2,inv-a,h+(a,),left,prob*p,spent,t+1)
    rec(model.prior,0,(),budget,F(1),F(0),1)
    assert total==1
    d=acc
    # Brier analog normalized squared price error (not binary Brier); path ex-ante expected posterior variance.
    res={'T':T,'nodes':nodes,'trade_rate':d['trade']/T,'liquidity_fulfillment':d['fulfilled']/d['demand'] if d['demand'] else None,'capacity_rate':d['capacity']/T,'two_sided_spread':d['spread_sum']/d['capacity'] if d['capacity'] else None,'herd_rate':d['herd']/T,'herd_given_informed':d['herd']/d['informed'] if d['informed'] else None,'pool_given_informed':d['pool']/d['informed'] if d['informed'] else None,'wrong_herd_rate':d['wrong_herd']/T,'wrong_trade_rate':d['wrong_trade']/T,'wrong_trade_given_trade':d['wrong_trade']/d['trade'] if d['trade'] else None,'wrong_informed_given_trade':d['wrong_informed_trade']/d['informed_trade'] if d['informed_trade'] else None,'wrong_herd_given_informed':d['wrong_herd']/d['informed'] if d['informed'] else None,'path_mse':d['path_mse']/T,'terminal_mse':d['terminal_mse'],'interventions':d['interventions'],'cost':d['cost'],'surplus':c.benefit*d['fulfilled']-d['cost'],'score':lam*d['path_mse']+c.benefit*(d['demand']-d['fulfilled'])+d['cost'],'dealer_expected_gross':F(0)}
    return {**{k:fmt(v) for k,v in res.items()},'I_V_A_mean':info['I_V_A']/T,'I_E_A_mean':info['I_E_A']/T,'private_info_loss_given_informed':info['private_loss_weighted']/float(d['informed']) if d['informed'] else None}

def witness():
    m=Model();w=m.prior;inv=0;p=F(1);rows=[]
    for t in range(1,10):
        n=m.node(w,inv);inf=m.info(w,n)
        rows.append({'turn':t,'history':'B'*(t-1),'history_prob':float(p),'p_event':float(sum(wj for wj,v in zip(w,m.v) if v!=100)),'p_high_given_event':float(w[-1]/(w[1]+w[-1])),'mid':float(n['mid']),'bid':float(n['bid']),'ask':float(n['ask']),'ev_negative':float(n['ev'][2]),'ev_positive':float(n['ev'][3]),'negative_action':n['a'][2],'positive_action':n['a'][3],'negative_buy_utility':float(n['ev'][2]-n['ask']),'I_value_action':inf['I_V_A'],'I_event_action':inf['I_E_A'],'I_direction_action_given_event':inf['I_V_A_given_E1'],'I_signal_action_given_informed':inf['I_S_A_given_I_Q'],'private_value_info_loss':inf['private_value_info_loss'],'wrong_herd_neg_joint_probability':float(p*w[1]*m.k[1][2]) if n['a'][2]==1 else 0,'event_gain_points':float(m.gain(w,inv,'event',F(4,5))),'sign_gain_points':float(m.gain(w,inv,'sign',F(4,5)))})
        p*=n['pa'][2];w,inv=m.observe(w,inv,1)
    return rows

def write(name,rows):
    with (OUT/name).open('w',encoding='utf-8',newline='') as f:
        wr=csv.DictWriter(f,fieldnames=list(rows[0]));wr.writeheader();wr.writerows(rows)

if __name__=='__main__':
    t=time.monotonic();write('witness.csv',witness())
    # fixed configurations declared before evaluation; not a confirmatory holdout.
    environments={'event_known':replace(Config(),event=F(1)),'event_uncertain':Config(),'correlated':replace(Config(),rho=F(3,4)),'composition':replace(Config(),qs=(F(3,5),F(9,10)),regime=(F(1,2),F(1,2)),mix=((F(9,10),F(1,10)),(F(1,10),F(9,10)))),'capacity':replace(Config(),cap=3)}
    rows=[]
    for en,c in environments.items():
        model=Model(c);horizon=8
        for label,mode,tick,kind in [('baseline','none',1,'sign'),('fixed_sign_1','fixed',1,'sign'),('fixed_sign_5','fixed',5,'sign'),('fixed_event_5','fixed',5,'event'),('adaptive','adaptive',1,'sign'),('pool_event','pool_event',1,'event')]:
            r=evaluate(model,horizon,mode,tick,kind=kind);rows.append({'environment':en,'policy':label,**r});print(en,label,'herd',r['herd_rate'],'mse',r['path_mse'],'score',r['score'],'cost',r['cost'],flush=True)
        Model.node.cache_clear()
    write('exact_study.csv',rows)
    # optimize only over declared finite fixed schedule on one environment; exploratory comparator.
    m=Model(Config());grid=[]
    for tick in range(1,9):
        for kind in ('sign','event'):
            r=evaluate(m,8,'fixed',tick,kind=kind);grid.append({'tick':tick,'kind':kind,**r})
    write('fixed_grid.csv',grid)
    # Matched expected expenditure for pool-trigger policy vs ex-ante random purchase.
    # One budget unit; signal quality/type and real cost identical. The mixture is
    # evaluated under this same prior (exploratory), not claimed as held-out evidence.
    pool=next(r for r in rows if r['environment']=='event_uncertain' and r['policy']=='pool_event')
    base=next(r for r in rows if r['environment']=='event_uncertain' and r['policy']=='baseline')
    spend=pool['interventions'];er=[r for r in grid if r['kind']=='event']
    metrics=['herd_rate','wrong_herd_rate','pool_given_informed','path_mse','terminal_mse','liquidity_fulfillment','trade_rate','cost','surplus','score','private_info_loss_given_informed']
    matched={k:(1-spend)*base[k]+spend*sum(r[k] for r in er)/len(er) for k in metrics}
    # In this environment, the metrics selected above have constant denominators
    # across policies (all turns, expected informed count or expected L count).
    write('matched_budget.csv',[{'policy':'pool_event',**{k:pool[k] for k in metrics}},{'policy':'random_event_matched',**matched},{'policy':'baseline',**{k:base[k] for k in metrics}}])
    # Conditional at witness: verify event with imperfect/perfect sensor vs no news.
    w=m.prior;inv=0
    for _ in range(6):w,inv=m.observe(w,inv,1)
    checks=[]
    for kind in ('event','sign'):
        for q in (F(1,2),F(4,5),F(1)):
            for z,p,wz in m.news(w,kind,q):
                n=m.node(wz,inv)
                checks.append({'kind':kind,'q':float(q),'signal':z,'prob':float(p),'bid':fmt(n['bid']),'ask':fmt(n['ask']),'negative_action':n['a'][2],'positive_action':n['a'][3],'pooling':any(m.pooling(n)),'I_V_A_given_E1':m.info(wz,n)['I_V_A_given_E1']})
    write('witness_news.csv',checks)
    # Random timing with exactly one signal: uniform over ticks, mixture of exact expectations.
    # Only aggregate metrics with common denominators across schedules.
    # Conditional wrong-trade ratios have variable executed-trade denominators;
    # averaging ratios would not be the pooled ratio, so omit those here.
    rand_keys=metrics+['herd_given_informed','wrong_herd_given_informed','capacity_rate','two_sided_spread','interventions','I_V_A_mean','I_E_A_mean','dealer_expected_gross']
    rand={k:sum(r[k] for r in grid if r['kind']=='sign')/8 for k in rand_keys if all(r[k] is not None for r in grid if r['kind']=='sign')}
    summary={'status':'exploratory_exact_not_empirical','method':'finite tree all positive probability histories; exact Fraction except information logarithms and serialization','T':8,'config':{'event':'1/10','mu':'1/5','q':'3/5','verification_q':'4/5','cost':'1/100','lambda':'10','benefit':'41','budget':1},'environments':{k:str(v) for k,v in environments.items()},'fixed_grid_best':min(grid,key=lambda r:r['score']),'random_sign_timing':rand,'elapsed_seconds':time.monotonic()-t,'reference_sha256':hashlib.sha256((Path(__file__).parent/'reference.py').read_bytes()).hexdigest()}
    (OUT/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf8')
