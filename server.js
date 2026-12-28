const http = require('http');

const PORT = process.env.PORT || 3000;

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#071813"/>
  <path d="M256 76 C165 130 124 202 124 316 L124 416 L388 416 L388 316 C388 202 347 130 256 76 Z" fill="#0E2F26" stroke="#C9A24B" stroke-width="14"/>
  <path d="M286 154 A42 42 0 1 0 286 226 A34 34 0 1 1 286 154 Z" fill="#C9A24B"/>
  <path d="M256 264 C216 242 178 244 152 262 L152 368 C184 352 222 354 256 376 C290 354 328 352 360 368 L360 262 C334 244 296 242 256 264 Z" fill="#F3EDE0" stroke="#C9A24B" stroke-width="10"/>
  <line x1="256" y1="264" x2="256" y2="376" stroke="#C9A24B" stroke-width="8"/>
</svg>`;

const MANIFEST_JSON = JSON.stringify({
  name: 'مِشكاة النور | MISHKAT AL-NOOR',
  short_name: 'مِشكاة النور',
  description: 'نورٌ يهدي .. وذِكرٌ يطمئن .. وقرآنٌ يُتلى',
  start_url: '/',
  display: 'standalone',
  background_color: '#071813',
  theme_color: '#0E2F26',
  dir: 'rtl',
  lang: 'ar',
  icons: [
    {
      src: '/icon.svg',
      sizes: 'any',
      type: 'image/svg+xml',
      purpose: 'any maskable'
    }
  ]
}, null, 2);

const SW_JS = `const CACHE_NAME = 'mishkat-al-noor-v1';
const ASSETS = ['/', '/manifest.json', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
`;

const HTML_PAGE = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>مِشكاة النور | MISHKAT AL-NOOR</title>
  <meta name="theme-color" content="#0E2F26" />
  <link rel="manifest" href="/manifest.json" />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <link rel="apple-touch-icon" href="/icon.svg" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Reem+Kufi:wght@500;700&family=Tajawal:wght@400;500;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg-deep: #071813;
      --bg-primary: #0E2F26;
      --card-bg: rgba(14, 47, 38, 0.78);
      --gold: #C9A24B;
      --ivory: #F3EDE0;
      --border: rgba(201, 162, 75, 0.28);
      --muted: rgba(243, 237, 224, 0.76);
    }
    body.light-mode {
      --bg-deep: #F3EDE0;
      --bg-primary: #E7DEC9;
      --card-bg: #FFFFFF;
      --gold: #9A7526;
      --ivory: #0E2F26;
      --border: rgba(154, 117, 38, 0.3);
      --muted: #3A544C;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Tajawal', sans-serif;
      background: radial-gradient(circle at top, var(--bg-primary), var(--bg-deep));
      color: var(--ivory);
      min-height: 100vh;
      transition: background 0.3s ease, color 0.3s ease;
    }
    #loader {
      position: fixed; inset: 0; z-index: 999;
      background: #071813;
      display: flex; flex-direction: column;
      align-items: center; justify-content: center; gap: 14px;
      transition: opacity 0.45s ease, visibility 0.45s ease;
    }
    #loader.hidden { opacity: 0; visibility: hidden; }
    #loader img { width: 76px; height: 76px; border-radius: 20px; }
    #loader span { font-family: 'Amiri', serif; color: #C9A24B; font-size: 1.5rem; }
    header {
      position: sticky; top: 0; z-index: 50;
      backdrop-filter: blur(12px);
      background: rgba(7, 24, 19, 0.88);
      border-bottom: 1px solid var(--border);
      padding: 14px 24px;
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
    }
    body.light-mode header { background: rgba(243, 237, 224, 0.92); }
    .brand { display: flex; align-items: center; gap: 12px; text-decoration: none; color: inherit; }
    .brand img { width: 42px; height: 42px; border-radius: 12px; border: 1px solid var(--border); }
    .brand h1 { font-family: 'Amiri', serif; color: var(--gold); font-size: 1.45rem; line-height: 1.1; }
    .brand small { font-family: 'Reem Kufi', sans-serif; font-size: 0.72rem; color: var(--muted); letter-spacing: 1px; }
    nav { display: flex; gap: 16px; flex-wrap: wrap; align-items: center; }
    nav a { color: var(--ivory); text-decoration: none; font-weight: 500; transition: color 0.2s; }
    nav a:hover { color: var(--gold); }
    .btn {
      background: transparent; color: var(--gold);
      border: 1px solid var(--gold); border-radius: 10px;
      padding: 8px 14px; cursor: pointer; font-family: inherit;
      transition: all 0.2s ease;
    }
    .btn:hover { background: var(--gold); color: #071813; }
    main { max-width: 1120px; margin: 0 auto; padding: 48px 20px 64px; }
    .hero {
      text-align: center; padding: 42px 20px;
      border: 1px solid var(--border); border-radius: 24px;
      background: var(--card-bg); margin-bottom: 36px;
    }
    .hero h2 { font-family: 'Amiri', serif; color: var(--gold); font-size: 2.3rem; margin-bottom: 10px; }
    .hero p { color: var(--muted); font-size: 1.1rem; }
    .grid {
      display: grid; gap: 20px;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    }
    .card {
      background: var(--card-bg); border: 1px solid var(--border);
      border-radius: 20px; padding: 26px;
      transition: transform 0.25s ease, border-color 0.25s ease;
    }
    .card:hover { transform: translateY(-4px); border-color: var(--gold); }
    .card h3 { font-family: 'Amiri', serif; color: var(--gold); font-size: 1.5rem; margin-bottom: 10px; }
    .card p { line-height: 1.9; color: var(--ivory); }
    footer {
      text-align: center; padding: 24px; color: var(--muted);
      border-top: 1px solid var(--border); font-size: 0.9rem;
    }
    @media (max-width: 640px) {
      header { flex-direction: column; }
      .hero h2 { font-size: 1.8rem; }
    }
  </style>
</head>
<body>
  <div id="loader">
    <img src="/icon.svg" alt="مِشكاة النور" />
    <span>مِشكاة النور</span>
  </div>

  <header>
    <a class="brand" href="/">
      <img src="/icon.svg" alt="رمز مِشكاة النور" />
      <div>
        <h1>مِشكاة النور</h1>
        <small>MISHKAT AL-NOOR</small>
      </div>
    </a>
    <nav>
      <a href="#quran">القرآن</a>
      <a href="#adhkar">الأذكار</a>
      <a href="#hadith">الأحاديث</a>
      <button class="btn" id="themeToggle">الوضع النهاري</button>
    </nav>
  </header>

  <main>
    <section class="hero">
      <h2>مِشكاة النور</h2>
      <p>نورٌ يهدي .. وذِكرٌ يطمئن .. وقرآنٌ يُتلى</p>
    </section>

    <section class="grid">
      <article class="card" id="quran">
        <h3>القرآن الكريم</h3>
        <p>﴿اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ مَثَلُ نُورِهِ كَمِشْكَاةٍ فِيهَا مِصْبَاحٌ﴾</p>
      </article>
      <article class="card" id="adhkar">
        <h3>الأذكار اليومية</h3>
        <p>سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ. ألا بذكر الله تطمئن القلوب.</p>
      </article>
      <article class="card" id="hadith">
        <h3>الأحاديث النبوية</h3>
        <p>قال رسول الله ﷺ: «خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ».</p>
      </article>
    </section>
  </main>

  <footer>مِشكاة النور | MISHKAT AL-NOOR</footer>

  <script>
    window.addEventListener('load', () => {
      setTimeout(() => document.getElementById('loader').classList.add('hidden'), 450);
    });
    const toggle = document.getElementById('themeToggle');
    toggle.addEventListener('click', () => {
      document.body.classList.toggle('light-mode');
      toggle.textContent = document.body.classList.contains('light-mode') ? 'الوضع الليلي' : 'الوضع النهاري';
    });
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    }
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(HTML_PAGE);
  }

  if (urlPath === '/manifest.json') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8' });
    return res.end(MANIFEST_JSON);
  }

  if (urlPath === '/sw.js') {
    res.writeHead(200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Service-Worker-Allowed': '/'
    });
    return res.end(SW_JS);
  }

  if (urlPath === '/icon.svg' || urlPath === '/favicon.ico') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
    return res.end(ICON_SVG);
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('الصفحة غير موجودة');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(\`Mishkat Al-Noor running on port \${PORT}\`);
});
