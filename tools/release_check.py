"""Run from the game root. Check the generated build before publishing changes."""
from pathlib import Path
import argparse
import subprocess
import sys
import tempfile
import shutil
from cache import update


def run(*args):
    subprocess.run(args,check=True)


def check():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser',action='store_true',help='Also run browser checks with a local server on 8765')
    options=parser.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        tree=Path(temp)
        for asset in Path('.').iterdir():
            if asset.name=='sw.js':
                shutil.copy(asset,tree/asset.name)
            elif not asset.name.startswith('.'):
                (tree/asset.name).symlink_to(asset.resolve())
        update(tree)
        if (tree/'sw.js').read_bytes()!=Path('sw.js').read_bytes():
            raise SystemExit('Offline assets changed. Run python tools/cache.py before publishing.')
    for name in ('index.html','floor.html','build.html'):
        if '<<<<<<<' in Path(name).read_text():
            raise SystemExit('Unresolved merge in '+name)
    for suite in sorted(Path('tests').glob('*.mjs')):
        run('node',str(suite))
    if options.browser:
        for suite in ('saves','update','path','worlds','rivals','club','sets','play_guide','studio','progress','rematch','locker','controls','movement','connected_hbar','strength_links','floor_links','pommel_links','vault_links','finishes','arcade_air','arcade_apparatus','live_swing','high_bar','live_support','floor_bounds','fliprush','gesture_combos','gesture_drills','all_moves'):
            run(sys.executable,'-B','tests/'+suite+'.py')
    print('Release checks passed')


if __name__=='__main__':
    check()
