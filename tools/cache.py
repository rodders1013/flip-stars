"""Refresh the cache key from the exact assets installed by the offline game."""
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

def update(root):
    worker = Path(root) / "sw.js"
    code = worker.read_text()
    assets = json.loads(re.search(r'const ASSETS = (\[.*?\]);',code,re.S)[1])
    # Include local scripts and styles added to the generated HTML.
    files = set(assets)
    if (worker.parent / 'preview-clips.js').exists():
        files.add('preview-clips.js')
    for page in assets:
        if page.endswith('.html'):
            html = (worker.parent / page).read_text()
            files.update(re.findall(r'(?:src|href)="([\w.-]+\.(?:js|css))"', html))
    assets = sorted(files)
    code = re.sub(r'const ASSETS = \[.*?\];','const ASSETS = '+json.dumps(assets,separators=(',',':'))+';',code,flags=re.S)
    digest = sha256()
    for asset in assets:
        if asset in ('./','sw.js'): continue
        digest.update(asset.encode())
        digest.update(sha256((worker.parent / asset).read_bytes()).digest())
    key = digest.hexdigest()[:16]
    result,n = re.subn(r"const VERSION = '[^']+';",f"const VERSION = '{key}';",code)
    if n != 1: raise ValueError("Unrecognised offline worker")
    if result != worker.read_text(): worker.write_text(result)
    print("Offline cache",key)

if __name__ == "__main__":
    update(sys.argv[1] if len(sys.argv)>1 else '.')
