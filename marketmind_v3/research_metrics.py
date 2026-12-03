"""Online research metrics for a single simulated trajectory."""
from math import fsum

SCHEMA = 2
THRESHOLDS = (1, 2, 5)
MILESTONES = (40, 120, 300, 500, 1000)
RESEARCH_METRICS = (
    'terminal_ae', 'max_price_error', 'wrong_price_rate', 'potential_pool_turns',
    'first_potential_pool', 'first_realized_pool', 'last_realized_pool', 'longest_pool_streak',
    'pool_returns', 'liquidity_pnl', 'informed_pnl',
    *(f'{field}_{e}' for e in THRESHOLDS for field in ('converged', 'first_hit', 'stable_from', 'tail', 'inside')),
)


class Trajectory:
    def __init__(self, config, truth, initial_mid, *, keep_episodes=False):
        self.config = config
        self.truth = truth
        self.initial_mid = float(initial_mid)
        self.episodes = [] if keep_episodes else None
        initial_error = abs(initial_mid - truth)
        self.initial = {e: initial_error <= e for e in THRESHOLDS}
        self.first = {e: 0 if self.initial[e] else None for e in THRESHOLDS}
        self.inside = dict.fromkeys(THRESHOLDS, 0)
        self.tail = dict.fromkeys(THRESHOLDS, 0)
        self.max_error = 0
        self.wrong = 0 if truth != 100 else None
        self.wrong_den = 0
        self.cumulative_error = self.cumulative_mse = 0.0
        self.spread_sum = 0.0
        self.payoffs = {False: [], True: []}
        self.potential_turns = 0
        self.potential_streak = self.longest_pool = 0
        self.pool_episodes = 0
        self.first_potential = self.first_pool = self.last_pool = None
        self.interventions = []
        self.marks = []

    def observe(self, t, mid, posterior, before_pool, after_pool, realized_pool,
                chosen, sensor_result, informed, gross, spread, cost, inventory, counts, sums):
        error = abs(mid - self.truth)
        # Compare exact price differences; only descriptive sums use floats.
        for e in THRESHOLDS:
            if error <= e:
                if self.first[e] is None:
                    self.first[e] = t
                self.inside[e] += 1
                self.tail[e] += 1
            else:
                self.tail[e] = 0
        self.max_error = max(self.max_error, float(error))
        self.cumulative_error += float(error)
        self.cumulative_mse += float(error * error / 400)
        if self.wrong is not None:
            self.wrong += (mid - 100) * (self.truth - 100) < 0
            self.wrong_den += 1
        self.payoffs[informed].append(float(gross))
        self.spread_sum += float(spread)
        if before_pool:
            if not self.potential_turns:
                self.first_potential = t
            if not self.potential_streak:
                self.pool_episodes += 1
                if self.episodes is not None:
                    self.episodes.append([t,t])
            if self.episodes is not None:
                self.episodes[-1][1] = t
            self.potential_turns += 1
            self.potential_streak += 1
            self.longest_pool = max(self.longest_pool, self.potential_streak)
        else:
            self.potential_streak = 0
        if realized_pool:
            if self.first_pool is None:
                self.first_pool = t
            self.last_pool = t
        if chosen:
            self.interventions.append(dict(turn=t, kind=chosen, signal=sensor_result,
                                           pooling_before=before_pool, pooling_after=after_pool))
        self.error = float(error)
        if t not in MILESTONES and t != self.config.T:
            return
        liquidity_pnl, informed_pnl = (fsum(self.payoffs[g]) for g in (False, True))
        self.marks.append(dict(
            turn=t, mid=float(mid), posterior=list(map(float, posterior)),
            absolute_error=self.error, cumulative_error=self.cumulative_error,
            cumulative_mse=self.cumulative_mse, pool=counts['pool'], herd=counts['herd'],
            wrong_herd=counts['wrong_herd'], informed=counts['informed'],
            info_loss_sum=sums['private_value_info_loss'], interventions=counts['interventions'],
            cost=float(cost), fulfilled=counts['fulfilled'], demand=counts['demand'],
            spread_sum=self.spread_sum, open2=counts['open2'],
            informed_pnl=informed_pnl, liquidity_pnl=liquidity_pnl,
            investor_pnl=fsum((informed_pnl, liquidity_pnl)),
            dealer_gross=-fsum((informed_pnl, liquidity_pnl)), inventory=inventory,
            liquidity_fulfillment=counts['fulfilled']/counts['demand'] if counts['demand'] else None,
            two_sided_spread=self.spread_sum/counts['open2'] if counts['open2'] else None,
            private_value_info_loss=sums['private_value_info_loss']/counts['informed'] if counts['informed'] else None,
            inside={str(e): self.inside[e] for e in THRESHOLDS},
            at_threshold={str(e): error <= e for e in THRESHOLDS},
        ))

    def result(self):
        T = self.config.T
        result = dict(
            terminal_ae=self.error, max_price_error=self.max_error, initial_mid=self.initial_mid,
            wrong_price_turns=self.wrong, wrong_price_den=self.wrong_den,
            wrong_price_rate=self.wrong / self.wrong_den if self.wrong_den else None,
            first_potential_pool=self.first_potential, first_realized_pool=self.first_pool,
            last_realized_pool=self.last_pool, potential_pool_turns=self.potential_turns,
            longest_pool_streak=self.longest_pool, pool_returns=max(0, self.pool_episodes - 1),
            liquidity_pnl=self.marks[-1]['liquidity_pnl'],
            informed_pnl=self.marks[-1]['informed_pnl'],
            milestones=self.marks, intervention_log=self.interventions,
        )
        if self.episodes is not None:
            result['pool_intervals'] = self.episodes
        for e in THRESHOLDS:
            tail = self.tail[e]
            stable = (0 if tail == T and self.initial[e] else T-tail+1) if tail else None
            result.update({f'converged_{e}': int(bool(tail)), f'first_hit_{e}': self.first[e],
                           f'stable_from_{e}': stable, f'tail_{e}': tail,
                           f'inside_{e}': self.inside[e]})
        return result
