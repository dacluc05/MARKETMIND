#!/bin/sh
cd "$(dirname "$0")"
exec python3 -m marketmind_v3.server --open
