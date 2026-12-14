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
    for name in 'gear.css gear.js gym.css gym.js hub.css hub.js icons.js journey.js mastery.css mastery.js'.split():
        if name not in assets and (worker.parent / name).is_file():
            assets.append(name)
    code = re.sub(r'const ASSETS = \[.*?\];','const ASSETS = '+json.dumps(assets,separators=(',',':'))+';',code,flags=re.S)
    digest = sha256()
    for asset in sorted(assets):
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
