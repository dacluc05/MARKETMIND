# 13 | Danh mục ký hiệu, tham số và đơn vị

| Math | Python (reference / production) | Kiểu & miền | Mặc định / căn cứ |
|---|---|---|---|
| T | T / horizon | int ≥1 (oracle ≤12) | oracle 8; engine đề xuất 40; not calibrated |
| V | value | int {80,100,120} | kế thừa scale 80/120; thêm 100 no event |
| E | event flag | 0,1 | E=1 iff V!=100 |
| Y | sign | -1,0,1 | (V-100)/20 |
| e0 | event / prior_event | Fraction or decimal [0,1] | .1, witness; contrast 1 |
| μ | mu | [0,1) | .2; anchor L positive; μ=1 ngoài miền |
| q_j | qs / qualities | nonempty sequence [0.5,1] | (.6,), single quality; optional (.6,.9) |
| R | regime | finite integer | 0 when one regime; latent if >1 |
| ω | regime / regime_prob | probability vector, sum 1 | (1,) |
| η | mix / quality_mix | rows probability simplex | ((1,),); 2 regime rows (.9,.1),(.1,.9) |
| C | common | ±1 conditional E; sentinel 0 when rho=0 | latent conditional direction |
| ρ | rho | [0,1] | 0 core; .75 correlated |
| q_C | common_q | [.5,1] | .6; equal q for matched marginal |
| k | types | L±, I_j± | private type; no signal at L |
| K_x(k) | k / kernel | matrix [0,1] rows sum1 | F02; fixed config |
| w | w / public_w | probability vector | prior; posterior F03/F06 |
| d_k | m in reference / mass | prob [0,1] | sum wK |
| m_k | ev / private_ev | monetary pts [80,120] or NA | conditional mean |
| m_t | mid / reference_price | monetary pts [80,120] | public expectation, not quote midpoint |
| b,u | bid,ask | monetary pts [80,120] or NA | Q1, no fixed spread |
| a | action | -1,0,1 | best response, strict gains; tie hold |
| g | a vector / strategy | tuple(A per type) | Q1; inactive type sentinel hold |
| ℓ_x(a) | likelihood | matrix prob | F06 |
| P_t(a) | pa | vector prob | marginal likelihood |
| w^a | post | posterior or NA | F06 |
| K | cap / capacity | positive int or None | None; finite 3 in default capacity env |
| I | inv / inventory | signed int | 0 initial, |I|≤K if finite |
| D | dealer_cash | points | 0 initial |
| B | benefit | Fraction points >40 | 41 ensures L chosen; arbitrary utility |
| z | news signal | ±1 or NA | only sampled after purchase |
| k_z | kind / sensor_kind | event,sign | chosen public policy |
| q_z | q / sensor_accuracy | [.5,1] | .8 illustration |
| c_z | cost / sensor_cost | nonnegative points | .01 demonstration; not cost estimate |
| b0 | budget | int 0..T | 1; hard max count |
| τ | tick | int 1..T | 1,5 or grid; fixed policy |
| λ | lam / forecast_loss_weight | nonnegative points per R | 10 assumed score; not calibrated |
| R(w) | variance(w)/400 | normalized MSE expected [0,1] | F10 |
| realized normalized error | realized_mse | [0,4] | (V−m)^2/400 |
| H, I(.;.) | entropy, mutual | bits | info metrics; tolerance log2 float |
| D_priv | private_value_info_loss | bits ≥0 or NA | conditional I,J |
| W | surplus | points/session | B×fulfilled−cost |
| L | one_loss | points | F12 one-step expected loss |
| G | gain | points | gain before subtract cost |
| θ | policy config | finite allowed set | 07–08 |
| seed | seed | int 0..2^64−1 proposed | none in exact tree, fixed ranges in MC |

`d_k` is mass, `m_k` is private expected valuation; reference code names `m` (masses) and `ev` to avoid ambiguity. R symbol in prose can mean latent regime (state R) or risk function R(w); always use parentheses for risk, production names `regime` and `normalized_risk`. H denotes public history with script letter; entropy always H(·), not confused with V2 social utility. Distinguish K matrix (`kernel`) from scalar cap K; in implementation separate names. `B` benefit distinct from budget count b0. All numeric defaults illustrative, not empirical estimates.

## Formula registry and validation
| ID | Inputs → outputs | Algorithm / edge validation |
|---|---|---|
| F01/F02 | config → prior, K | finite enumeration, O(|X|J), row/total sums exact |
| F03 | w,K → masses, means | dot products, divide only positive mass; NA else |
| F04/F05 | ev,d,cap → quotes,g | sort prefix, strict comparisons, Q1 residual; blocked side NA |
| F06 | w,K,g,a → pa,post | marginalize and normalize, error if zero support |
| F07 | I,D,a,price,V → ledger | exact identity, cap bound |
| F08 | e,r,q,μ → pooling threshold | analytic core only, strict >; test against g |
| F09 | w,K,g → MI/loss | group joint, p>0 log2, chain rule, NA |
| F10 | w,V → R,error | conditional variance, realized [0,4] |
| F11 | w,kind,q_z → news branches | likelihood, sum1, no truth input |
| F12/F13 | w,I,t,budget,config → policy | compare expected losses, tie NONE, budget hard constraint |
| F14 | counts,ledger,C,B → W | transfers cancel, B real utility only |
| F15/F16 | metrics,configs → frontier/tests | finite grid, locked thresholds, proof vs MC distinction |

Numeric tolerance and production pseudocode detailed in 12. This registry gives units, domains, default reasons and validation paths rather than duplicating all proofs.
