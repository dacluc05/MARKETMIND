"""Merge completed batches without altering their SQLite checkpoints."""
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import os
import sqlite3
import uuid

from . import experiment as ex


def signature(plan):
    identity = {k: plan.get(k) for k in ('model', 'version', 'code_hash', 'guards', 'phase')}
    identity['schema'] = plan.get('schema', 1)
    identity['combos'] = sorted(plan['combos'], key=lambda c: (c['environment'], c['policy']))
    return ex.dump(identity)


def ranges(seeds):
    result = []
    for seed in sorted(seeds):
        if result and result[-1][1] == seed-1:
            result[-1][1] = seed
        else:
            result.append([seed,seed])
    return result


def inspect(paths):
    if not 2 <= len(paths) <= 30 or len(set(paths)) != len(paths):
        raise ValueError('Chọn 2–30 batch khác nhau.')
    plans = []
    sources = []
    for path in paths:
        progress = ex.progress(path)
        plan = progress['plan']
        if progress['status'] != 'completed' or progress['done'] != plan['sessions']:
            raise ValueError(f'Batch {path.stem[:8]} chưa hoàn thành.')
        plans.append(plan)
        sources.append(dict(id=path.stem, seed_ranges=plan.get('seed_ranges') or
                            [[plan['seed'],plan['seed']+plan['seeds']-1]],
                            seeds=plan['seeds'], sessions=plan['sessions'], version=plan['version'],
                            schema=plan.get('schema',1), code_hash=plan['code_hash'], model=plan['model'],
                            elapsed=progress['elapsed'], workers=plan['workers'],
                            config=plan['request'], source_batches=plan.get('source_batches', [])))
    first = plans[0]
    compatible = all(signature(p)==signature(first) for p in plans[1:])
    expected = set()
    for source in sources:
        for a,b in source['seed_ranges']:
            expected.update(range(a,b+1))
    return first, {
        'compatible':compatible, 'sources':sources, 'seed_ranges':ranges(expected),
        'seeds':len(expected), 'predicted_sessions':len(expected)*len(first['combos']) if compatible else None,
        'gaps':len(ranges(expected))>1,
        'warning':None if compatible else 'Các batch khác cấu hình, pha, Engine, mã băm hoặc schema.',
    }


def merge(paths, root):
    first, preview = inspect(paths)
    if not preview['compatible']:
        raise ValueError(preview['warning'])
    if preview['predicted_sessions'] > ex.LIMIT_SESSIONS:
        raise ValueError(f'Nhóm hợp nhất vượt {ex.LIMIT_SESSIONS} phiên. Hãy tách nhóm phân tích.')
    combos = {(c['environment'],c['policy']):c for c in first['combos']}
    seeds = {s for a,b in preview['seed_ranges'] for s in range(a,b+1)}
    worker_counts = {source['workers'] for source in preview['sources']}
    merged = {**first, 'seed':min(seeds), 'seeds':len(seeds), 'seed_ranges':preview['seed_ranges'],
              'sessions':preview['predicted_sessions'],
              'turns':len(seeds)*sum(c['config']['T'] for c in combos.values()),
              'workers':worker_counts.pop() if len(worker_counts)==1 else None,
              'source_batches':preview['sources'], 'merge':True}
    result_id = uuid.uuid4().hex
    root = Path(root)
    with TemporaryDirectory(prefix='merge-',dir=root) as directory:
        temp = Path(directory)/'batch.sqlite'
        ex.create(temp,merged)
        duplicates = 0
        with closing(ex.connect(temp)) as target:
            for source,path in zip(preview['sources'],paths):
                expected = {s for a,b in source['seed_ranges'] for s in range(a,b+1)}
                with closing(sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)) as original:
                    for env,policy,seed,payload in original.execute('SELECT env,policy,seed,row FROM runs'):
                        row = json.loads(payload)
                        key = (env,policy)
                        if key not in combos or row['config_id'] != combos[key]['config_id'] or row['seed'] not in expected:
                            raise ValueError(f'Batch {path.stem[:8]} chứa cấu hình hoặc seed ngoài khai báo.')
                        if (row['environment'],row['policy'],str(row['seed'])) != (env,policy,seed):
                            raise ValueError('Dữ liệu gốc có khóa không hợp lệ.')
                        canonical = ex.dump(row)
                        cursor = target.execute('INSERT OR IGNORE INTO runs VALUES (?,?,?,?)',(env,policy,seed,canonical))
                        if not cursor.rowcount:
                            old = target.execute('SELECT row FROM runs WHERE env=? AND policy=? AND seed=?',
                                                 (env,policy,seed)).fetchone()[0]
                            if old != canonical:
                                raise ValueError(f'Có hai kết quả khác nhau cho cùng một cấu hình và seed {seed}.')
                            duplicates += 1
                target.commit()
            count = target.execute('SELECT count(*) FROM runs').fetchone()[0]
            if count != merged['sessions']:
                raise ValueError('Thiếu phiên hoặc seed trong dữ liệu gốc.')
            merged['duplicates_removed'] = duplicates
            ex.setmeta(target,'plan',merged)
            ex.setmeta(target,'status','completed')
            ex.setmeta(target,'elapsed',sum(source['elapsed'] for source in preview['sources']))
        os.replace(temp,root/(result_id+'.sqlite'))
    return {'id':result_id, 'duplicates_removed':duplicates, 'sessions':count}
