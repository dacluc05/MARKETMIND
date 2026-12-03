"""V3.3 regression tests for research measurements, pairing and archive merges."""
from collections import Counter
from fractions import Fraction
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase

from marketmind_v3 import analytics, experiment as ex, merge
from marketmind_v3.config import Config
from marketmind_v3.model import Market
from marketmind_v3.research_metrics import Trajectory
from marketmind_v3.research_presets import preset
from marketmind_v3.visual import simulate


class ResearchMetricsTests(TestCase):
    def test_threshold_path_with_departures_and_returns(self):
        trajectory = Trajectory(Config(T=6), 120, 120, keep_episodes=True)
        counts, sums = Counter(), Counter()
        for t, (price, pool) in enumerate(zip((120, 99, 114, 117, 118, 120), (1,1,0,0,1,1)), 1):
            trajectory.observe(t, Fraction(price), (0,0,1), pool, pool, t==5,
                               None,None,False,0,0,0,0,counts,sums)
        result = trajectory.result()
        self.assertEqual((result['first_hit_5'], result['stable_from_5'], result['tail_5']), (0,4,3))
        self.assertEqual((result['first_hit_1'], result['stable_from_1'], result['tail_1']), (0,6,1))
        self.assertEqual(result['inside_5'], 4)
        self.assertEqual(result['terminal_ae'], 0)
        self.assertEqual(result['max_price_error'], 21)
        self.assertEqual(result['wrong_price_turns'], 1)
        self.assertEqual(result['pool_returns'], 1)
        self.assertEqual(result['pool_intervals'], [[1,2],[5,6]])
        self.assertEqual(result['first_realized_pool'], 5)
        mark = result['milestones'][0]
        self.assertEqual(mark['cumulative_error'], 32)
        self.assertIsNone(mark['liquidity_fulfillment'])
        self.assertIsNone(mark['private_value_info_loss'])

    def test_initial_and_never_hit_are_distinct(self):
        for truth, first, stable in ((100,0,0),(80,None,None)):
            trajectory = Trajectory(Config(T=2), truth, 100)
            for t in (1,2):
                trajectory.observe(t, Fraction(100),(0,1,0),False,False,False,
                                   None,None,False,0,0,0,0,Counter(),Counter())
            result = trajectory.result()
            self.assertEqual(result['first_hit_5'], first)
            self.assertEqual(result['stable_from_5'], stable)
            self.assertEqual(result['wrong_price_turns'], None if truth==100 else 0)

    def test_state_partitions_and_pooled_undefined(self):
        request={'seed':10000,'seeds':50,'base':{'T':5},'workers':1,'policies':['none','fixed_sign']}
        with TemporaryDirectory() as folder:
            path=Path(folder)/'batch.sqlite'
            ex.create(path,ex.plan(request));ex.run(path)
            p,rows=ex.read_rows(path)
            views={state:analytics.state_view(rows,p,state) for state in analytics.STATES}
            self.assertEqual(views['all']['n'],100)
            self.assertEqual(views['event']['n'],views['bad']['n']+views['good']['n'])
            self.assertEqual(views['all']['n'],views['event']['n']+views['none']['n'])
            self.assertTrue(all(views[k]['n'] for k in ('none','bad','good')))
            for item in views['none']['analysis']['summaries']:
                self.assertIsNone(item['metrics']['pool_given_informed'])
                self.assertIsNone(item['metrics']['wrong_price_rate'])
            for item in views['event']['analysis']['comparisons']:
                self.assertGreater(item['metrics']['path_mse']['n'],0)
            self.assertEqual(set().union(*(s['at_threshold'] for r in rows for s in r['milestones'])),{'1','2','5'})

    def test_bootstrap_recalculates_pooled_ratios(self):
        def rows(counts):
            return {i+100:{'truth':80,'pool':n,'informed':d} for i,(n,d) in enumerate(counts)}
        a,b=rows([(1,2),(0,100),(0,0)]),rows([(0,2),(20,100),(0,0)])
        result=analytics.bootstrap(a,b,'pool_given_informed',300,73)
        self.assertAlmostEqual(result['delta'],19/102)
        self.assertEqual(result['pairs'],3)
        self.assertEqual(result['comparable_pairs'],2)
        self.assertEqual(result['outcomes'],{'better':.5,'equal':0,'worse':.5})
        self.assertLess(result['bootstrap_valid'],300)
        self.assertEqual(result,analytics.bootstrap(a,b,'pool_given_informed',300,73))
        self.assertIsNone(analytics.bootstrap(rows([(0,2)]),rows([(1,2)]),'pool_given_informed',100,5)['improvement_percent'])


class PoolAdaptiveTests(TestCase):
    def test_public_policy_gates_and_net_choice(self):
        config=Config(policy='pool_adaptive_voi',cost='.1',pool_threshold='.25')
        market=Market(config)
        self.assertIsNone(market.choose(market.prior,0,1,1,0))
        market.node=lambda *args: {'pool':(False,False,True,True),'m':(0,0,Fraction(1,2),Fraction(1,2))}
        for gains,expected in (((0,0),None), (('.2','.15'),'event'), (('.12','.2'),'sign'),
                               (('.2','.2'),'sign'), (('.1','.1'),None)):
            market.gain=lambda w,i,k: Fraction(gains[0 if k=='event' else 1])
            self.assertEqual(market.choose(market.prior,0,1,1,0),expected)
            self.assertIsNone(market.choose(market.prior,0,1,0,0))
        market.node=lambda *args: {'pool':(False,False,True,False),'m':(0,0,Fraction(1,10),Fraction(9,10))}
        self.assertIsNone(market.choose(market.prior,0,1,1,0))

    def test_intervention_with_no_event_can_worsen_path(self):
        result=simulate(Config(T=30,policy='pool_adaptive_voi',cost='.0001'),10004,True)
        intervention=result['summary']['intervention_log'][0]
        row=result['visual'][intervention['turn']-1]
        self.assertEqual(result['summary']['truth'],100)
        self.assertEqual(intervention['kind'],'sign')
        self.assertTrue(row['pool_eligible'])
        self.assertGreater(row['sign_net'],max(0,row['event_net']))
        self.assertGreater(result['summary']['path_mse'],result['baseline']['summary']['path_mse'])

    def test_wrong_signal_disappearance_and_reappearance(self):
        common=dict(T=50, policy='pool_adaptive_voi', cost=0, mu='.4')
        wrong=simulate(Config(**common,event='.4',sensor_q='.9'),10072,False)
        self.assertEqual(wrong['summary']['truth'],120)
        self.assertEqual(wrong['summary']['intervention_log'][0]['signal'],-1)
        returned=simulate(Config(**common,event='.4',sensor_q='.9'),10007,False)
        self.assertGreater(returned['summary']['pool_returns'],0)
        gone=simulate(Config(**common,event='.25',sensor_q='.8',cap=4),10007,False)
        intervention=gone['summary']['intervention_log'][0]
        self.assertTrue(intervention['pooling_before'])
        self.assertFalse(intervention['pooling_after'])


class BatchResearchTests(TestCase):
    def test_merge_duplicates_and_exact_equivalence(self):
        with TemporaryDirectory() as folder:
            root=Path(folder)
            def batch(label,start,seeds,**options):
                path=root/(label+'.sqlite')
                plan=ex.plan(dict(base={'T':5},seed=start,seeds=seeds,workers=1,
                                  policies=['none','fixed_sign'],**options))
                ex.create(path,plan)
                ex.run(path)
                return path
            a,b,full=batch('a',10034,3),batch('b',10036,3),batch('full',10034,5)
            result=merge.merge([a,b],root)
            path=root/(result['id']+'.sqlite')
            p,rows=ex.read_rows(path)
            reference,expected=ex.read_rows(full)
            self.assertEqual(rows,expected)
            self.assertEqual(ex.analyze(rows,p),ex.analyze(expected,reference))
            self.assertEqual(result['duplicates_removed'],2)
            self.assertEqual(p['seed_ranges'],[[10034,10038]])
            self.assertEqual([source['id'] for source in p['source_batches']],['a','b'])
            gap=batch('gap',10045,2)
            self.assertTrue(merge.inspect([a,gap])[1]['gaps'])
            different=batch('different',10034,2,phase='holdout')
            self.assertFalse(merge.inspect([a,different])[1]['compatible'])
            rejected=root/'unfinished.sqlite'
            ex.create(rejected,reference)
            with self.assertRaises(ValueError):
                merge.inspect([a,rejected])
            source=ex.progress(a)['plan']
            source['code_hash']='0'*64
            with ex.connect(a) as db:
                ex.setmeta(db,'plan',source)
            db.close()
            self.assertFalse(merge.inspect([a,b])[1]['compatible'])

    def test_presets_respect_limits_and_pairings(self):
        for code in 'ABCDEF':
            result=preset(code,seed=95000,long=True,extended=True)
            for b in result['batches']:
                self.assertLessEqual(b['turns'],ex.LIMIT_TURNS)
                self.assertLessEqual(b['sessions'],ex.LIMIT_SESSIONS)
                self.assertEqual(ex.plan(b['request'])['turns'],b['turns'])
            if code!='A':
                self.assertEqual(sum(b['request']['seeds'] for b in result['batches']),1000 if code=='C' else 500)
        b=preset('B')['batches'][0]
        self.assertEqual(b['configs'],7)
