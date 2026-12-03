"""Bounded exact tree expectation for the FINAL model.
Fraction probabilities and payoffs, floating-point logs only. Separate from sampled engine.
"""
from collections import Counter
from fractions import Fraction as F
from dataclasses import replace
from .config import Config
from .model import Market,A
from .engine import clean,ratio

def exact(c:Config):
    if c.T>8 or c.budget>1:raise ValueError('Exact enumeration supports T<=8 and at most one sensor purchase')
    m=Market(c);d=Counter();bits=Counter();mass=F(0);nodes=0
    def visit(w,I,h,left,t,weight,schedule):
        nonlocal nodes,mass
        if t>c.T:
            mass+=weight;d['terminal_mse']+=weight*m.risk(w);return
        nodes+=1
        if nodes>60000:raise ValueError('Exact tree exceeds 60,000 node limit')
        kind=m.choose(w,I,t,left,schedule)
        if kind:
            d['cost']+=weight*c.cost;d['interventions']+=weight
            for _,p,z in m.news(w,kind):trade(z,I,h,left-1,t,weight*p,schedule)
        else:trade(w,I,h,left,t,weight,schedule)
    def trade(w,I,h,left,t,weight,schedule):
        n=m.node(w,I);it=m.info(w,I);informed=sum(n['m'][2:]);open2=n['ask'] is not None and n['bid'] is not None;trend=(h>0)-(h<0)
        d['informed']+=weight*informed;d['demand']+=weight*sum(n['m'][:2]);d['fulfilled']+=weight*sum(n['m'][j] for j in (0,1) if n['a'][j]);d['trades']+=weight*(n['pa'][0]+n['pa'][2]);d['open2']+=weight*open2
        d['spread_sum']+=weight*(n['ask']-n['bid']) if open2 else 0
        d['pool']+=weight*sum(mass for mass,b in zip(n['m'],n['pool']) if b);d['hold_pool']+=weight*sum(mass for mass,b in zip(n['m'],n['hold']) if b)
        herd=[j>=2 and a!=0 and a==trend and m.initial[j]==-a for j,a in enumerate(n['a'])];d['herd']+=weight*sum(p for p,h0 in zip(n['m'],herd) if h0)
        for p,row,v in zip(w,m.k,m.v):
            for j,(k,a) in enumerate(zip(row,n['a'])):
                if a*(v-100)<0:
                    d['wrong_trade']+=weight*p*k
                    if herd[j]:d['wrong_herd']+=weight*p*k
        for key in ('I_V_A','I_E_A','I_direction_weighted'):bits[key]+=float(weight)*it[key]
        if informed:bits['private_value_info_loss_sum']+=float(weight*informed)*it['private_value_info_loss']
        d['path_mse']+=weight*sum(p*m.risk(z) for p,z in zip(n['pa'],n['post']) if p)
        for a,p,z in zip(A,n['pa'],n['post']):
            if p:visit(z,I-a,h+a,left,t+1,weight*p,schedule)
    if c.policy.startswith('random_') and c.budget:
        if c.activation<1:visit(m.prior,0,0,c.budget,1,1-c.activation,0)
        if c.activation:
            for tick in range(1,c.T+1):visit(m.prior,0,0,c.budget,1,c.activation/c.T,tick)
    else:visit(m.prior,0,0,c.budget,1,F(1),0)
    if mass!=1:raise ArithmeticError('Tree probability not conserved')
    T=c.T;return clean({'method':'exact finite public history tree (not Monte Carlo)','nodes':nodes,'config':c.data(),'config_id':c.id(),'metrics':{'trade_rate':d['trades']/T,'liquidity_fulfillment':ratio(d['fulfilled'],d['demand']),'capacity_rate':d['open2']/T,'pool_given_informed':ratio(d['pool'],d['informed']),'hold_pool_given_informed':ratio(d['hold_pool'],d['informed']),'herd_rate':d['herd']/T,'wrong_herd_rate':d['wrong_herd']/T,'wrong_trade_rate':d['wrong_trade']/T,'path_mse':d['path_mse']/T,'terminal_mse':d['terminal_mse'],'two_sided_spread':ratio(d['spread_sum'],d['open2']),'cost':d['cost'],'interventions':d['interventions'],'surplus_per_turn':(c.benefit*d['fulfilled']-d['cost'])/T,'score':c.lam*d['path_mse']+c.benefit*(d['demand']-d['fulfilled'])+d['cost'],'dealer_expected_gross':0,'I_V_A':bits['I_V_A']/T,'I_E_A':bits['I_E_A']/T,'I_direction_weighted':bits['I_direction_weighted']/T,'private_value_info_loss':ratio(bits['private_value_info_loss_sum'],float(d['informed']))}})
if __name__=='__main__':
    import argparse,json
    from pathlib import Path
    p=argparse.ArgumentParser();p.add_argument('config');p.add_argument('--out');a=p.parse_args();r=exact(Config.parse(json.loads(Path(a.config).read_text(encoding='utf8'))));s=json.dumps(r,ensure_ascii=False,indent=2,allow_nan=False)
    if a.out:Path(a.out).write_text(s,encoding='utf8')
    else:print(s)
