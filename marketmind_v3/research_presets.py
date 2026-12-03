"""Editable, resource-bounded batch recipes for MarketMind V3.3."""
from . import experiment as ex
from .config import POLICIES, integer

BASE = dict(budget=1, cost='.01', sensor_q='.8', tick=6)
SIX = ['none','fixed_event','fixed_sign','pool_event','adaptive','pool_voi']
CATALOG = {
    'A':'Tổng quan thị trường', 'B':'Nguyên nhân hình thành bầy đàn',
    'C':'Hội tụ dài hạn', 'D':'Hiệu quả can thiệp dài hạn',
    'E':'Thời điểm và ngân sách', 'F':'Đánh giá Pooling + Adaptive VOI',
}


def variant(name, policy, **options):
    return dict(name=name, config=dict(policy=policy, **options))


def preset(code, *, pilot=False, seed=100000, workers=2, long=False, extended=False):
    if code not in CATALOG:
        raise ValueError('Không tìm thấy cấu hình nghiên cứu.')
    integer(seed,0,2**64-1,'seed')
    integer(workers,1,8,'workers')
    req = dict(base=dict(BASE,T=120),environments=['uncertain'],policies=['none'],workers=workers)
    seeds = 500
    if code == 'A':
        req['policies'] = list(POLICIES[:-1])
        environments = [[name] for name in ex.PRESETS]
    elif code == 'B':
        req['environments'] = ['uncertain'] + [
            {'name':f'{key} = {value}','config':{key:[value] if key=='qs' else value}}
            for key,values in (('event',('.3','.5')),('mu',('.4','.6')),('qs',('.7','.8'))) for value in values
        ]
    elif code == 'C':
        req['base']['T'] = seeds = 1000
    elif code == 'D':
        req['base'].update(T=1000,tick=1)
        req['policies'] = [*SIX,'pool_adaptive_voi'] if extended else SIX
    elif code == 'E':
        req['base']['T'] = 500
        req['policies'] = ['none',
            *(variant(f'fixed_sign_{tick}','fixed_sign',tick=tick) for tick in (1,25,100)),
            *(variant(f'pool_voi_budget_{budget}','pool_voi',budget=budget) for budget in (1,3,5))]
    else:
        req['base']['T'] = 1000 if long else 120
        req['environments'] = ['uncertain','rare_event']
        req['policies'] = [*SIX,'pool_adaptive_voi']
        seeds = 500 if extended else 100
    if pilot:
        seeds = 50 if code == 'A' else 100
    batches = []
    for envs in (environments if code == 'A' else [req['environments']]):
        request = {**req,'environments':envs}
        unit = ex.plan({**request,'seeds':1,'seed':seed})
        batch_size = min(ex.LIMIT_SESSIONS//unit['sessions'], ex.LIMIT_TURNS//unit['turns'])
        for offset in range(0,seeds,batch_size):
            batch = {**request,'seed':seed+offset,'seeds':min(batch_size,seeds-offset)}
            checked=ex.plan(batch)
            batches.append(dict(request=batch, configs=len(checked['combos']), sessions=checked['sessions'],
                                turns=checked['turns'], start_seed=str(batch['seed']),
                                end_seed=str(batch['seed']+batch['seeds']-1)))
    return dict(code=code,title=CATALOG[code],pilot=pilot,batches=batches)


if __name__ == '__main__':
    import argparse
    import json
    from pathlib import Path

    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('code',choices=CATALOG)
    parser.add_argument('--pilot',action='store_true')
    parser.add_argument('--long',action='store_true')
    parser.add_argument('--extended',action='store_true')
    parser.add_argument('--seed',type=int,default=100000)
    parser.add_argument('--workers',type=int,default=2)
    parser.add_argument('--batch',type=int,help='Emit only the editable request for this 1-indexed batch')
    parser.add_argument('--out',type=Path, help='Write UTF-8 JSON to this file')
    args=vars(parser.parse_args())
    batch=args.pop('batch')
    out=args.pop('out')
    result=preset(**args)
    if batch is not None:
        if not 1<=batch<=len(result['batches']):
            parser.error('batch index outside generated plan')
        result=result['batches'][batch-1]['request']
    result_json=json.dumps(result,ensure_ascii=False,indent=2)
    if out:
        out.write_text(result_json,encoding='utf-8')
    else:
        print(result_json)
