"""Check the public Pages origin against immutable bytes from a release commit."""
from concurrent.futures import ThreadPoolExecutor
import argparse
import json
import re
import subprocess
import time


def git(*args):
    return subprocess.check_output(['git', *args])


def verify(revision, url, timeout):
    sha = git('rev-parse', '--verify', revision+'^{commit}').decode().strip()
    def asset(path):
        return git('show', sha+':'+('index.html' if path == './' else path))
    files = json.loads(re.search(rb'const ASSETS = (.*);',asset('sw.js'))[1])
    files += ['sw.js','update.html']
    remaining = ['sw.js','index.html']
    all_files = False
    def matches(name):
        response = subprocess.run(['curl','-fsSL','--max-time','20',url.rstrip('/')+'/'+name],
                                  stdout=subprocess.PIPE)
        return response.returncode == 0 and response.stdout == asset(name)
    end = time.monotonic()+timeout
    with ThreadPoolExecutor(max_workers=5) as pool:
        while time.monotonic()<end:
            remaining = [name for name,ok in zip(remaining,pool.map(matches,remaining)) if not ok]
            if not remaining:
                if all_files:
                    print('Live verified',sha[:8],len(files),'paths')
                    return
                remaining = files
                all_files = True
                continue
            print('Waiting for',', '.join(remaining),flush=True)
            time.sleep(6)
    raise SystemExit('Pages still differs from '+sha[:8])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('revision', nargs='?', default='HEAD')
    parser.add_argument('--url', default='https://rodders1013.github.io/flip-stars/')
    parser.add_argument('--timeout',type=int,default=240)
    args = parser.parse_args()
    verify(args.revision,args.url,args.timeout)
