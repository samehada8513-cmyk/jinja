// 恵方神社検索アプリ — オフラインでも開けるようにするための仕組み（サービスワーカー）
// アプリを更新したら CACHE の番号を1つ上げると、古い保存分が入れ替わります。
const CACHE = 'jinja-v13';
const SHELL = [
  './',
  './index.html',
  './hougaku-jinja.html',
  './tsukaikata.html',
  './tsukaikata-1.png',
  './tsukaikata-2.png',
  './tsukaikata-3.png',
  './tsukaikata-4.png',
  './lucky.html',
  './sahou.html',
  './ujigami.html',
  './kiyaku.html',
  './privacy.html',
  './privacy-center.html',
  './menseki.html',
  './toiawase.html',
  './info.css',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('jinja-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const put = (req, res) => {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
  }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // ページ本体：まずネットから最新を取り、つながらないときは保存分を使う
  if (req.mode === 'navigate' || (url.origin === location.origin && url.pathname.endsWith('.html'))) {
    e.respondWith(
      fetch(req).then(res => put(req, res)).catch(() =>
        caches.match(req, { ignoreSearch: true })
          .then(r => r || caches.match('./hougaku-jinja.html'))
      )
    );
    return;
  }

  // 同じサイトのその他のファイル（アイコンなど）：保存分をすぐ返し、裏で更新する
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => put(req, res)).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }

  // Google Fonts：一度読み込んだ文字の形を保存して使い回す
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => put(req, res))));
  }
  // 地図の画像や周辺神社の検索は、保存せずそのままネットから取得する
});
