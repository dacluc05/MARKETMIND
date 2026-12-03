import unittest,random,json,math,tempfile,sys,zipfile,sqlite3
from pathlib import Path
from fractions import Fraction as F
from dataclasses import replace
from marketmind_v3.config import Config,code_hash
from marketmind_v3.model import Market,A,normalize,marginal
from marketmind_v3.engine import session,truth,private_type
from marketmind_v3 import experiment as ex
from marketmind_v3.design import validate_protocol
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'verification'))
import reference as oracle
from exact_study import evaluate
class MathTests(unittest.TestCase):
 def test_oracle_parity(self):
    count=0
    for c in [Config(),Config(rho='.75'),Config(cap=2),Config(qs=('.6','.9'),regime=('.5','.5'),mix=(('.9','.1'),('.1','.9')))]:
        m=Market(c);o=oracle.Model(oracle.Config(event=c.event,mu=c.mu,qs=c.qs,regime=c.regime,mix=c.mix,rho=c.rho,common_q=c.common_q,cap=c.cap,benefit=c.benefit));self.assertEqual(m.k,o.k);self.assertEqual(m.prior,o.prior);front=[(m.prior,0)]
        for _ in range(5):
            nexts=[]
            for w,I in front:
                n=m.node(w,I);on=o.node(w,I);self.assertEqual(oracle.brute_quote(o,w,I),[(n['a'],n['bid'],n['ask'])]);count+=1
                for k in ('m','ev','a','bid','ask','likelihood','pa','post','mid'):self.assertEqual(n[k],on[k],k)
                for k,v in o.info(w,on).items():
                    if v is None:self.assertIsNone(m.info(w,I)[k])
                    else:self.assertAlmostEqual(v,m.info(w,I)[k],places=10)
                nexts.extend((p,I-a) for a,p in zip(A,n['post']) if p is not None)
            front=nexts
    print('Independent exhaustive + reference parity nodes:',count);self.assertEqual(count,124)
 def test_arbitrary_beliefs(self):
    rng=random.Random(331);count=0
    for c in [Config(),Config(cap=1,rho=1),Config(event=1,high='.8',qs=('.51','.99'),mix=(('.3','.7'),)),Config(qs=(1,),mu='.99'),Config(mu=0),Config(event=0)]:
        m=Market(c)
        for _ in range(40):
            weights=tuple(F(rng.randint(0,10)) if p else F(0) for p in m.prior);w=normalize(weights) if any(weights) else m.prior
            I=rng.randint(-c.cap,c.cap) if c.cap else 0;n=m.node(w,I)
            # independent root residual, does not call oracle sorted-prefix code.
            if n['ask'] is not None:self.assertEqual(n['m'][1]*(n['ask']-n['ev'][1]),sum(d*max(F(0),v-n['ask']) for d,v in zip(n['m'][2:],n['ev'][2:]) if d))
            if n['bid'] is not None:self.assertEqual(n['m'][0]*(n['ev'][0]-n['bid']),sum(d*max(F(0),n['bid']-v) for d,v in zip(n['m'][2:],n['ev'][2:]) if d))
            self.assertEqual(sum(p*m.mean(z) for p,z in zip(n['pa'],n['post']) if p),m.mean(w));self.assertLessEqual(sum(p*m.risk(z) for p,z in zip(n['pa'],n['post']) if p),m.risk(w));m.info(w,I);count+=1
    print('Independent residual/martingale checks:',count)
 def test_witness(self):
    m=Market(Config());w=m.prior;I=0
    for t in range(1,10):
        n=m.node(w,I)
        if t==7:
            self.assertEqual(n['a'][2:],(1,1));self.assertGreater(n['ev'][2]-n['ask'],0);self.assertEqual(m.info(w,I)['I_V_A_given_E1'],0)
        if t==9:self.assertEqual(n['a'][2],0)
        w=n['post'][2];I-=1
 def test_q3_threshold(self):
    for e,r,q,mu in __import__('itertools').product([F('.01'),F('.2'),F(1)],[F('.3'),F('.6'),F('.8'),F('.9')],[F('.55'),F('.8')],[F('.2'),F('.8')]):
        m=Market(Config(event=e,high=r,qs=(q,),mu=mu));n=m.node(m.prior,0);rm=(1-q)*r/((1-q)*r+q*(1-r));u=100+20*e*(1+mu)/(1+e*mu)*(2*r-1)
        self.assertEqual(n['a'][2:]==(1,1),100+20*(2*rm-1)>u)
 def test_no_event(self):
    r=session(Config(event=0),3,True);s=r['summary'];self.assertEqual(s['informed'],0);self.assertIsNone(s['pool_given_informed']);self.assertEqual(s['path_mse'],0);self.assertEqual(s['dealer_gross'],0);self.assertEqual(s['interventions'],0)
 def test_known_event(self):
    for q in ('.51','.9','1'):
        c=Config(event=1,qs=(q,));m=Market(c);w=m.prior
        for _ in range(12):n=m.node(w,0);self.assertFalse(any(n['pool']));w=n['post'][2]
 def test_zero_info(self):
    m=Market(Config(event=1,qs=('.5',)));self.assertEqual(m.initial[2:],(0,0));self.assertIsNone(Market(Config(mu=0)).info(Market(Config(mu=0)).prior,0)['private_value_info_loss'])
 def test_near_tie(self):
    c=Config(event=1,qs=('.50000001',));m=Market(c);self.assertEqual(m.initial[2:],(-1,1));m=Market(replace(c,qs=('.5',)));self.assertEqual(m.initial[2:],(0,0))
 def test_full_correlation(self):
    for s in range(10):session(Config(T=30,event=1,rho=1,common_q=1,qs=(1,)),s,True)
 def test_perfect_event(self):
    m=Market(Config(sensor_q=1));w=m.prior;I=0
    for _ in range(6):w=m.node(w,I)['post'][2];I-=1
    self.assertTrue(any(m.node(w,I)['pool']));self.assertTrue(all(not any(m.node(z,I)['pool']) for _,_,z in m.news(w,'event')))
 def test_voi(self):
    m=Market(Config(sensor_q='.5',policy='adaptive'));self.assertEqual(m.gain(m.prior,0,'event'),0);self.assertIsNone(m.choose(m.prior,0,1,1,0))
 def test_invalid(self):
    for d in [{'mu':1},{'cap':0},{'qs':[.4]},{'event':'nan'},{'T':False},{'T':1001},{'budget':13},{'benefit':40},{'sensor_q':1.1},{'q':.6},{'regime':[.2]},{'event':True},{'qs':[]}]:
        with self.assertRaises(ValueError,msg=str(d)):Config.parse(d)
 def test_impossible(self):
    m=Market(Config());self.assertIsNone(m.node(m.prior,0)['post'][1]);
    with self.assertRaises(ValueError):m.node((F(0),F(0),F(0)),0)
 def test_long_precision(self):
    c=Config(T=120,event='0.00000001',mu='.99999999',rho='.99999999',qs=('0.99999999',),common_q='0.99999999',cap=1,policy='adaptive');r=session(c,110,True);self.assertEqual(len(r['trace']),120);self.assertTrue(math.isfinite(r['summary']['log_loss']))
class EngineTests(unittest.TestCase):
 def test_thousand_turn_session(self):
    config=Config(T=1000,policy='fixed_event',tick=1000)
    result=session(config,10000,True)
    self.assertEqual(len(result['trace']),1000)
    self.assertEqual(result['trace'][-1]['t'],1000)
    self.assertEqual(result['trace'][-1]['intervention'],'event')
    self.assertEqual(result['summary']['interventions'],1)
    self.assertTrue(math.isfinite(result['summary']['path_mse']))
 def test_replay_and_ledger(self):
    for c in [Config(T=18,cap=2,event='.8',rho='.6',mu='.7',policy=p) for p in ('none','fixed_event','fixed_sign','pool_event','adaptive','pool_voi','random_event')]:
        r=session(c,473,True);self.assertEqual(r,session(c,473,True));self.assertAlmostEqual(r['summary']['investor_pnl']+r['summary']['dealer_gross'],0,places=10);self.assertLessEqual(r['summary']['interventions'],c.budget);self.assertTrue(all(abs(x['inventory'])<=2 for x in r['trace']));self.assertEqual(r['summary']['demand']+r['summary']['informed'],c.T);self.assertEqual(r['summary']['unmet']+r['summary']['fulfilled'],r['summary']['demand']);self.assertEqual(r['summary']['surplus'],float(c.benefit*r['summary']['fulfilled']-F(str(r['summary']['cost']))))
 def test_keyed_types(self):
    a=Config(T=30,event=1,mu='.7',qs=('.6','.8'),regime=('.5','.5'),mix=(('.8','.2'),('.2','.8')),rho='.8');b=replace(a,policy='adaptive');r=session(a,945,True);s=session(b,945,True);self.assertEqual(r['summary']['truth'],s['summary']['truth']);self.assertEqual([x['type_index'] for x in r['trace']],[x['type_index'] for x in s['trace']]);self.assertEqual(r['summary']['demand'],s['summary']['demand'])
 def test_zero_budget(self):
    a=Config(T=20,event=1);b=replace(a,budget=0,policy='adaptive');self.assertEqual([{k:v for k,v in x.items() if k!='budget_left'} for x in session(a,5,True)['trace']],[{k:v for k,v in x.items() if k!='budget_left'} for x in session(b,5,True)['trace']])
 def test_uninformative(self):
    a=Config(event=1,sensor_q='.5',cost=0);b=replace(a,policy='fixed_event');r=session(a,5,True);s=session(b,5,True);self.assertEqual([x['action'] for x in r['trace']],[x['action'] for x in s['trace']]);self.assertEqual(r['summary']['path_mse'],s['summary']['path_mse'])
 def test_expensive(self):
    r=session(Config(cost=1000,policy='adaptive'),5);self.assertEqual(r['summary']['interventions'],0)
 def test_public_policy(self):
    m=Market(Config(policy='pool_event'));w=m.prior
    # Different true-state draws, same public state; policy API has no truth or type argument.
    for x in range(len(m.states)):
        self.assertEqual(m.choose(w,0,1,1,0),m.choose(w,0,1,1,0))
 def test_sides(self):
    c=Config(T=40,cap=1,event=1,mu=0);r=session(c,5,True);self.assertGreater(r['summary']['unmet'],0)
    for x in r['trace']:
        if x['inventory_before']==-1:self.assertIsNone(x['ask']);self.assertNotEqual(x['action'],1)
        if x['inventory_before']==1:self.assertIsNone(x['bid']);self.assertNotEqual(x['action'],-1)
 def test_exact_tree_final(self):
    from marketmind_v3.exact import exact
    for c in (Config(T=6,policy='pool_event'),Config(T=5,cap=2,policy='fixed_sign',tick=2),Config(T=5,policy='adaptive',event='.3',mu='.6',rho='.5')):
        o=oracle.Model(oracle.Config(event=c.event,mu=c.mu,qs=c.qs,cap=c.cap,rho=c.rho));a=exact(c)['metrics'];p='fixed' if c.policy.startswith('fixed') else c.policy
        b=evaluate(o,c.T,p,c.tick,q=c.sensor_q,cost=c.cost,kind='sign' if c.policy=='fixed_sign' else 'event')
        for k in ('trade_rate','liquidity_fulfillment','capacity_rate','pool_given_informed','wrong_herd_rate','path_mse','terminal_mse','cost','score'):
            if b[k] is None:self.assertIsNone(a[k])
            else:self.assertAlmostEqual(a[k],b[k],places=11,msg=k)
    with self.assertRaises(ValueError):exact(Config(T=9))
 def test_monte_carlo_oracle(self):
    c=Config(T=6,event='.5',mu='.5',cap=2,policy='fixed_event',tick=3);o=oracle.Model(oracle.Config(event=c.event,mu=c.mu,qs=c.qs,cap=c.cap));exact=evaluate(o,6,'fixed',3,q=c.sensor_q,cost=c.cost,kind='event');rows=[session(c,s+784000)['summary'] for s in range(3000)]
    # Conservative Hoeffding two-sided union over three bounded means, alpha=.01.
    radius=math.sqrt(math.log(6/.01)/(2*len(rows)))
    for k,width in [('trade_rate',1),('capacity_rate',1),('path_mse',4)]:
        actual=ex.pooled(rows,k);self.assertLessEqual(abs(actual-exact[k]),width*radius,msg=k);print('MC vs oracle',k,round(actual,6),round(exact[k],6),'bound',round(width*radius,5))
class BatchTests(unittest.TestCase):
 def req(self,workers=1):return {'base':{'T':8,'event':'.5'},'policies':['none','pool_event','fixed_event'],'environments':['uncertain','capacity'],'seed':200,'seeds':12,'workers':workers}
 def test_range(self):self.assertEqual(ex.values({'start':1,'stop':3,'step':1}),[1,2,3]);self.assertEqual(ex.values({'start':'.1','stop':'.3','step':'.1'}),['1/10','1/5','3/10'])
 def test_plan_reject(self):
    for d in [dict(base={'T':120},seeds=10000,environments=['uncertain','capacity']),dict(policies=[{'name':'x','config':{'mu':.7}}]),dict(policies=['none','none']),dict(sweep={'event':{'start':0,'stop':1,'step':'.001'}})]:
        with self.assertRaises(ValueError):ex.plan(d)
 def test_stats(self):
    r=[{'seed':i,'T':10,'informed':2,'pool':1} for i in range(10)];s=[{**a,'pool':0} for a in r];b=ex.paired(r,s,'pool_given_informed',.05);self.assertEqual(b['delta'],-.5);self.assertIsNone(b['upper']);self.assertIsNone(ex.pooled([{'pool':0,'informed':0}],'pool_given_informed'));self.assertAlmostEqual(ex.stat([1,2,3])['sd'],1)
 def test_checkpoint_parallel_export(self):
    with tempfile.TemporaryDirectory() as d:
        p=Path(d)/'a.sqlite';q=Path(d)/'b.sqlite';ex.create(p,ex.plan(self.req()));ex.create(q,ex.plan(self.req(2)));cnt=0
        def stop():
            nonlocal cnt;cnt+=1;return cnt>2
        ex.run(p,stop);self.assertEqual(ex.progress(p)['status'],'paused');self.assertGreater(ex.progress(p)['done'],0);ex.run(p);ex.run(q);self.assertEqual(ex.read_rows(p)[1],ex.read_rows(q)[1]);self.assertEqual(ex.progress(p)['status'],'completed');r=ex.report(p);self.assertEqual(len(r['analysis']['summaries']),6)
        file=Path(d)/'data.zip';ex.export(p,file)
        with zipfile.ZipFile(file) as z:self.assertIsNone(z.testzip());self.assertTrue({'report.json','config.json','rows.csv','summary.csv','milestones.csv'}<=set(z.namelist()))
 def test_no_informed(self):
    with tempfile.TemporaryDirectory() as d:
        p=Path(d)/'a.sqlite';req=self.req();req['base']['event']=0;ex.create(p,ex.plan(req));ex.run(p);self.assertEqual(ex.report(p)['analysis']['status'],'no_candidate')
 def test_disjoint_protocol(self):
    p=json.loads((Path(__file__).parent.parent/'configs'/'representative_study.json').read_text());validate_protocol(p);p['holdout_environments']=p['train_environments'];
    with self.assertRaises(ValueError):validate_protocol(p)
if __name__=='__main__':unittest.main()
