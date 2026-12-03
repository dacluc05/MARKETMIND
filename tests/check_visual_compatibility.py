"""Compare a clean V3.0 folder against V3.1 using independent Python processes."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import json
import subprocess
import sys


PROBE = r'''
from marketmind_v3.config import Config, code_hash
from marketmind_v3.engine import session
from marketmind_v3 import experiment as ex
from marketmind_v3.exact import exact
from hashlib import sha256
import json

def digest(data):
    return sha256(json.dumps(data, sort_keys=True, allow_nan=False, separators=(',', ':')).encode()).hexdigest()

traces = []
for env, options in ex.PRESETS.items():
    for policy in ex.POLICIES:
        for seed in (10001, 10027, 10039):
            config = Config.parse(dict(T=24, tick=5, budget=3, **options, policy=policy))
            traces.append(digest(session(config, seed, True)))

request = dict(base=dict(T=10), environments=['uncertain', 'capacity'],
               sweep=dict(event=[.08, .2], qs=[[.55], [.7]]),
               policies=['none', 'fixed_event', 'pool_voi'], seed=10001, seeds=4, workers=1)
plan = ex.plan(request)
runs = [row for combo in plan['combos'] for row in ex.chunk_task((combo, range(plan['seed'], plan['seed'] + plan['seeds'])))]
analysis = ex.analyze(runs, plan)
print(json.dumps(dict(engine=code_hash(), traces=traces, runs=len(runs),
                      batch=digest([plan, runs, analysis]),
                      exact=digest(exact(Config.parse(dict(T=5, policy='pool_voi', cap=2)))))))
'''

ADAPTER_PROBE = r'''
from marketmind_v3 import visual
from marketmind_v3.config import Config, POLICIES
from marketmind_v3.engine import session
import json
from pathlib import Path

def assert_same(config, seed, compare):
    projected = visual.simulate(config, seed, compare)
    aux = projected.pop('visual')
    baseline = projected.pop('baseline')
    actual = session(config, seed, True)
    assert projected == actual
    for row, ext in zip(actual['trace'], aux):
        assert abs(sum(ext['private_belief']) - 1) <= 1e-14
        assert abs(sum(v*p for v,p in zip((80,100,120), ext['private_belief'])) - row['private_value']) <= 1e-12
        if not row['intervention']:
            assert ext['public_before_quotes'] == [row['bid'], row['ask']]
            assert ext['strategy_before'] == row['strategy']
    if not compare:
        assert baseline is None
        return len(aux)
    baseline.pop('visual')
    control = Config.parse({**config.data(), 'policy': 'none'})
    assert baseline == session(control, seed, True)
    assert actual['summary']['truth'] == baseline['summary']['truth']
    assert [(r['type_index'],r['signal'],r['demand']) for r in actual['trace']] == [(r['type_index'],r['signal'],r['demand']) for r in baseline['trace']]
    return len(aux)

turns = sum(assert_same(Config.parse({'T':30,'event':.5,'mu':.65,'cap':3,'tick':4,'budget':3,'policy':policy}), seed, True)
            for policy in POLICIES for seed in (10003, 10027, 10039))
cases = json.loads(Path('configs/visual_scenarios.json').read_text(encoding='utf8'))
for case in cases:
    result = visual.simulate(Config.parse(case['config']), case['seed'], True)
    if case['id'] == 'herding':
        assert result['summary']['herd'] > 0
    if case['id'] in ('benefit','harm'):
        assert result['summary']['interventions'] > 0
        diff = result['summary']['path_mse'] - result['baseline']['summary']['path_mse']
        assert diff < 0 if case['id'] == 'benefit' else diff > 0
        print(case['id'], 'Delta path MSE', diff)
    turns += assert_same(Config.parse(case['config']), case['seed'], True)
print('Adapter parity:', turns, 'displayed intervention-session turns and paired baselines checked.')
'''


def run(root, script):
    return subprocess.check_output([sys.executable, '-B', '-c', script], cwd=root, text=True)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('original', type=Path, help='Clean extracted MarketMind V3.0 original project root')
    args = parser.parse_args()
    current = Path(__file__).resolve().parents[1]
    original = args.original.resolve()
    core = ('__init__.py','config.py','model.py','engine.py','experiment.py','design.py','exact.py')
    files = [Path('marketmind_v3') / item for item in core]
    files += [path.relative_to(current) for path in (current / 'results').rglob('*') if path.is_file()]
    for relative in files:
        assert sha256((original / relative).read_bytes()).digest() == sha256((current / relative).read_bytes()).digest(), relative
    base = json.loads(run(original, PROBE))
    updated = json.loads(run(current, PROBE))
    assert base == updated, 'Scientific outputs differ'
    print('Engine SHA-256:', base['engine'])
    print(f"Exact equality across {len(base['traces'])} full traces, {base['runs']} batch rows, their plan/analysis and an exact tree.")
    print(f'Byte identity across {len(files)} core and bundled research files.')
    print(run(current, ADAPTER_PROBE).strip())


if __name__ == '__main__':
    main()

