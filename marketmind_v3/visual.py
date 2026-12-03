"""Read-only display projection over the V3.0 simulation and experiment APIs."""

from contextlib import closing

from .config import Config, code_hash
from .engine import clean, get_market, session
from . import experiment
from .model import A, marginal, normalize


def decision_trace(config, trace, *, progress=None):
    market = get_market(config)
    belief = market.prior
    remaining = config.budget
    diagnostics = []
    for row in trace:
        inventory = row['inventory_before']
        node = market.node(belief, inventory)
        pool_share = market.pooling_share(node)
        event_gain = sign_gain = None
        pool_eligible = bool(pool_share and pool_share >= config.pool_threshold)
        if remaining and (config.policy == 'adaptive' or (config.policy == 'pool_adaptive_voi' and pool_eligible)):
            event_gain = market.gain(belief, inventory, 'event')
            sign_gain = market.gain(belief, inventory, 'sign')
        elif remaining and config.policy == 'pool_voi' and pool_eligible:
            event_gain = market.gain(belief, inventory, 'event')

        budget_before = remaining
        if row['intervention']:
            belief = next(p for result, _, p in market.news(belief, row['intervention'])
                          if result == row['sensor_result'])
            remaining -= 1
        after_news = market.node(belief, inventory)
        trader = row['type_index']
        private = normalize(tuple(p * kernel[trader] for p, kernel in zip(belief, market.k)))
        diagnostics.append(clean({
            'public_before_quotes': [node['bid'], node['ask']],
            'strategy_before': node['a'],
            'pool_before': node['pool'],
            'pool_share_before': pool_share,
            'event_gain': event_gain, 'sign_gain': sign_gain,
            'event_net': event_gain-config.cost if event_gain is not None else None,
            'sign_net': sign_gain-config.cost if sign_gain is not None else None,
            'pool_eligible': pool_eligible, 'pool_after': any(after_news['pool']),
            'budget_before': budget_before, 'budget_after': remaining,
            'decision_reason': ('budget_exhausted' if not budget_before else
                                'pooling_threshold' if config.policy.startswith('pool_') and not pool_eligible else
                                'selected' if row['intervention'] else
                                'net_voi_not_positive' if event_gain is not None or sign_gain is not None else
                                'no_scheduled_intervention'),
            'private_belief': marginal(private, market.v),
        }))
        belief = after_news['post'][A.index(row['action'])]
        if progress is not None:
            progress(row['t'])
    return diagnostics


def simulate(config, seed, compare, *, progress=None):
    def begin(phase):
        if progress is not None:
            progress(phase, 0)
            return lambda turns_done: progress(phase, turns_done)
        return None

    def run(market_config, session_phase, analysis_phase):
        data = session(market_config, seed, True, progress=begin(session_phase))
        data['visual'] = decision_trace(market_config, data['trace'], progress=begin(analysis_phase))
        return data

    result = run(config, 'simulation', 'analysis')
    result['code_hash'] = code_hash()
    result['baseline'] = None
    if compare:
        control = Config.parse({**config.data(), 'policy': 'none'})
        result['baseline'] = run(control, 'baseline', 'baseline_analysis')
    return result


def plan_view(plan):
    """Send lightweight plan counts and exact grouping labels before submission."""
    rows = {}
    for combo in plan['combos']:
        rows.setdefault(combo['environment'], []).append(combo['policy'])
    return {
        'sessions': plan['sessions'], 'turns': plan['turns'], 'workers': plan['workers'],
        'combos': len(plan['combos']), 'rows': rows, 'seeds': plan['seeds'],
    }


def job_view(path):
    """Group only committed runs. Read status and counts in one SQLite snapshot."""
    with closing(experiment.connect(path)) as db:
        db.execute('BEGIN')
        plan = experiment.getmeta(db, 'plan')
        groups = [
            [environment, policy, completed]
            for environment, policy, completed in db.execute(
                'SELECT env,policy,count(*) FROM runs GROUP BY env,policy'
            )
        ]
        return {
            **plan_view(plan), 'status': experiment.getmeta(db, 'status'),
            'phase': plan['phase'], 'done': sum(row[2] for row in groups),
            'elapsed': experiment.getmeta(db, 'elapsed', 0),
            'error': experiment.getmeta(db, 'error'), 'counts': groups,
        }
