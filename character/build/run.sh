set -e; cd "$(dirname "$0")"
python3 -I joints.py
python3 -I build.py
npx esbuild view.js --bundle --minify --format=iife --outfile=bundle.js --log-level=warning
python3 -I make.py
