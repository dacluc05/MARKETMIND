"""Descriptive research views and reproducible seed-paired bootstrap."""
from collections import Counter, defaultdict
from math import fsum
from random import Random

from . import experiment as ex
from .config import integer
from .research_metrics import THRESHOLDS

STATES = {'all': (80, 100, 120), 'event': (80, 120), 'bad': (80,), 'none': (100,), 'good': (120,)}
SMALL_SAMPLE = 30
LOWER_IS_BETTER = {
    'pool_given_informed', 'hold_pool_given_informed', 'herd_rate', 'herd_given_informed',
    'wrong_herd_rate', 'wrong_herd_given_informed', 'wrong_trade_rate', 'wrong_trade_given_trade',
    'wrong_informed_given_trade', 'path_mse', 'expected_path_risk', 'terminal_mse', 'price_mae',
    'terminal_ae', 'max_price_error', 'wrong_price_rate', 'brier', 'log_loss', 'cost', 'score',
    'two_sided_spread', 'interventions', 'private_value_info_loss',
}


def ratio(numerator, denominator):
    return numerator / denominator if denominator else None


def mean(values):
    return fsum(values) / len(values) if values else None


def filter_rows(rows, state):
    if state not in STATES:
        raise ValueError('Trạng thái thị trường không hợp lệ.')
    return [row for row in rows if row.get('truth') in STATES[state]]


def groups(rows):
    result = defaultdict(list)
    for row in rows:
        result[row['environment'], row['policy']].append(row)
    return result


def group_keys(plan):
    return {(c['environment'], c['policy']): c for c in plan['combos']}


def milestones(rows, epsilon):
    by_turn = defaultdict(list)
    for row in rows:
        for mark in row.get('milestones', ()):
            by_turn[mark['turn']].append(mark)
    output = []
    for t, marks in sorted(by_turn.items()):
        record = {k: mean([m[k] for m in marks]) for k in (
            'mid', 'absolute_error', 'cumulative_error', 'cumulative_mse', 'pool', 'herd',
            'wrong_herd', 'informed', 'interventions', 'cost', 'investor_pnl', 'dealer_gross',
            'informed_pnl', 'liquidity_pnl',
        )}
        record.update(turn=t, n=len(marks), cumulative_mae=record['cumulative_error']/t,
                      within=mean([m['at_threshold'][str(epsilon)] for m in marks]),
                      posterior=[mean([m['posterior'][i] for m in marks]) for i in range(3)])
        for key, num, den in (
            ('pool_rate', 'pool', 'informed'), ('private_value_info_loss', 'info_loss_sum', 'informed'),
            ('liquidity_fulfillment', 'fulfilled', 'demand'), ('two_sided_spread', 'spread_sum', 'open2'),
        ):
            record[key] = ratio(fsum(m[num] for m in marks), fsum(m[den] for m in marks))
        output.append(record)
    return output


def terminal_histogram(rows):
    # Common 2-point bins let the user compare mechanisms without changing axes.
    bins = [0] * 21
    available = [row['terminal_ae'] for row in rows if row.get('terminal_ae') is not None]
    for value in available:
        bins[min(len(bins)-1, int(value//2))] += 1
    return bins if available else None


def scoped_analysis(all_rows, selected, plan, state):
    if state == 'all':
        return ex.analyze(all_rows, plan)
    existing = groups(selected)
    combos = [c for key,c in group_keys(plan).items() if key in existing]
    scoped = {**plan, 'combos': combos}
    if selected and len(all_rows) == plan['sessions']:
        scoped['sessions'] = len(selected)
    analysis = ex.analyze(selected, scoped)
    analysis['winner'] = None
    if analysis['complete']:
        analysis['status'] = 'subgroup_descriptive'
    for row in analysis['ranking']:
        row['confirmed'] = False
    analysis['warning'] = 'Phân nhóm theo kết cục sau mô phỏng, chỉ dùng để thăm dò.'
    return analysis


def state_view(rows, plan, state='all', epsilon=5, environment=None):
    integer(epsilon, 1, 5, 'epsilon')
    if epsilon not in THRESHOLDS:
        raise ValueError('Ngưỡng hội tụ phải là 1, 2 hoặc 5.')
    selected = filter_rows(rows, state)
    by_group, full_groups = groups(selected), groups(rows)
    detail = []
    for (en, policy), group in by_group.items():
        if environment is not None and en != environment:
            continue
        key = f'first_hit_{epsilon}'
        observed = [row[key] for row in group if key in row]
        hits = Counter(value for value in observed if value is not None)
        detail.append(dict(environment=en, policy=policy, n=len(group),
                           share=ratio(len(group), len(full_groups[en, policy])),
                           milestones=milestones(group, epsilon), terminal_bins=terminal_histogram(group),
                           first_hits=sorted(hits.items()), never_hit=observed.count(None),
                           with_longitudinal=len(observed)))
    return {'state':state, 'epsilon':epsilon, 'n':len(selected), 'total':len(rows),
            'state_counts':dict(Counter(row.get('truth') for row in rows)),
            'details':detail, 'analysis':scoped_analysis(rows,selected,plan,state)}


def unit(row, metric):
    if metric in ex.RATIOS:
        a,b = ex.RATIOS[metric]
        return row.get(a),row.get(b)
    return row.get(metric),1


def economic_config(config):
    return {k:v for k,v in config.items() if k not in ex.POLICY_FIELDS}


def aggregate(units):
    return ratio(fsum(v for v,_ in units), fsum(n for _,n in units))


def bootstrap(base, candidate, metric, repetitions, seed):
    paired_rows = [(base[s], candidate[s]) for s in sorted(base.keys() & candidate.keys())
                   if base[s]['truth'] == candidate[s]['truth']]
    counted = [(unit(b,metric),unit(c,metric)) for b,c in paired_rows]
    counted = [(b,c) for b,c in counted if None not in (*b,*c)]
    if len(counted)*repetitions > 15_000_000:
        raise ValueError('Quá nhiều cặp × lần lấy mẫu lại. Hãy giảm số lần lấy mẫu lại.')
    a, b = aggregate([v[0] for v in counted]), aggregate([v[1] for v in counted])
    lower = metric in LOWER_IS_BETTER or metric.startswith(('first_hit_', 'stable_from_'))
    delta = b-a if a is not None and b is not None else None
    favorable_delta = (-delta if lower else delta) if delta is not None else None
    outcomes = Counter()
    for (x,d),(y,e) in counted:
        if d and e:
            gap = (y/e-x/d)*(-1 if lower else 1)
            outcomes['better' if gap>0 else 'worse' if gap<0 else 'equal'] += 1
    estimates = []
    if len(counted) >= 2 and len(paired_rows) >= 2 and delta is not None:
        rng = Random(seed)
        for _ in range(repetitions):
            draw = rng.choices(counted, k=len(counted))
            x,y = aggregate([v[0] for v in draw]),aggregate([v[1] for v in draw])
            if x is not None and y is not None:
                estimates.append(y-x)
    estimates.sort()
    interval = None
    if len(estimates) >= max(2, repetitions//2):
        def quantile(p):
            x = (len(estimates)-1)*p
            i = int(x)
            return estimates[i] + (estimates[min(i+1,len(estimates)-1)]-estimates[i])*(x-i)
        interval = [quantile(.025),quantile(.975)]
    comparable = sum(outcomes.values())
    return dict(base=a, candidate=b, delta=delta, improvement_percent=ratio(favorable_delta*100,abs(a))
                if favorable_delta is not None and a else None, pairs=len(paired_rows),
                estimable_pairs=len(counted), comparable_pairs=comparable,
                outcomes={key:ratio(outcomes[key],comparable) for key in ('better','equal','worse')},
                interval=interval, bootstrap_valid=len(estimates),
                small_sample=comparable < SMALL_SAMPLE)


def contrasts(rows, plan, state, environment, metric, repetitions=2000, seed=33001):
    if metric not in ex.METRICS:
        raise ValueError('Chỉ số không hợp lệ.')
    integer(repetitions, 100, 10000, 'bootstrap repetitions')
    integer(seed, 0, 2**53-1, 'bootstrap seed')
    groups_by_key = groups(filter_rows(rows,state))
    configs = group_keys(plan)
    base_key = (environment,'none')
    if base_key not in configs:
        raise ValueError('Môi trường không có cấu hình đối chứng.')
    base = {r['seed']:r for r in groups_by_key.get(base_key, [])}
    results = []
    for key, combo in configs.items():
        if key[0] != environment or key == base_key:
            continue
        if economic_config(combo['config']) != economic_config(configs[base_key]['config']):
            continue
        candidate = {r['seed']:r for r in groups_by_key.get(key, [])}
        results.append({'policy':key[1], **bootstrap(base,candidate,metric,repetitions,seed)})
    return dict(results=results, state=state, environment=environment, metric=metric,
                repetitions=repetitions, bootstrap_seed=seed,
                method='Paired percentile bootstrap (95%), sampled by seed')
