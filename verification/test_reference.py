import unittest
from itertools import product
from dataclasses import replace
from reference import *
from exact_study import evaluate,witness

class TestReference(unittest.TestCase):
    def setUp(self):self.c=Config();self.m=Model(self.c)
    def test_kernel(self):
        for c in (self.c,replace(self.c,rho=F(1)),replace(self.c,qs=(F(3,5),F(9,10)),regime=(F(1,2),)*2,mix=((F(9,10),F(1,10)),(F(1,10),F(9,10))))):
            m=Model(c);self.assertEqual(sum(m.prior),1);self.assertTrue(all(sum(k)==1 and min(k)>=0 for k in m.k))
    def test_initial(self):
        n=self.m.node(self.m.prior);self.assertEqual(n['bid'],F('99.92'));self.assertEqual(n['ask'],F('100.08'));self.assertEqual(n['a'],(-1,1,-1,1));self.assertEqual(n['ev'][2:],(96,104))
    def test_witness(self):
        r=witness();self.assertEqual(r[5]['negative_action'],-1);self.assertEqual(r[6]['negative_action'],1);self.assertGreater(r[6]['negative_buy_utility'],0);self.assertGreater(r[6]['wrong_herd_neg_joint_probability'],0)
    def test_independent_oracle(self):
        count=0
        for c in (self.c,replace(self.c,rho=F(3,4)),replace(self.c,cap=2),replace(self.c,qs=(F(3,5),F(9,10)),regime=(F(1,2),)*2,mix=((F(9,10),F(1,10)),(F(1,10),F(9,10))))):
            m=Model(c);front=[(m.prior,0)]
            for _ in range(5):
                nxt=[]
                for w,i in front:
                    n=m.node(w,i);self.assertEqual(brute_quote(m,w,i),[(n['a'],n['bid'],n['ask'])]);count+=1
                    nxt.extend((p,i-a) for a,p in zip(A,n['post']) if p is not None)
                front=nxt
        self.assertGreaterEqual(count,100)
        print('Exact strategy enumeration nodes:',count)
    def test_known_event(self):
        m=Model(replace(self.c,event=F(1)))
        for p in (F(1,100),F(1,5),F(1,2),F(4,5),F(99,100)):
            w=(F(0),1-p,p);n=m.node(w);self.assertEqual(n['a'][2:],(-1,1))
    def test_random_signal(self):
        m=Model(replace(self.c,event=F(1),qs=(F(1,2),)));self.assertEqual(m.node(m.prior)['a'][2:],(0,0))
    def test_perfect_signal(self):
        m=Model(replace(self.c,qs=(F(1),)));self.assertEqual(m.node(m.prior)['a'][2:],(-1,1))
    def test_known_value(self):
        for w in ((F(1),F(0),F(0)),(F(0),F(1),F(0)),(F(0),F(0),F(1))):
            n=self.m.node(w);self.assertEqual(n['bid'],n['ask']);self.assertEqual(n['a'][2:],(0,0));self.assertEqual(self.m.variance(w),0)
    def test_zero_informed(self):
        m=Model(replace(self.c,mu=F(0)));n=m.node(m.prior);self.assertEqual(n['a'][2:],(0,0));self.assertIsNone(m.info(m.prior,n)['private_value_info_loss'])
    def test_bayesian_martingale(self):
        n=self.m.node(self.m.prior);self.assertEqual(sum(p*self.m.mean(w) for p,w in zip(n['pa'],n['post']) if p),self.m.mean(self.m.prior));self.assertEqual(sum(p*self.m.variance(w) for p,w in zip(n['pa'],n['post']) if p)+sum(p*(self.m.mean(w)-n['mid'])**2 for p,w in zip(n['pa'],n['post']) if p),self.m.variance(self.m.prior))
    def test_quote_zero_profit(self):
        w=self.m.prior;i=0
        for _ in range(9):
            n=self.m.node(w,i);profit=sum(p*k[j]*a*(n['ask']-v if a==1 else n['bid']-v) for p,k,v in zip(w,self.m.k,self.m.v) for j,a in enumerate(n['a']) if a)
            self.assertEqual(profit,0);w,i=self.m.observe(w,i,1)
    def test_ledger(self):
        cash=F(0);inv=0;pn=F(0);w=self.m.prior;v=80
        for a in (1,1,-1,1,-1,-1):
            n=self.m.node(w,inv);price=n['ask'] if a==1 else n['bid'];pn+=a*(v-price);cash+=a*price;w,inv=self.m.observe(w,inv,a);self.assertEqual(pn+cash+inv*v,0)
    def test_capacity(self):
        m=Model(replace(self.c,cap=1));n=m.node(m.prior,-1);self.assertIsNone(n['ask']);self.assertNotIn(1,n['a']);self.assertGreater(n['pa'][1],0);self.assertEqual(n['a'][1],0);self.assertIsNotNone(n['bid'])
    def test_impossible(self):
        with self.assertRaises(ValueError):self.m.observe(self.m.prior,0,0)
    def test_information(self):
        m=self.m;w=m.prior;i=0
        for _ in range(9):
            n=m.node(w,i);d=m.info(w,n);e=sum(p for p,v in zip(w,m.v) if v!=100)
            self.assertGreaterEqual(d['private_value_info_loss'],-1e-12);self.assertAlmostEqual(d['I_V_A'],d['I_E_A']+float(e)*d['I_V_A_given_E1'],places=12);self.assertGreaterEqual(d['I_V_A'],-1e-12);w,i=m.observe(w,i,1)
    def test_perfect_event_disclosure(self):
        w=self.m.prior;i=0
        for _ in range(6):w,i=self.m.observe(w,i,1)
        self.assertTrue(any(self.m.pooling(self.m.node(w,i))))
        for _,p,wz in self.m.news(w,'event',F(1)):
            self.assertFalse(any(self.m.pooling(self.m.node(wz,i))))
    def test_uninformative_news(self):
        for kind in ('event','sign'):
            self.assertEqual(self.m.gain(self.m.prior,0,kind,F(1,2)),0)
    def test_voi_variance(self):
        for kind in ('event','sign'):
            m=self.m;w=m.prior;new=list(m.news(w,kind,F(4,5)));self.assertGreaterEqual(m.variance(w)-sum(p*m.variance(wz) for _,p,wz in new),0)
    def test_zero_budget_and_high_cost(self):
        m=self.m;self.assertEqual(evaluate(m,3,'adaptive',budget=0),evaluate(m,3,'none'));self.assertEqual(evaluate(m,3,'adaptive',cost=F(10000)),evaluate(m,3,'none'))
    def test_exact_tree(self):
        r=evaluate(self.m,3,'none');self.assertEqual(r['trade_rate'],1);self.assertEqual(r['liquidity_fulfillment'],1);self.assertEqual(r['herd_rate'],0);self.assertEqual(r['dealer_expected_gross'],0)
    def test_capacity_fulfillment(self):
        r=evaluate(Model(replace(self.c,cap=1)),4);self.assertLess(r['liquidity_fulfillment'],1);self.assertLess(r['capacity_rate'],1)
    def test_pool_threshold(self):
        m=self.m;w=m.prior;i=0
        for t in range(1,10):
            n=m.node(w,i);e=w[1]+w[2];r=w[2]/e;q=m.c.qs[0];mu=m.c.mu
            rminus=(1-q)*r/((1-q)*r+q*(1-r));pool_ask=100+20*e*(1+mu)/(1+e*mu)*(2*r-1)
            self.assertEqual(n['a'][2:]==(1,1),100+20*(2*rminus-1)>pool_ask)
            w,i=m.observe(w,i,1)
    def test_high_spread(self):
        m=Model(replace(self.c,event=F(1),mu=F(99,100),qs=(F(1),)));n=m.node(m.prior)
        self.assertEqual(n['ask']-n['bid'],F('39.6'))
    def test_no_event(self):
        m=Model(replace(self.c,event=F(0)));n=m.node(m.prior);self.assertEqual(n['a'],(-1,1,0,0));self.assertEqual(n['bid'],100);self.assertEqual(n['ask'],100)
    def test_invalid_experiment(self):
        with self.assertRaises(ValueError):evaluate(self.m,3,'typo')
    def test_validation(self):
        for kw in ({'mu':F(1)},{'event':F(-1)},{'qs':(F(1,4),)},{'benefit':F(40)},{'cap':0}):
            with self.assertRaises(ValueError):Config(**kw)

if __name__=='__main__':unittest.main(verbosity=2)
