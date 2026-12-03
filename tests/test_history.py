import json
import tempfile
import threading
import time
import unittest
from contextlib import contextmanager
from http.server import ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zipfile import ZipFile

from marketmind_v3.server import Jobs, handler


@contextmanager
def serve(root):
    jobs = Jobs(root)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler(jobs)) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()

        def api(path, data=None, *, stream=False, attachment=False):
            request = Request(f'http://127.0.0.1:{server.server_port}{path}',
                              data=None if data is None else json.dumps(data).encode(),
                              headers={'Content-Type': 'application/json',
                                       'Accept': 'application/x-ndjson' if stream else 'application/json'})
            with urlopen(request, timeout=10) as response:
                if attachment:
                    return response.headers, response.read()
                if stream:
                    return [json.loads(line) for line in response]
                return json.load(response)

        try:
            yield api
        finally:
            jobs.stop.set()
            server.shutdown()
            worker.join()


class HistoryTests(unittest.TestCase):
    def test_export_saved_simulations_as_json_and_zip(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with serve(root) as api:
                request = {'config': {'T': 12, 'policy': 'fixed_sign'}, 'seed': 10043, 'save': True}
                plain = api('/api/visual/simulate', request)
                paired = api('/api/visual/simulate', {**request, 'compare': True})
                api('/api/visual/simulate', {**request, 'seed': 10039})
            with serve(root) as api:
                ids = [run['saved_run']['id'] for run in (paired, plain)]
                route = '/api/simulations/export?'
                headers, payload = api('/api/simulations/' + ids[0] + '/export', attachment=True)
                self.assertEqual(headers.get_filename(), f'marketmind-seed-10043-{ids[0]}.json')
                self.assertEqual(json.loads(payload), paired)
                headers, payload = api(route + urlencode({'id': ids}, doseq=True), attachment=True)
                self.assertEqual(headers.get_content_type(), 'application/zip')
                self.assertEqual(int(headers['Content-Length']), len(payload))
                with ZipFile(BytesIO(payload)) as archive:
                    manifest = json.loads(archive.read('manifest.json'))
                    self.assertEqual([entry['id'] for entry in manifest['runs']], ids)
                    filenames = [entry['file'] for entry in manifest['runs']]
                    self.assertEqual(archive.namelist(), [*filenames, 'manifest.json'])
                    self.assertEqual([json.loads(archive.read(file)) for file in filenames], [paired, plain])
                with self.assertRaises(HTTPError) as duplicate:
                    api(route + urlencode({'id': [ids[0], ids[0]]}, doseq=True))
                self.assertEqual(duplicate.exception.code, 400)
                duplicate.exception.close()
                with self.assertRaises(HTTPError) as missing:
                    api(route + urlencode({'id': [ids[0], '0'*32]}, doseq=True))
                self.assertEqual(missing.exception.code, 404)
                missing.exception.close()
                self.assertEqual(len(api('/api/simulations')), 3)

    def test_paired_simulation_progress_and_result(self):
        with tempfile.TemporaryDirectory() as directory, serve(Path(directory)) as api:
            request = {'config': {'T': 12, 'policy': 'fixed_sign'}, 'seed': 10043, 'compare': True}
            expected = api('/api/visual/simulate', request)
            events = api('/api/visual/simulate', {**request, 'save': True}, stream=True)
            progress = events[:-1]
            self.assertEqual([event['phase'] for event in progress if event.get('done') == 0],
                             ['simulation', 'analysis', 'baseline', 'baseline_analysis'])
            self.assertEqual([event['done'] for event in progress if event.get('done') == 12], [12] * 4)
            counts = [event['completed'] for event in progress]
            self.assertEqual(counts, sorted(counts))
            self.assertEqual(progress[-1], {'type': 'progress', 'phase': 'finalizing', 'completed': 48, 'total': 49})
            self.assertEqual(events[-1]['type'], 'result')
            result = events[-1]['result']
            saved = result['saved_run']
            self.assertEqual(api('/api/simulations/' + saved['id']), result)
            self.assertEqual({k: v for k, v in result.items() if k != 'saved_run'}, expected)

    def test_reopen_simulations_after_restart(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            request = {'config': {'T': 12, 'policy': 'fixed_sign'}, 'seed': 10043}
            with serve(root) as api:
                api('/api/visual/simulate', request)
                self.assertEqual(api('/api/simulations'), [])
                first = api('/api/visual/simulate', {**request, 'save': True, 'scenario': 'normal'})
                paired = api('/api/visual/simulate', {**request, 'save': True, 'compare': True})
            with serve(root) as api:
                entries = api('/api/simulations?limit=1')
                self.assertEqual(entries, [paired['saved_run']])
                self.assertTrue(entries[0]['compare'])
                self.assertEqual(entries[0]['seed'], '10043')
                self.assertEqual(api('/api/simulations?limit=1&offset=1'), [first['saved_run']])
                restored = api('/api/simulations/' + entries[0]['id'])
                self.assertEqual(restored, paired)
                self.assertEqual(len(restored['baseline']['trace']), 12)
                self.assertEqual(len(api('/api/simulations')), 2)

    def test_reopen_experiment_and_question(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            question = 'Pooling thay đổi thế nào?'
            with serve(root) as api:
                job_id = api('/api/jobs', {'base': {'T': 5}, 'seeds': 2, 'workers': 1,
                                           'policies': ['none'], 'question': question})['id']
                job_path = '/api/jobs/' + job_id
                deadline = time.monotonic() + 8
                while api(job_path)['status'] != 'completed':
                    self.assertLess(time.monotonic(), deadline)
                    time.sleep(0.05)
            with serve(root) as api:
                self.assertEqual(api('/api/jobs')[0]['question'], question)
                report = api(job_path + '/report')
                self.assertEqual(report['manifest']['question'], question)
                self.assertEqual(report['progress']['done'], 2)
                self.assertTrue(report['analysis']['complete'])


if __name__ == '__main__':
    unittest.main()
