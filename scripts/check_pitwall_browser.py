"""Offline browser regression checks. Requires Playwright and installed Chrome.
Run: .venv/bin/python scripts/check_pitwall_browser.py
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless=True)
            page = browser.new_page(viewport={'width': 1400, 'height': 1000})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/components/pitwall_canvas/index.html')
            data = {
                'board': [{'driver_number': n, 'name_acronym': f'T{n}', 'position': n, 'team_colour': '3671C6', 'best_lap_duration': 83+n/10} for n in range(1, 23)],
                'track': [{'X': 0, 'Y': 0}, {'X': 100, 'Y': 200}, {'X': 200, 'Y': 0}],
                'points': [{'driver_number': 1, 'x': 100, 'y': 200}],
                'comparison': [1, 2],
            }
            def update():
                page.evaluate('(data)=>window.postMessage({type:"streamlit:render",args:{data}},"*")', data)
                page.wait_for_timeout(80)
            def box():
                return page.locator('#w-timing').bounding_box()
            def drag(selector, dx, dy):
                r = page.locator(selector).bounding_box()
                x, y = r['x']+10, r['y']+10
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.move(x+dx, y+dy, steps=12)
                page.mouse.up()
                page.wait_for_timeout(80)
            update()
            assert page.locator('.widget').count() == 6
            drag('#w-timing .head', 60, 45)
            assert box()['y'] > 80
            drag('#w-timing .resize', 50, 40)
            assert box()['height'] > 500
            y=box()['y']
            page.locator('#w-timing .head').focus()
            page.keyboard.press('ArrowDown')
            assert abs(box()['y']-y-5)<1
            page.keyboard.press('ArrowUp')
            custom = box()
            svg=page.locator('[data-map]').bounding_box()
            panel=page.locator('#w-map .content').bounding_box()
            assert svg['y']+svg['height']<=panel['y']+panel['height']+1, 'Map clipped by controls'
            page.locator('#w-map').evaluate('(e)=>e.style.zIndex=100')
            page.locator('[data-map]').hover()
            page.mouse.wheel(0, -300)
            page.wait_for_timeout(80)
            zoom = page.locator('[data-map]').get_attribute('viewBox')
            assert zoom != '0 0 1000 1000'
            page.locator('#w-timing .content').evaluate('(e)=>e.scrollTop=120')
            data['board'][0]['best_lap_duration'] = 82.5
            update()
            assert page.locator('#w-timing .content').evaluate('(e)=>e.scrollTop') == 120
            assert page.locator('[data-map]').get_attribute('viewBox') == zoom
            assert abs(box()['y']-custom['y']) < 1
            page.locator('[data-fit-map]').click()
            assert page.locator('[data-map]').get_attribute('viewBox') == '0 0 1000 1000'
            page.locator('#lock').click()
            drag('#w-timing .head', 25, 30)
            assert abs(box()['y']-custom['y']) < 1
            page.reload()
            update()
            assert page.locator('#lock').inner_text() == 'Unlock layout'
            assert abs(box()['y']-custom['y']) < 1
            for width in [390, 280, 768, 1400]:
                page.set_viewport_size({'width': width, 'height': 900})
                page.wait_for_timeout(150)
                boxes = page.locator('.widget').evaluate_all('(els)=>els.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})')
                assert all(b['x'] >= -.1 and b['x']+b['w'] <= width+.1 for b in boxes), boxes
                if width < 750:
                    assert all(boxes[i]['y']+boxes[i]['h'] <= boxes[i+1]['y'] for i in range(5)), boxes
            assert abs(box()['y']-custom['y']) < 1, 'Desktop layout lost after mobile switch'
            data['messages'] = [{'Message': '<img src=x onerror="throw Error(123)">'}]
            data['points'] = [{'x': None, 'y': 0}, {'x': 'invalid', 'y': 3}]
            update()
            assert page.locator('#w-control img').count() == 0
            assert page.locator('[data-map] circle').count() == 0
            assert not errors, errors
            page.locator('#reset').click()
            page.screenshot(path='/tmp/pitwall-audit-desktop.png', full_page=True)
            browser.close()
            print('PASS: drag/resize, keyboard movement, fitted map, locking, persisted layout, refresh/scroll/zoom stability, responsive bounds and stacking, escaping, missing positions')
    finally:
        server.shutdown()
        server.server_close()

if __name__ == '__main__':
    main()
