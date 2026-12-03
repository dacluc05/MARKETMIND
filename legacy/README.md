# Legacy snapshots — read-only
The supplied V2.1.1 UI archive includes the V1 and V2 engines and historic datasets. The exact archive and the user's 7,000-row exported study are stored without modification. `legacy_test_report.txt` is the actual current rerun of Python tests. `audit_summary.json` is derived from the supplied export. Do not replace these raw archives with V3 numbers; metrics and models differ. Unzip separately and follow the original README to run them. Browser checks and full historical rerun are outside this mathematical stage.

## Reassemble MarketMind V2.1.1

The original archive is stored as two parts for transfer. With Python 3.10 or
later, run this from the repository root to recreate the ZIP byte for byte:

```sh
python -c "from pathlib import Path; d=Path('legacy'); p=d/'MarketMind_V2.1.1_UI.zip'; p.write_bytes((d/(p.name+'.part01')).read_bytes()+(d/(p.name+'.part02')).read_bytes())"
```

Original ZIP SHA-256: `7e5f385c9fdd602a3b22361c45e34bc20ec16b73b691de6a1d29a10bf8ee7e64`.
MarketMind V3.3 runs independently of this archive.
