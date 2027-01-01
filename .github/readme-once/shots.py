import base64, json, math, random, re, os, subprocess, sys, mimetypes
from datetime import datetime, timezone
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

ROOT = os.environ['ROOT']
OUT = os.environ['OUT']
FONTS = os.environ['FONTS']
EXT = 'http://ext.local'
NOW = int(datetime(2026, 12, 31, 18, 0, tzinfo=timezone.utc).timestamp() * 1000)
DAY = 86400000
random.seed(7)

CHROME = r"""
(() => {
  const D = __DATA__;
  const listeners = [];
  const area = (store) => ({
    get: async (k) => {
      if (k == null) return structuredClone(store);
      const keys = typeof k === 'string' ? [k] : Array.isArray(k) ? k : Object.keys(k);
      return structuredClone(Object.fromEntries(keys.filter((x) => x in store).map((x) => [x, store[x]])));
    },
    set: async (o) => { Object.assign(store, structuredClone(o)); },
    remove: async () => {},
    onChanged: { addListener: () => {} },
  });
  window.chrome = {
    runtime: {
      id: 'demo', getManifest: () => D.manifest, getURL: (p) => '__EXT__/' + String(p).replace(/^\//, ''),
      sendMessage: (m, cb) => { const r = m && D.replies ? D.replies[m.type] : undefined; if (cb) cb(r); return Promise.resolve(r); },
      openOptionsPage: () => {}, onMessage: { addListener: () => {} },
    },
    storage: { local: area(D.local || {}), session: area(D.session || {}), onChanged: { addListener: (f) => listeners.push(f) } },
    action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {} },
    alarms: { get: async () => D.alarm },
    tabs: { query: async () => D.tabs || [], get: async () => (D.tabs || [])[0] },
    windows: { create: async () => ({ id: 1 }), update: async () => {} },
    downloads: { search: async () => [], show: () => {} },
    i18n: { getUILanguage: () => navigator.language },
    declarativeNetRequest: { updateSessionRules: async () => {} },
    notifications: { create: () => {} },
  };
})();
"""

PALETTE = ['#7c3aed', '#0ea5e9', '#f59e0b', '#10b981', '#ef4444', '#ec4899', '#6366f1', '#14b8a6']


def art(seed):
    """Neutral placeholder picture for an item or avatar."""
    r = random.Random(seed)
    a, b = r.sample(PALETTE, 2)
    shape = [
        f'<circle cx="60" cy="60" r="30" fill="{b}"/>',
        f'<path d="M60 26 94 90H26z" fill="{b}"/>',
        f'<rect x="32" y="32" width="56" height="56" rx="12" fill="{b}" transform="rotate(18 60 60)"/>',
        f'<path d="M60 24l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" fill="{b}"/>',
    ][r.randrange(4)]
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" rx="24" fill="{a}" fill-opacity=".28"/>{shape}</svg>'


def img(seed):
    return f'http://img.local/{seed}.svg'


def font_css():
    css = ''
    for fam, pkg, weights in [('Manrope', 'manrope', (600, 700, 800)), ('Segoe UI', 'open-sans', (400, 600, 700, 800)),
                              ('Segoe UI Variable Text', 'open-sans', (400, 600, 700, 800)),
                              ('Bahnschrift', 'roboto-condensed', (400, 600, 700))]:
        for w in weights:
            for sub, rng in [('latin', 'U+0000-00FF,U+0131,U+2000-206F,U+2190-21FF,U+2212'), ('latin-ext', 'U+0100-024F,U+1E00-1EFF,U+20A0-20CF')]:
                css += f"@font-face{{font-family:'{fam}';font-weight:{w};src:url({EXT}/_fonts/{pkg}/files/{pkg}-{sub}-{w}-normal.woff2) format('woff2');unicode-range:{rng}}}\n"
    return css


def make_router(extdir, api):
    def handle(route):
        url = route.request.url
        u = urlparse(url)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        cors = {'access-control-allow-origin': EXT, 'access-control-allow-credentials': 'true'}
        if u.netloc == 'img.local':
            return route.fulfill(body=art(u.path), content_type='image/svg+xml', headers=cors)
        if u.netloc == 'ext.local':
            if u.path.startswith('/_fonts/'):
                f = FONTS + u.path[len('/_fonts'):]
            elif u.path.startswith('/_favicon'):
                return route.fulfill(body='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#6b7280" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>', content_type='image/svg+xml')
            else:
                f = os.path.join(extdir, u.path.lstrip('/'))
            if not os.path.isfile(f):
                return route.fulfill(status=404, body='')
            ctype = 'text/javascript' if f.endswith('.js') else (mimetypes.guess_type(f)[0] or 'application/octet-stream')
            body = open(f, 'rb').read()
            if f.endswith('.html'):
                body = body.replace(b'<meta charset="utf-8">', b'<meta charset="utf-8"><style>' + font_css().encode() + b'</style>', 1)
            return route.fulfill(body=body, content_type=ctype + ('; charset=utf-8' if ctype.startswith('text') else ''))
        if u.netloc == 'fonts.googleapis.com':
            return route.fulfill(body='', content_type='text/css')
        res = api(u, q)
        if res is None:
            return route.fulfill(status=404, body='', headers=cors)
        if isinstance(res, tuple):
            return route.fulfill(body=res[0], content_type=res[1], headers=cors)
        return route.fulfill(body=json.dumps(res), content_type='application/json', headers=cors)
    return handle


def open_page(browser, extdir, page_path, data, api, size, locale, scheme='dark'):
    ctx = browser.new_context(viewport={'width': size[0], 'height': size[1]}, locale=locale, color_scheme=scheme,
                              device_scale_factor=1.5, timezone_id='UTC')
    ctx.route('**/*', make_router(extdir, api))
    ctx.add_init_script(CHROME.replace('__DATA__', json.dumps(data)).replace('__EXT__', EXT))
    page = ctx.new_page()
    page.clock.set_fixed_time(datetime.fromtimestamp(NOW / 1000, timezone.utc))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(f'{EXT}/{page_path}')
    page.wait_for_timeout(1200)
    if errors:
        print('PAGE ERRORS', page_path, errors[:3], file=sys.stderr)
    return ctx, page


def snap(page, repo, name, full=False, sub='docs'):
    d = f'{OUT}/{repo}/{sub}'
    os.makedirs(d, exist_ok=True)
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(350)
    page.mouse.move(0, 0)
    page.screenshot(path=f'{d}/{name}.png', full_page=full)


def manifest(d):
    return json.load(open(f'{d}/manifest.json'))


# ---------------------------------------------------------------- SaleScope
ITEMS = [('Neon Fox Ears', 8, 9), ('Galaxy Headphones', 8, 6), ('Pixel Crown', 8, 5), ('Cloud Backpack', 46, 4),
         ('Aurora Wings', 46, 3), ('Lava Scarf', 43, 2), ('Crystal Visor', 42, 2), ('Tiny Dragon Buddy', 44, 1)]
NAMES = ['demo_alex', 'demo_mira', 'demo_kuzey', 'demo_lena', 'demo_ozan', 'demo_nova', 'demo_ada', 'demo_leo', 'demo_ruya', 'demo_max']


def salescope(browser):
    d = f'{ROOT}/salescope/extension'
    subprocess.run([sys.executable, 'scripts/make_icons.py'], cwd=f'{ROOT}/salescope', check=True)
    catalog, tx = [], []
    for i, (name, asset, rate) in enumerate(ITEMS):
        iid = 9000 + i
        price = [63, 84, 105, 70, 140, 49, 56, 91][i]
        catalog.append({'id': iid, 'itemType': 'Asset', 'assetType': asset, 'name': name, 'creatorTargetId': 1})
        for day in range(60):
            trend = 1.35 if day < 7 else 1.0 if day < 30 else 0.8
            for _ in range(int(rate * trend * random.uniform(.4, 1.3) + random.random())):
                who = random.randrange(len(NAMES))
                at = NOW - day * DAY - random.randrange(0, 17 * 3600 * 1000)
                tx.append({'created': datetime.fromtimestamp(at / 1000, timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                           'currency': {'amount': price}, 'details': {'type': 'Asset', 'id': iid},
                           'agent': {'name': NAMES[who], 'id': 500 + who}})
    tx.sort(key=lambda t: t['created'], reverse=True)

    def api(u, q):
        p = u.path
        if u.netloc == 'users.roblox.com':
            return {'id': 1, 'name': 'DemoCreator', 'displayName': 'DemoCreator'}
        if u.netloc == 'groups.roblox.com':
            return {'data': []}
        if u.netloc == 'catalog.roblox.com':
            return {'data': catalog, 'nextPageCursor': None}
        if u.netloc == 'economy.roblox.com':
            return {'data': tx, 'nextPageCursor': None}
        if u.netloc == 'thumbnails.roblox.com':
            ids = (q.get('assetIds') or q.get('userIds') or '').split(',')
            return {'data': [{'targetId': int(x), 'imageUrl': img(x)} for x in ids if x]}

    for lg, locale in [('en', 'en-US'), ('tr', 'tr-TR')]:
        data = {'manifest': manifest(d), 'local': {}, 'replies': {}}
        ctx, page = open_page(browser, d, 'popup.html', data, api, (720, 600), locale)
        page.wait_for_timeout(2500)
        snap(page, 'salescope', f'overview-{lg}')
        page.click('#list .item >> nth=1')
        page.wait_for_timeout(800)
        snap(page, 'salescope', f'item-{lg}')
        page.click('[data-a="panel"][data-v="set"]')
        snap(page, 'salescope', f'settings-{lg}')
        ctx.close()


# ---------------------------------------------------------------- Limited Hunter
def limited_hunter(browser):
    d = f'{ROOT}/limited-hunter/extension'
    base = 4200
    points = [[NOW - (89 - i) * DAY, int(base + 450 * math.sin(i / 9) + random.randint(-160, 160) + i * 4)] for i in range(90)]
    item = {'id': '1234567', 'cid': 'demo', 'limited': True, 'name': 'Demo Limited Crown', 'img': img('crown'), 'userId': 1,
            'robux': 12850, 'points': points, 'lowest': 4390, 'rap': 4520,
            'top': [{'price': 4390, 'serial': 812}, {'price': 4450, 'serial': 77}, {'price': 4499, 'serial': 1503},
                    {'price': 4650, 'serial': 240}, {'price': 4800, 'serial': 968}]}
    req = lambda i, name, status, mx, low, mode, qty, bought, spent: {
        'id': i, 'uid': i, 'name': name, 'img': img(name), 'status': status, 'maxPrice': mx, 'low': low, 'mode': mode,
        'qty': qty, 'bought': bought, 'spent': spent, 'dry': True, 'checked': NOW - 2000, 'note': None, 'err': None, 'top': []}
    reqs = {'1': req('1', 'Demo Limited Crown', 'active', 4000, 4390, 'ask', 3, 1, 3980),
            '2': req('2', 'Demo Limited Shades', 'paused', 900, 1180, 'auto', 2, 0, 0)}
    history = [{'id': '1', 'name': 'Demo Limited Crown', 'price': 3980, 'dry': True, 'time': NOW - 3600000}]

    def api(u, q):
        return None

    for lg, locale in [('en', 'en-US'), ('tr', 'tr-TR')]:
        tabs = [{'url': 'https://www.roblox.com/catalog/1234567/demo'}]
        data = {'manifest': manifest(d), 'local': {'settings': {'dryRun': True}, 'history': history}, 'session': {},
                'tabs': tabs, 'replies': {'info': item}}
        ctx, page = open_page(browser, d, 'popup.html', data, api, (392, 600), locale)
        page.fill('#price', '4200')
        page.click('[data-step="1"]')
        page.wait_for_timeout(400)
        snap(page, 'limited-hunter', f'item-{lg}', full=True)
        page.click('#many')
        page.wait_for_timeout(500)
        page.set_viewport_size({'width': 392, 'height': 520})
        snap(page, 'limited-hunter', f'confirm-request-{lg}')
        ctx.close()

        data = {'manifest': manifest(d), 'local': {'settings': {'dryRun': True}, 'history': history},
                'session': {'reqs': reqs}, 'tabs': [{'url': 'https://www.roblox.com/home'}], 'replies': {}}
        ctx, page = open_page(browser, d, 'popup.html', data, api, (392, 440), locale)
        snap(page, 'limited-hunter', f'requests-{lg}', full=True)
        page.click('nav [data-view="set"]')
        page.wait_for_timeout(400)
        snap(page, 'limited-hunter', f'settings-{lg}', full=True)
        ctx.close()

        w = {'1': dict(reqs['1'], status='waiting', rap=4520,
                       pending={'offer': {'price': 3950, 'serialNumber': 812}, 'token': 't', 'expires': NOW + 38000})}
        data = {'manifest': manifest(d), 'local': {'settings': {'dryRun': True, 'sound': False}}, 'session': {'reqs': w}, 'replies': {}}
        ctx, page = open_page(browser, d, 'confirm.html?id=1&t=t', data, api, (380, 600), locale)
        snap(page, 'limited-hunter', f'ask-window-{lg}', full=True)
        ctx.close()


# ---------------------------------------------------------------- Rolimons Auto Ad
def rolimons(browser):
    d = f'{ROOT}/rolimons-auto-ad/extension'
    names = ['Demo Crown', 'Demo Shades', 'Demo Cape', 'Demo Antlers', 'Demo Halo', 'Demo Fedora', 'Demo Horns', 'Demo Mask',
             'Demo Wings', 'Demo Sword', 'Demo Hood', 'Demo Headset', 'Demo Scarf', 'Demo Tiara', 'Demo Backpack', 'Demo Visor']
    items = {}
    for i, n in enumerate(names):
        rap = int(52000 / (i * .55 + 1)) + random.randint(0, 300)
        items[str(100 + i)] = [n, rap, int(rap * 1.12 // 100 * 100) if i % 3 else -1, int(i == 5), int(i in (0, 4)), '']
    cfg = {'enabled': True, 'interval': 30, 'playerId': 1, 'username': 'DemoTrader', 'avatar': img('trader'), 'invAt': NOW,
           'inv': [[100 + i, 2 if i == 2 else 1, 1 if i == 6 else 0] for i in (1, 2, 3, 6, 7, 9, 10, 13)],
           'offer': [101, 103], 'request': [100, 104], 'tags': ['upgrade']}
    news = [
        {'id': 'a', 'type': 'deals', 'asset': 108, 'title': 'Cheap listing: Demo Wings', 'text': '18% below RAP', 'ts': NOW - 4 * 60000, 'read': False},
        {'id': 'b', 'type': 'newItems', 'asset': 111, 'title': 'Became limited: Demo Headset', 'text': 'Now in the limited list', 'ts': NOW - 3 * 3600000, 'read': False},
    ]
    local = {'cfg': cfg, 'itemsV2': {'t': NOW, 'data': items}, 'thumbs': {k: img(k) for k in items}, 'news': news,
             'status': {'ok': True, 'text': 'Ad posted.', 'time': NOW - 7 * 60000}}

    def api(u, q):
        m = re.search(r'tradetag(\w+?)-420', u.path)
        if m:
            label = m.group(1).capitalize()
            c = PALETTE[sum(map(ord, label)) % len(PALETTE)]
            return (f'<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420" viewBox="0 0 420 420"><rect width="420" height="420" rx="80" fill="{c}"/><text x="210" y="238" font-family="sans-serif" font-size="{76 if len(label) < 8 else 62}" font-weight="700" fill="#fff" text-anchor="middle">{label}</text></svg>', 'image/svg+xml')

    data = {'manifest': manifest(d), 'local': local, 'alarm': {'scheduledTime': NOW + 23 * 60000 + 14000}, 'replies': {}}
    ctx, page = open_page(browser, d, 'popup.html', data, api, (680, 580), 'en-US', 'light')
    snap(page, 'rolimons-auto-ad', 'offer')
    page.click('[data-tab="find"]')
    snap(page, 'rolimons-auto-ad', 'request')
    page.click('#gear')
    snap(page, 'rolimons-auto-ad', 'settings')
    page.click('#panel-set [data-close]')
    page.click('#bell')
    snap(page, 'rolimons-auto-ad', 'announcements')
    ctx.close()


# ---------------------------------------------------------------- Video Yakala
def video_yakala(browser):
    d = f'{ROOT}/video-yakala'
    shots = '.github/screenshots'
    os.makedirs(f'{d}/icons', exist_ok=True)
    for name, b64 in json.load(open(f'{d}/tools/icons.json')).items():
        if name.endswith('.png'):
            open(f'{d}/icons/{name}', 'wb').write(base64.b64decode(b64))
    master = '#EXTM3U\n' + ''.join(
        f'#EXT-X-STREAM-INF:BANDWIDTH={bw},RESOLUTION={res}\nv{h}.m3u8\n'
        for bw, res, h in [(4800000, '1920x1080', 1080), (2500000, '1280x720', 720), (1100000, '854x480', 480)])
    media = '#EXTM3U\n#EXT-X-TARGETDURATION:6\n' + '#EXTINF:6.0,\ns.ts\n' * 92 + '#EXT-X-ENDLIST\n'

    def api(u, q):
        if u.path.endswith('master.m3u8'):
            return (master, 'application/vnd.apple.mpegurl')
        if u.path.endswith('.m3u8'):
            return (media, 'application/vnd.apple.mpegurl')

    scenery = 'http://img.local/scenery.svg'
    url = 'https://media.example.com/talk/master.m3u8'
    item = {'id': 'v1', 'kind': 'hls', 'url': url, 'headers': {}, 'title': 'Sample video: A walk along the coast',
            'pageUrl': 'https://example.com/watch', 'mime': 'application/vnd.apple.mpegurl', 'size': 0}
    base = {'tab:1': [item], 'thumb:1': {'url': scenery}}
    job = {'id': 'j1', 'tabId': 1, 'itemUrls': [url], 'state': 'running', 'created': NOW, 'done': 58, 'total': 92,
           'bytes': 228000000, 'elapsed': 41, 'speed': 5600000, 'name': 'Sample video (1080p)', 'kind': 'hls'}
    common = {'manifest': manifest(d), 'local': {'settings': {'theme': 'dark'}},
              'tabs': [{'id': 1, 'url': 'https://example.com/watch'}], 'replies': {}}
    for name, session in [('found', base), ('downloading', dict(base, **{'job:j1': job}))]:
        ctx, page = open_page(browser, d, 'popup.html', dict(common, session=session), api, (440, 300), 'en-US')
        snap(page, 'video-yakala', name, full=True, sub=shots)
        ctx.close()
    ctx, page = open_page(browser, d, 'options.html', dict(common, session={}), api, (900, 900), 'en-US')
    snap(page, 'video-yakala', 'settings', full=True, sub=shots)
    ctx.close()


with sync_playwright() as p:
    browser = p.chromium.launch()
    {'salescope': salescope, 'limited-hunter': limited_hunter, 'rolimons-auto-ad': rolimons,
     'video-yakala': video_yakala}[sys.argv[1]](browser)
    browser.close()
