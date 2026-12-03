"""Sample paths over the exact rational public-state model; keyed exogenous streams."""
from fractions import Fraction as F
from collections import Counter
from functools import lru_cache
from math import isfinite
from hashlib import sha256
from .config import Config,integer
from .model import Market,A,entropy,marginal,logfrac
from .research_metrics import SCHEMA, Trajectory
from . import MODEL,VERSION
RNG='MM-V3-KEYED-SHA256-128-v1'

def draw(seed,stream,t=0):
    return int.from_bytes(sha256(f'{RNG}|{seed}|{stream}|{t}'.encode()).digest()[:16],'big')

def bern(seed,stream,t,p):return draw(seed,stream,t)*p.denominator < p.numerator*(1<<128)

def categorical(seed,stream,t,ps):
    u=draw(seed,stream,t);s=F(0)
    for j,p in enumerate(ps):
        s+=p
        if u*s.denominator < s.numerator*(1<<128):return j
    raise ArithmeticError('Categorical distribution invalid')

def truth(m,seed):
    c=m.c
    if not bern(seed,'event',0,c.event):return 0
    y=1 if bern(seed,'direction',0,c.high) else -1
    r=categorical(seed,'regime',0,c.regime);z=(y if bern(seed,'common',0,c.common_q) else -y) if c.rho else 0
    return m.states.index((100+20*y,r,z))

def private_type(m,x,seed,t):
    v,r,z=m.states[x];c=m.c
    if v==100 or not bern(seed,'arrival',t,c.mu):return 1 if bern(seed,'demand',t,F(1,2)) else 0
    q=categorical(seed,'quality',t,c.mix[r]);y=(v-100)//20
    s=z if c.rho and bern(seed,'source',t,c.rho) else y if bern(seed,'private',t,c.qs[q]) else -y
    return 2+2*q+(s==1)

def clean(x):
    if isinstance(x,F):return float(x)
    if isinstance(x,dict):return {k:clean(v) for k,v in x.items()}
    if isinstance(x,(list,tuple)):return [clean(y) for y in x]
    return x

def ratio(n,d):return n/d if d else None

def fraction_total(terms):
    # Pair similarly sized partial sums so long sessions stay exact without
    # adding each term to a denominator containing the entire preceding path.
    while len(terms)>1:
        pairs=[a+b for a,b in zip(terms[::2],terms[1::2])]
        if len(terms)%2:pairs.append(terms[-1])
        terms=pairs
    return terms[0] if terms else F(0)

@lru_cache(maxsize=12)
def get_market(c):return Market(c)

def session(c:Config,seed:int,trace=False,market=None,*,progress=None,research=None):
    integer(seed,0,2**64-1,'seed');m=market or get_market(c)
    if m.c!=c:raise ValueError('model config mismatch')
    x=truth(m,seed);v=m.v[x];w=m.prior;I=0;cash=F(0);cost=F(0);left=c.budget;hist=0;counts=Counter(interventions=0);sums=Counter();rows=[]
    exact_terms={key:[] for key in ('path_mse','expected_path_risk','price_mae','brier','spread')}
    cash_flows=[];payoffs=[]
    trajectory=Trajectory(c,v,m.mean(w),keep_episodes=trace) if (trace if research is None else research) else None
    random_tick=1+categorical(seed,'random_tick',0,(F(1,c.T),)*c.T) if c.policy.startswith('random_') and bern(seed,'random_activation',0,c.activation) else 0
    for t in range(1,c.T+1):
        before=w;chosen=m.choose(w,I,t,left,random_tick);z=None;news_cost=F(0)
        if chosen:
            z=1 if bern(seed,'sensor_'+chosen,t,m.sensor_likelihood(chosen,1)[x]) else -1
            w=next((p for zz,_,p in m.news(w,chosen) if zz==z),None)
            if w is None:raise ArithmeticError('Impossible sampled news')
            left-=1;cost+=c.cost;news_cost=c.cost;counts['interventions']+=1
        n=m.node(w,I);k=private_type(m,x,seed,t);a=n['a'][k];ev=n['ev'][k]
        if ev is None or m.k[x][k]==0:raise ArithmeticError('Sampled impossible type')
        post=n['post'][A.index(a)]
        if post is None:raise ArithmeticError('Impossible sampled action')
        price=n['ask'] if a==1 else n['bid'] if a==-1 else None
        d=I;gross=a*(v-price) if a else F(0)
        if a:
            payoffs.append(gross)
            if trace:cash+=a*price
            else:cash_flows.append(a*price)
            I-=a
        if c.cap is not None and abs(I)>c.cap:raise ArithmeticError('Inventory violation')
        informed=k>=2;wrong=a*(v-100)<0;trend=(hist>0)-(hist<0);herd=bool(informed and a and a==trend and m.initial[k]==-a);pool=n['pool'][k];hold_pool=n['hold'][k];open2=n['bid'] is not None and n['ask'] is not None
        counts.update({'trades':int(bool(a)),'informed':int(informed),'informed_trades':int(informed and bool(a)),'demand':int(not informed),'fulfilled':int(not informed and bool(a)),'unmet':int(not informed and not a),'open2':int(open2),'herd':int(herd),'pool':int(pool),'hold_pool':int(hold_pool),'wrong_herd':int(herd and wrong),'wrong_trade':int(wrong),'wrong_informed_trade':int(informed and wrong),'reversal':int(informed and a!=0 and a==-m.initial[k]),'against_signal':int(informed and a==-m.types[k][1]),'same_direction':int(a!=0 and a==trend)})
        it=m.info(w,d);pval=marginal(post,m.v);midpost=m.mean(post);err=(v-midpost)**2/400;loss=m.risk(post)
        brier=sum((p-int(v==vv))**2 for p,vv in zip(pval,(80,100,120)));logloss=-logfrac(pval[(v-80)//20]);kl=sum(float(p)*logfrac(p/q) for p,q in zip(post,w) if p)
        exact_terms['path_mse'].append(err)
        exact_terms['expected_path_risk'].append(loss)
        exact_terms['price_mae'].append(abs(v-midpost))
        exact_terms['brier'].append(brier)
        exact_terms['spread'].append(n['ask']-n['bid'] if open2 else 0)
        sums.update({'log_loss':logloss,'I_V_A':it['I_V_A'],'I_E_A':it['I_E_A'],'I_direction_weighted':it['I_direction_weighted'],'kl_action':kl,'entropy':entropy(pval),'inventory_util':F(abs(d),c.cap) if c.cap else 0})
        if informed:
            for key in ('private_value_info_loss','I_V_S_given_I_Q','I_V_A_given_I_Q','I_S_A_given_I_Q'):sums[key]+=it[key]
        if trajectory is not None:
            after_pool=any(n['pool'])
            before_pool=any(m.node(before,d)['pool']) if chosen else after_pool
            spread=n['ask']-n['bid'] if open2 else 0
            trajectory.observe(t,midpost,pval,before_pool,after_pool,pool,chosen,z,informed,
                               gross,spread,cost,I,counts,sums)
        if trace:
            # Liquidity preference uses a large noncash B only for desired direction; same sign anchor as contract.
            utils=[None if n['bid'] is None else n['bid']-ev+(c.benefit if k==0 else 0),F(0),None if n['ask'] is None else ev-n['ask']+(c.benefit if k==1 else 0)]
            if utils[A.index(a)]!=max(u for u in utils if u is not None):raise ArithmeticError('Best-response violation')
            rows.append(clean(dict(t=t,action=a,price=price,bid=n['bid'],ask=n['ask'],mid=n['mid'],post_mid=midpost,prior=marginal(before,m.v),pre=marginal(w,m.v),post=pval,prior_state=before,pre_state=w,post_state=post,inventory_before=d,inventory=I,type_index=k,type_label='I'+str(m.types[k][0]) if informed else 'L',signal=m.types[k][1] if informed else None,demand=m.types[k][1] if not informed else None,private_value=ev,utility=utils,initial_action=m.initial[k],strategy=n['a'],type_mass=n['m'],type_valuation=n['ev'],likelihood=n['likelihood'],action_prob=n['pa'],pool=pool,hold_pool=hold_pool,herd=herd,wrong_herd=herd and wrong,wrong_trade=wrong,intervention=chosen,sensor_result=z,cost=news_cost,budget_left=left,investor_pnl=gross,dealer_cash=cash,expected_risk=loss,realized_mse=err,brier=brier,entropy=entropy(pval),kl_action=kl,**it)))
            if trajectory is not None:
                rows[-1].update(pool_potential_before=before_pool,pool_potential_after=after_pool)
        w=post;hist+=a
        if progress is not None:progress(t)
    sums.update({key:fraction_total(terms) for key,terms in exact_terms.items()})
    pnl=fraction_total(payoffs)
    if not trace:cash=fraction_total(cash_flows)
    dealer=cash+I*v
    if pnl+dealer!=0:raise ArithmeticError('Ledger not conserved')
    T=c.T;surplus=c.benefit*counts['fulfilled']-cost
    summary={'T':T,'seed':seed,'truth':v,'event':v!=100,**counts,'trade_rate':ratio(counts['trades'],T),'liquidity_fulfillment':ratio(counts['fulfilled'],counts['demand']),'capacity_rate':ratio(counts['open2'],T),'pool_given_informed':ratio(counts['pool'],counts['informed']),'hold_pool_given_informed':ratio(counts['hold_pool'],counts['informed']),'herd_rate':ratio(counts['herd'],T),'herd_given_informed':ratio(counts['herd'],counts['informed']),'wrong_herd_rate':ratio(counts['wrong_herd'],T),'wrong_trade_rate':ratio(counts['wrong_trade'],T),'wrong_herd_given_informed':ratio(counts['wrong_herd'],counts['informed']),'wrong_trade_given_trade':ratio(counts['wrong_trade'],counts['trades']),'wrong_informed_given_trade':ratio(counts['wrong_informed_trade'],counts['informed_trades']),'two_sided_spread':ratio(sums['spread'],counts['open2']),'spread_sum':sums['spread'],'inventory_util':ratio(sums['inventory_util'],T) if c.cap else None,'cost':cost,'surplus':surplus,'surplus_per_turn':surplus/T,'score':c.lam*sums['path_mse']+c.benefit*counts['unmet']+cost,'dealer_gross':dealer,'dealer_net':dealer,'investor_pnl':pnl,'terminal_mse':(v-m.mean(w))**2/400,'terminal_risk':m.risk(w),'terminal_mid':m.mean(w),'terminal_brier':brier,'final_inventory':I,'execution_rate':1. if counts['trades'] else None,'rejected_orders':0}
    for key in ('path_mse','expected_path_risk','price_mae','brier','log_loss','I_V_A','I_E_A','I_direction_weighted','kl_action','entropy'):summary[key]=sums[key]/T
    for key in ('private_value_info_loss','I_V_S_given_I_Q','I_V_A_given_I_Q','I_S_A_given_I_Q'):
        summary[key]=ratio(sums[key],counts['informed']);summary[key+'_sum']=sums[key]
    if trajectory is not None:summary.update(trajectory.result())
    return clean({'summary':summary,'trace':rows,'config':c.data(),'config_id':c.id(),'model':MODEL,'version':VERSION,'schema':SCHEMA,'rng':RNG,'states':m.states,'types':m.types})
