"""Compare local builds in Chromium. Timings include frame scheduling, not display scanout."""
import argparse
import json
from statistics import median
import shutil
from playwright.sync_api import sync_playwright

# Wait two animation callbacks so the game has a chance to draw between them.
launch = """async selector => {
    const start = performance.now();
    document.querySelector(selector).click();
    const setup = performance.now() - start;
    if (!document.querySelector('#play.ready')) throw Error('Game failed to start');
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    return [setup, performance.now() - start];
}"""
intervals = """async () => {
    const times = [];
    for (let i=0; i<=36; i++) times.push(await new Promise(requestAnimationFrame));
    return times.slice(1).map((t,i) => t-times[i]);
}"""


def sample(browser, url):
    errors = []
    page = browser.new_page(viewport={'width':800, 'height':600}, service_workers='block')
    page.on('pageerror', lambda error: errors.append(str(error)))
    try:
        page.goto(url, wait_until='domcontentloaded')
        page.wait_for_selector('#homeGym canvas')
        home = page.evaluate('performance.now()')
        page.evaluate("document.querySelector('#playBtn').click()")
        page.wait_for_function('window.__shell.ensureFrame().contentWindow.__game?.embed')
        frame = page.locator('#frameBox iframe').element_handle().content_frame()
        setup, launch_time = page.evaluate(launch, '#goBtn')
        frames = frame.evaluate(intervals)
        restarts = []
        for _ in range(3):
            frame.evaluate("document.querySelector('#menuBtn').click()")
            page.wait_for_selector('#pause.on')
            restarts.append(page.evaluate(launch, '#restart'))
        if errors:
            raise RuntimeError(errors)
        return dict(home_canvas=home, setup=setup, launch=launch_time,
                    restart_setup=median(r[0] for r in restarts),
                    restart=median(r[1] for r in restarts),
                    frame_interval=median(frames), slow_frame=sorted(frames)[-2])
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('urls', nargs='+', help='Local game root URLs')
    parser.add_argument('--runs', type=int, default=3)
    args = parser.parse_args()
    if args.runs < 1:
        parser.error('Supply at least one run')
    results = {url: [] for url in args.urls}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                     args=['--enable-unsafe-swiftshader'])
        for i in range(args.runs):
            for url in args.urls[::1 if i % 2 == 0 else -1]:
                result = sample(browser, url)
                results[url].append(result)
                print(url, i + 1, json.dumps({k:round(v,1) for k,v in result.items()}), flush=True)
        browser.close()
    for url, rows in results.items():
        print(url, 'median ms', {k:round(median(r[k] for r in rows),1) for k in rows[0]})
