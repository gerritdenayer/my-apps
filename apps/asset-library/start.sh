#!/bin/bash
# Starts the Asset Library. Run from the asset-library folder:  ./start.sh
cd "$(dirname "$0")"
if [ ! -d .venv ]; then echo "Run ./setup.sh first."; exit 1; fi
source .venv/bin/activate
python -m app.server
