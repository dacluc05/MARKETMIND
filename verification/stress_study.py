"""Additional exact scenarios, exploratory; no hidden seed/parameter fitting."""
from reference import *
from exact_study import evaluate,write
from dataclasses import replace

configs={'event_rare':replace(Config(),event=F(1,20),mu=F(3,5),qs=(F(7,10),)), 'event_common':replace(Config(),event=F(3,5),mu=F(3,5),qs=(F(7,10),)), 'weak_info':replace(Config(),event=F(1,5),mu=F(3,5),qs=(F(51,100),)), 'strong_info':replace(Config(),event=F(1,5),mu=F(3,5),qs=(F(9,10),)), 'full_common':replace(Config(),event=F(1,5),mu=F(3,5),rho=F(1),common_q=F(7,10)), 'inventory_1':replace(Config(),event=F(1,5),mu=F(3,5),qs=(F(7,10),),cap=1)}
if __name__=='__main__':
    rows=[]
    for name,c in configs.items():
        m=Model(c)
        for p,t,k in [('none',1,'sign'),('pool_event',1,'event'),('fixed',5,'event')]:
            r=evaluate(m,8,p,t,kind=k);rows.append(dict(environment=name,config=str(c),policy=p,**r));print(name,p,r['pool_given_informed'],r['wrong_herd_rate'],r['score'],r['liquidity_fulfillment'],r['cost'])
        Model.node.cache_clear()
    write('stress.csv',rows)
