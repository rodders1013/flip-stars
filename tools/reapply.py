"""Carry the game improvements into a newly generated release, or check for conflicts."""
import argparse
import os
from pathlib import Path
import subprocess
from cache import update

HERE=Path(__file__).resolve().parent
BASE='a03a32623d44b99dcdca78e5c60756439ba3eca0'
GAME='b5bf3a33f799b9df405891a285d62801ccdeefa1'

def changes():
    # The downloadable kit ships the same diff for use without Git history.
    patch=HERE/'game.patch'
    if patch.exists():
        return patch.read_bytes()
    return subprocess.check_output(['git','diff','--binary',BASE,GAME,'--','.',':!sw.js',':!README.md',':!tools',':!tests'],cwd=HERE.parent)

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('release',type=Path,help='Fresh build containing index.html, floor.html and sw.js')
    cli.add_argument('--check',action='store_true',help='Check only, leave the build untouched')
    opts=cli.parse_args()
    target=opts.release.resolve()
    for file in ('index.html','floor.html','sw.js'):
        if not (target/file).is_file():
            cli.error(f'{file} missing in {target}')
    patch=changes()
    def apply(*args):
        # no-index keeps the parent project's index out of a nested build
        subprocess.run(['git','apply','--no-index',*args,'-'],input=patch,cwd=target,env={**os.environ,'GIT_CEILING_DIRECTORIES':str(target.parent)},check=True)
    apply('--check')
    if opts.check:
        print('Compatible release')
        return
    apply()
    update(target)

if __name__=='__main__':
    main()
