# 12 | Hợp đồng triển khai Simulation Engine V3

## Phạm vi và module
Đây là đặc tả để xây sản phẩm sau, không bàn giao UI/Engine hoàn chỉnh. Giữ legacy archive read-only. Một triển khai Python mới có thể tổ chức `marketmind_v3/config.py`, `state.py`, `inference.py`, `pricing.py`, `policies.py`, `market.py`, `metrics.py`, `experiments.py`, `oracle/`, `tests/`, `export.py`. Oracle Fraction `verification/reference.py` là executable mathematical contract, không gọi như production engine chạy hàng trăm nghìn phiên. Kiểm tra đúng F01–F16 trước tối ưu. Mỗi module công khai phiên bản, không import logic V2 logit vào core.

### Data contract
- `Config`: immutable, schema_version=`MM-V3-MATH-1.0`, T positive int, prior_event, mu, qualities list, regime_prob list, quality_mix matrix, rho, common_q, capacity optional int, B, λ, sensors event/sign q and cost, policy kind, tick, budget count, seed. Domain ở 13; public config gồm phân phối, không có true state. Reject NaN, inf, invalid types, wrong matrix, negative values, q<.5, μ>=1. Normalize exactly or within 1e-12; do not silently alter config; normalize only documented roundoff. Core input decimal strings preferred, serialize exact rational canonical.
- `StateSpace`: tuple immutable X records `(value, regime, common)`; order reference `(100,-1,0)` then v=80,120 then regime, C=-1,+1 if rho>0 else 0. `types=(('L',-1),('L',1),(0,-1),(0,1),...)`; A=(-1,0,1). `kernel[x,k]` immutable, row sum 1. `PublicState`: w (vector), inventory integer, cash/public price history optional, t, remaining_budget, known prior, actions (trend sum), announced news, config_id. `PrivateDraw`: x_true only in simulation nature, T_k, private signal/quality/need. `QuoteNode`: type masses, private expected values (None if no support), bid/ask (None closed), strategy vector g, likelihood matrix, action probabilities, posterior table (None impossible), reference mid. Private expectation table is model-derived counterfactual for all possible types, not realized private info.
- `TickRecord`: t, prior_w before policy, action policy, sensor kind/z or None, cost, w_pre_trade after news, quote, type k & signal (audit only), action a, price or None, inventory before/after, cash after, post_w, pa, likelihood for realized action, g, pool flags, reference action g0, MI fields, utility expected and realized P&L (ex post). Public trace view must mask true state and type until reveal; if UI demo shows hidden audit, label as observer-only, cannot feed back into policy. Distinguish HOLD, no quote, impossible, NA.
- `SessionResult`: model/schema/code hash, config hash, RNG version, seed, final truth, trace optional, raw counts (T, informed, trades, informed trades, pool, herd, wrong herd, wrong trades, wrong informed trades, demand, fulfilled, open2, interventions), sum loss/MI, P&L, costs, W, path & terminal MSE, failed status/error. Export summary with clear denominators and `None` JSON null, CSV empty, not 0. `Manifest`: config canonical json, source archives hashes, policy selection status, env/phase/seed keys, counts, version, all failure metadata.

## Algorithmic contract
```
make_model(cfg): validate -> states, prior, K, type order
solve(w,I):
    m[k] = sum_x w[x]*K[x,k]
    ev[k] = sum_x w[x]*K[x,k]*V[x]/m[k] if m[k]>0 else NA
    quote on open sides using sorted-prefix F05 (no iterative guessed prices)
    g = best_response(ev, quote, cap, B); tie -> HOLD
    likelihood[x,a] = sum_k K[x,k] where g[k]==a
    pa[a] = dot(w,likelihood[:,a]); post[a] = normalize(w*likelihood[:,a]) if pa>0
    verify quote==E[V|post[a]], best responses, sum(pa)==1
    return node
session(cfg,seed):
    truth <- nature_rng (only simulator)
    w <- prior; I=D=0; budget=b0; g0=solve(prior,0).g
    for t in range(1,T+1):
        policy <- choose(public_w,I,t,budget,cfg)   # never truth/type
        if purchase: z <- keyed sensor RNG conditional truth; update Bayes; cost += c; budget-=1
        node=solve(w,I)
        k <- keyed nature type draw via kernel[truth]  # after quote, no leakage
        a=node.g[k]
        execute if a!=0 (price quote, position and cash update), else price=None
        post=node.post[a]; assert possible; update w and public history
        metrics derived from node, action; ex post wrong indicators/ledger computed in audit view
    reveal truth; summarize and validate invariants
```

`solve` complexity O(|X|J+J log J), J here number of types. `MI` O(|X|J) with dictionary groups. `adaptive` at most 1 base solve plus two sensors × up to2 outcomes =5 solves per tick, cache key public state (w,I) only; no state truth. `pool_event` uses base solve, then possibly one post-news solve. Tree complexity exponential horizon, exact oracle limited T≤12; MC linear T. Do not re-evaluate full historical tree for every ordinary session. Policy tie sign; deterministic no intervention tie gain=cost. `random` schedule pre-drawn independently, activation probability fixed train. No statement quote solved if residual fails.

## Numerical acceptance
- Oracle exact Fraction for rational inputs; near-tie best-response must reproduce exact comparator. Production float residual max≤1e-10×max(1,|quote|), probability sum tolerance 1e-12, ledger ≤1e-9×max(1,T), MI chain error ≤1e-10 bits; if rounded quote changes tie classify with high-precision or Fraction replay. On structural zero vs tiny positive distinguish support; retain logs, never floor to epsilon. If exact parity cannot resolve, record error, not fallback default. Do not clamp negative probabilities except verified roundoff <1e-14 and recompute; posterior support same as likelihood. Use log weights for long T and logsumexp; expected values computed normalized, underflow near ties triggers high precision. Test parity on 124 oracle nodes plus randomly generated valid public states and full short exact tree expectations. Before optimizing vectorized/parallel code compare same seed traces, aggregate rows, bit tolerances and ordering.
- `config_id` stable hash canonical serialization, no worker-order dependence. Seeds disjoint train/validation/holdout, key streams 10. Validate all candidates fair: same env, common draws, same budget policy. Process pool using spawn on Windows; failures written with status and config id, cancellation/checkpoint/resume planned before massive runs. No claims of throughput until measured. JSON strict `allow_nan=False`.

## Tests required before UI
Unit for Bayes, Q1, Q2/Q3, A1, entropy, EVSI, exact arithmetic and domain. Property tests across parameter grid, priors including e=0/1, μ=0/.99, q=.5/1, ρ=0/1, cap=1, sensor q=.5/1, cost=0/large, near-ties, impossible histories. Independent exhaustive strategy oracle for small J; exact history oracle for T≤8; MC estimate agreement within predeclared confidence bounds (with sample size and rare events). Check no hidden truth/seed inputs to policy by signature and metamorphic test same public history different true x yields identical policy and node. Pair RNG unchanged across policy. Verify identity for zero budget and uninformative free news; costly uninformative fixed news changes cost but not actions. Validate zero-prob observations error. For no anchor explicitly reject μ=1 and document benchmark. Test `None` propagation and conditional denominator. Statistical tests: synthetic known ratios, no independence of within-turn observations, paired bounds, missingness, no candidate. Integration API export reconstruct one run exactly. UI only after model/experiment acceptance, with simple timeline and result tabs, not mixed legacy. Run independent audit of new implementation against this contract; do not mark full production complete based solely on current 26 reference tests.
