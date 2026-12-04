#!/bin/bash
# One-time setup. Run from the asset-library folder:  ./setup.sh
set -e
cd "$(dirname "$0")"

if ! command -v python3 >/dev/null; then
  echo "Python 3 is not installed. Install it from python.org first."; exit 1
fi
PYV=$(python3 -c 'import sys; print(sys.version_info[0]*100+sys.version_info[1])')
if [ "$PYV" -lt 310 ]; then
  echo "Python 3.10 or newer is needed (you have $(python3 --version)). Install a newer one from python.org."; exit 1
fi

echo "1/3 Creating a private Python environment (.venv)..."
python3 -m venv .venv
source .venv/bin/activate

echo "2/3 Installing libraries (takes a minute or two)..."
pip install --quiet --upgrade pip
pip install --quiet -r requirements.txt

echo "3/3 Settings..."
if [ ! -f .env ]; then cp .env.example .env; echo "Created .env (edit LIBRARY_PATHS to choose your folder)."; fi

python -c "from app import ai, config; s = ai.check(); print('Library folder(s):', [str(p) for p in config.LIBRARY_PATHS]); print('Ollama running:', s['ollama'], '| summary model:', s['llm'], '| search model:', s['embed'])"
echo ""
echo "Setup done. Start the app with:  ./start.sh"
