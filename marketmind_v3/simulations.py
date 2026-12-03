"""Persistent storage for explicitly run simulations and paired comparisons."""

import json
import sqlite3
import time
import uuid
from contextlib import closing
from zipfile import ZIP_DEFLATED, ZipFile


class SimulationHistory:
    def __init__(self, path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(self.connect()) as db, db:
            db.execute('''CREATE TABLE IF NOT EXISTS simulations (
                id TEXT PRIMARY KEY, created REAL NOT NULL, metadata TEXT NOT NULL,
                result TEXT NOT NULL)''')
            db.execute('CREATE INDEX IF NOT EXISTS simulations_recent ON simulations(created DESC, id DESC)')

    def connect(self):
        return sqlite3.connect(self.path, timeout=30)

    def save(self, result, scenario, elapsed=None):
        summary = result['summary']
        metadata = {
            'id': uuid.uuid4().hex,
            'created': time.time(),
            'scenario': scenario,
            'seed': str(summary['seed']),
            'turns': summary['T'],
            'policy': result['config']['policy'],
            'compare': result['baseline'] is not None,
            'elapsed': elapsed,
            'workers': 1,
            'status': 'completed',
            'version': result['version'],
            'model': result['model'],
            'schema': result.get('schema', 1),
            'code_hash': result.get('code_hash'),
        }
        result['saved_run'] = metadata
        payload = json.dumps(result, ensure_ascii=False, allow_nan=False)
        with closing(self.connect()) as db, db:
            db.execute('INSERT INTO simulations VALUES (?,?,?,?)', (
                metadata['id'], metadata['created'], json.dumps(metadata), payload))
        return payload.encode('utf-8')

    def listing(self, offset, limit):
        with closing(self.connect()) as db:
            rows = db.execute('SELECT metadata FROM simulations ORDER BY created DESC, id DESC LIMIT ? OFFSET ?',
                              (limit, offset))
            return [json.loads(row[0]) for row in rows]

    def read_entry(self, db, run_id):
        row = db.execute('SELECT metadata, result FROM simulations WHERE id=?', (run_id,)).fetchone()
        if row is None:
            raise FileNotFoundError('Không tìm thấy phiên mô phỏng đã lưu.')
        return row

    def read(self, run_id):
        with closing(self.connect()) as db:
            _, result = self.read_entry(db, run_id)
        return result.encode('utf-8')

    @staticmethod
    def export_name(run_id, metadata):
        seed = str(metadata.get('seed', ''))
        seed_label = f'-seed-{seed}' if seed.isascii() and seed.isdecimal() else ''
        return f'marketmind{seed_label}-{run_id}.json'

    def export_run(self, run_id):
        with closing(self.connect()) as db:
            metadata, result = self.read_entry(db, run_id)
        return self.export_name(run_id, json.loads(metadata)), result.encode('utf-8')

    def export_zip(self, run_ids, target):
        with closing(self.connect()) as db, ZipFile(target, 'w', ZIP_DEFLATED) as archive:
            db.execute('BEGIN')
            entries = []
            for run_id in run_ids:
                metadata, result = self.read_entry(db, run_id)
                metadata = json.loads(metadata)
                filename = self.export_name(run_id, metadata)
                archive.writestr(filename, result)
                entries.append({**metadata, 'file': filename})
            archive.writestr('manifest.json', json.dumps({
                'format_version': 1,
                'type': 'marketmind-simulation-history',
                'runs': entries,
            }, ensure_ascii=False, indent=2))
