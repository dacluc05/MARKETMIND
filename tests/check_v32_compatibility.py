"""Verify that the UI release uses the unchanged V3.1 backend and research data."""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path
from urllib.request import Request, urlopen


def api(base, path, payload=None):
    request = Request(
        base.rstrip('/') + path,
        data=json.dumps(payload).encode('utf8') if payload is not None else None,
        headers={'Content-Type': 'application/json'},
    )
    with urlopen(request, timeout=10) as response:
        return json.load(response)


def digest(path):
    return sha256(path.read_bytes()).digest()


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('v31', type=Path, help='V3.1 project root')
    parser.add_argument('--old-url', default='http://127.0.0.1:8771')
    parser.add_argument('--new-url', default='http://127.0.0.1:8772')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    sources = list((root / 'marketmind_v3').glob('*.py'))
    for folder in ('results', 'configs', 'verification', 'marketmind_v3/static/classic'):
        sources.extend(p for p in (root / folder).rglob('*') if p.is_file() and
                       '__pycache__' not in p.parts and 'jobs' not in p.parts and p.suffix != '.pyc')
    for path in sources:
        relative = path.relative_to(root)
        assert digest(args.v31 / relative) == digest(path), relative
    print(f'Byte-identical files across backend, research data, configs, verification and classic UI: {len(sources)}')

    cases = [
        {'config': {'T': 34, 'event': '1/10', 'mu': '1/5', 'qs': ['3/5'], 'policy': 'none'},
         'seed': 10039, 'compare': False},
        {'config': {'T': 24, 'event': '.35', 'mu': '.65', 'qs': ['.55'], 'rho': '.5',
                    'cap': 2, 'policy': 'pool_voi', 'budget': 2},
         'seed': 10001, 'compare': True},
        {'config': {'T': 24, 'event': '.35', 'mu': '.65', 'qs': ['.55'], 'rho': '.5',
                    'cap': 2, 'policy': 'pool_voi', 'budget': 2},
         'seed': 10003, 'compare': True},
        {'config': {'T': 5, 'event': 0}, 'seed': 4, 'compare': True},
    ]
    for payload in cases:
        old = api(args.old_url, '/api/visual/simulate', payload)
        new = api(args.new_url, '/api/visual/simulate', payload)
        assert old == new, payload
    assert api(args.old_url, '/api/example') == api(args.new_url, '/api/example')
    assert api(args.old_url, '/api/visual/version') == api(args.new_url, '/api/visual/version')
    print('4 visual API comparisons identical, including all traces and paired baselines.')
    print('Bundled holdout report and Engine identity identical.')


if __name__ == '__main__':
    main()

