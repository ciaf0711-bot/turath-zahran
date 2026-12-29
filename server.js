const http = require('http');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_USER = process.env.ADMIN_USER || 'turki_owner';
const ADMIN_PASS = process.env.ADMIN_PASS || 'ChangeMe!2026';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const HADITH_API_BASE = process.env.HADITH_API_BASE || 'https://hdith.com/api/v1';
const OWNER_EMAIL = process.env.OWNER_EMAIL || 'ciaf0.711@gmail.com';
const OWNER_CONTACT_EMAIL = process.env.OWNER_CONTACT_EMAIL || 'mshkatnwr5@gmail.com';
const TIKTOK_URL = process.env.TIKTOK_URL || 'https://www.tiktok.com/@misk.091?_r=1&_t=ZS-9CcI0Np7uL6';

const state = {
  announcements: [
    {
      id: 'ann-1',
      title: 'ختمة رمضان والورد اليومي',
      text: 'شاركنا ورد التلاوة والأذكار اليومية عبر منصة مِشكاة النور.',
      active: true
    }
  ],
  favoritesByOwner: {
    guest: []
  }
};

function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const out = {};
  const header = req.headers.cookie || '';
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > -1) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  });
  return out;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function fetchJsonWithTimeout(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#071813"/>
  <path d="M256 76 C165 130 124 202 124 316 L124 416 L388 416 L388 316 C388 202 347 130 256 76 Z" fill="#0E2F26" stroke="#C9A24B" stroke-width="14"/>
  <path d="M286 154 A42 42 0 1 0 286 226 A34 34 0 1 1 286 154 Z" fill="#C9A24B"/>
  <path d="M256 264 C216 242 178 244 152 262 L152 368 C184 352 222 354 256 376 C290 354 328 352 360 368 L360 262 C334 244 296 242 256 264 Z" fill="#F3EDE0" stroke="#C9A24B" stroke-width="10"/>
</svg>`;

function buildHtmlPage() {
  const safeEmail = escapeHtml(OWNER_EMAIL);
  const safeContactEmail = escapeHtml(OWNER_CONTACT_EMAIL);
  const safeTiktok = escapeHtml(TIKTOK_URL);

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>مِشكاة النور | MISHKAT AL-NOOR</title>
  <meta name="theme-color" content="#0E2F26" />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Reem+Kufi:wght@500;700&family=Tajawal:wght@400;500;700&display=swap" rel="stylesheet" />
  <style>
    :root { --bg:#071813; --panel:#0E2F26; --card:rgba(14,47,38,.78); --header-bg:rgba(7,24,19,.9); --item-bg:rgba(7,24,19,.55); --gold:#C9A24B; --ivory:#F3EDE0; --muted:rgba(243,237,224,.78); --border:rgba(201,162,75,.28); }
    body.light-mode { --bg:#F3EDE0; --panel:#E5DCC7; --card:rgba(255,255,255,.92); --header-bg:rgba(243,237,224,.95); --item-bg:rgba(231,222,201,.7); --gold:#8F6A1E; --ivory:#0E2F26; --muted:#334E46; --border:rgba(143,106,30,.32); }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:'Tajawal',sans-serif; background:radial-gradient(circle at top,var(--panel),var(--bg)); color:var(--ivory); min-height:100vh; }
    .banner { background:rgba(201,162,75,.14); border-bottom:1px solid var(--border); padding:10px 18px; text-align:center; color:var(--gold); font-weight:700; }
    .reminder-toast { max-width:1120px; margin:16px auto 0; padding:16px 20px; border-radius:18px; border:1px solid var(--gold); background:linear-gradient(135deg, rgba(14,47,38,.96), rgba(7,24,19,.98)); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; }
    .reminder-toast strong { font-family:'Amiri',serif; font-size:1.35rem; color:var(--gold); }
    .reminder-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
    header { display:flex; flex-wrap:wrap; gap:12px; align-items:center; justify-content:space-between; padding:14px 22px; background:var(--header-bg); border-bottom:1px solid var(--border); position:sticky; top:0; z-index:20; }
    .brand { display:flex; gap:10px; align-items:center; }
    .brand img { width:40px; height:40px; border-radius:10px; border:1px solid var(--border); }
    .brand h1 { font-family:'Amiri',serif; color:var(--gold); font-size:1.35rem; }
    .tabs { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
    button, input, select { font-family:inherit; border-radius:10px; border:1px solid var(--border); padding:9px 12px; background:var(--bg); color:var(--ivory); }
    button { cursor:pointer; color:var(--gold); border-color:var(--gold); }
    button.active, button:hover { background:var(--gold); color:#071813; }
    main { max-width:1120px; margin:0 auto; padding:24px 18px 40px; display:grid; gap:20px; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:18px; padding:20px; }
    .card h2, .card h3 { font-family:'Amiri',serif; color:var(--gold); margin-bottom:12px; }
    .row { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:12px; }
    .badge { display:inline-block; padding:4px 10px; border-radius:999px; background:rgba(201,162,75,.18); color:var(--gold); font-size:.85rem; }
    .list { display:grid; gap:10px; max-height:520px; overflow:auto; }
    .item { padding:14px; border-radius:12px; background:var(--item-bg); border:1px solid var(--border); line-height:1.9; display:grid; gap:8px; }
    .prayer-grid { display:grid; gap:12px; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); }
    .prayer-slot { padding:14px; border-radius:14px; background:var(--item-bg); border:1px solid var(--border); text-align:center; }
    .prayer-slot strong { font-family:'Amiri',serif; font-size:1.5rem; color:var(--gold); display:block; }
    .hidden { display:none; }
    footer { max-width:1120px; margin:0 auto 44px; padding:26px 22px; background:var(--card); border:1px solid var(--border); border-radius:22px; display:grid; gap:12px; }
  </style>
</head>
<body>
  <div id="announcementsBar" class="banner">مرحباً بك في منصة مِشكاة النور</div>

  <div id="adhkarReminder" class="reminder-toast hidden" role="status">
    <div>
      <strong id="reminderTitle">تذكير الأذكار</strong>
      <p id="reminderText" style="color:var(--muted);margin-top:4px;"></p>
    </div>
    <div class="reminder-actions">
      <button id="goToAdhkarBtn" type="button" style="font-weight:700;">انقلني لها 🌷</button>
      <button id="previewMorningBtn" type="button">معاينة 6 ص</button>
      <button id="previewEveningBtn" type="button">معاينة 4 م</button>
      <button id="hideReminderBtn" type="button">إخفاء</button>
    </div>
  </div>

  <header>
    <div class="brand">
      <img src="/icon.svg" alt="مِشكاة النور" />
      <div>
        <h1>مِشكاة النور</h1>
        <span id="roleBadge" class="badge">تصفح حر — بدون حساب</span>
      </div>
    </div>
    <div class="tabs">
      <button class="active" data-tab="quran">القرآن الكريم</button>
      <button data-tab="hadith">موسوعة الأحاديث</button>
      <button data-tab="adhkar">الأذكار والتسبيح</button>
      <button data-tab="prayers">مواقيت الصلاة</button>
      <button data-tab="favorites">المفضلة</button>
      <button id="adminTabBtn" class="hidden" data-tab="admin">الإدارة والإعلانات</button>
      <button id="themeBtn" type="button">الوضع النهاري</button>
      <button id="authBtn" type="button">دخول المالك</button>
    </div>
  </header>

  <main>
    <section id="tab-quran" class="card">
      <h2>المصحف الشريف</h2>
      <div class="row">
        <select id="surahSelect"><option value="1">1. الفاتحة</option></select>
        <button id="loadSurahBtn" type="button">عرض السورة</button>
      </div>
      <div id="quranList" class="list"><div class="item">جاري تحميل السورة...</div></div>
    </section>

    <section id="tab-hadith" class="card hidden">
      <h2>موسوعة الأحاديث</h2>
      <div class="row">
        <select id="bookSelect"><option value="">كل الكتب</option></select>
        <input id="narratorInput" placeholder="اسم الراوي..." />
        <input id="hadithQuery" placeholder="كلمة في الحديث..." style="flex:1;min-width:200px;" />
        <button id="hadithSearchBtn" type="button">بحث</button>
      </div>
      <div id="hadithList" class="list"><div class="item">ابحث باسم كتاب أو راوٍ أو كلمة.</div></div>
    </section>

    <section id="tab-adhkar" class="card hidden">
      <h2>الأذكار والتسبيح</h2>
      <div class="list">
        <div id="morningAdhkar" class="item"><strong>أذكار الصباح:</strong><span>أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ.</span></div>
        <div id="eveningAdhkar" class="item"><strong>أذكار المساء:</strong><span>أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ.</span></div>
      </div>
    </section>

    <section id="tab-prayers" class="card hidden">
      <h2>مواقيت الصلاة</h2>
      <div class="row">
        <select id="prayerCity">
          <option value="Makkah|Saudi Arabia">مكة المكرمة</option>
          <option value="Jeddah|Saudi Arabia">جدة</option>
          <option value="Riyadh|Saudi Arabia">الرياض</option>
          <option value="Madinah|Saudi Arabia">المدينة المنورة</option>
        </select>
        <button id="loadPrayersBtn" type="button">تحديث المواقيت</button>
      </div>
      <div id="prayerGrid" class="prayer-grid"></div>
    </section>

    <section id="tab-favorites" class="card hidden">
      <h2>المفضلة</h2>
      <div id="favoritesList" class="list"></div>
    </section>

    <section id="tab-admin" class="card hidden">
      <h2>الإدارة والإعلانات</h2>
      <div id="adminControls" class="hidden">
        <div class="row">
          <input id="annTitle" placeholder="عنوان الإعلان" />
          <input id="annText" placeholder="نص الإعلان" style="flex:1;min-width:200px" />
          <button id="addAnnBtn" type="button">نشر إعلان</button>
        </div>
        <div id="adminAnnList" class="list"></div>
      </div>
    </section>
  </main>

  <footer>
    <p>تطوير: تركي سعود الزهراني | <a href="mailto:${safeEmail}">${safeEmail}</a> | <a href="mailto:${safeContactEmail}">${safeContactEmail}</a></p>
    <p><a href="${safeTiktok}" target="_blank" rel="noopener noreferrer">${safeTiktok}</a></p>
  </footer>

  <dialog id="loginDialog" style="margin:auto;padding:22px;border-radius:16px;background:#0E2F26;color:#F3EDE0;border:1px solid #C9A24B;">
    <h3 style="font-family:Amiri,serif;color:#C9A24B;margin-bottom:12px;">دخول المالك</h3>
    <div style="display:grid;gap:10px;min-width:250px;">
      <input id="loginUser" placeholder="اسم المستخدم" />
      <input id="loginPass" type="password" placeholder="كلمة المرور" />
      <div class="row" style="margin:0;">
        <button id="submitLogin" type="button">دخول</button>
        <button id="closeLogin" type="button">إغلاق</button>
      </div>
    </div>
  </dialog>

  <script>
    let currentUser = null, lastHadiths = [], favorites = [], activeReminderTarget = 'morningAdhkar';
    const reminderBox = document.getElementById('adhkarReminder');

    function showReminder(mode) {
      if (mode === 'morning') {
        activeReminderTarget = 'morningAdhkar';
        document.getElementById('reminderTitle').textContent = 'تذكير الأذكار — لا تفرّط بها';
        document.getElementById('reminderText').textContent = 'حان وقت أذكار الصباح.';
      } else if (mode === 'evening') {
        activeReminderTarget = 'eveningAdhkar';
        document.getElementById('reminderTitle').textContent = 'لا تفرّط بأذكارك المسائية';
        document.getElementById('reminderText').textContent = 'دخل وقت المساء، لا تفوّت أذكارك.';
      } else {
        reminderBox.classList.add('hidden');
        return;
      }
      reminderBox.classList.remove('hidden');
    }

    const hour = new Date().getHours();
    if (hour >= 6 && hour < 12) showReminder('morning');
    else if (hour >= 16 && hour <= 23) showReminder('evening');

    document.getElementById('goToAdhkarBtn').addEventListener('click', () => {
      switchTab('adhkar');
      document.getElementById(activeReminderTarget).scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    document.getElementById('previewMorningBtn').addEventListener('click', () => showReminder('morning'));
    document.getElementById('previewEveningBtn').addEventListener('click', () => showReminder('evening'));
    document.getElementById('hideReminderBtn').addEventListener('click', () => reminderBox.classList.add('hidden'));

    const themeBtn = document.getElementById('themeBtn');
    function applyTheme(mode) {
      const isLight = mode === 'light';
      document.body.classList.toggle('light-mode', isLight);
      themeBtn.textContent = isLight ? 'الوضع الليلي' : 'الوضع النهاري';
      localStorage.setItem('mishkat_theme', mode);
    }
    applyTheme(localStorage.getItem('mishkat_theme') === 'light' ? 'light' : 'dark');
    themeBtn.addEventListener('click', () => applyTheme(document.body.classList.contains('light-mode') ? 'dark' : 'light'));

    function switchTab(tab) {
      document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
      document.querySelectorAll('main section[id^="tab-"]').forEach(s => s.classList.add('hidden'));
      document.getElementById('tab-' + tab).classList.remove('hidden');
      if (tab === 'prayers') loadPrayers();
      if (tab === 'favorites') loadFavorites();
    }
    document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

    async function safeFetch(url, ms = 5000) {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), ms);
      try {
        const r = await fetch(url, { signal: ctrl.signal });
        if (!r.ok) throw new Error(r.status);
        return await r.json();
      } finally { clearTimeout(t); }
    }

    async function loadPrayers() {
      const [city, country] = document.getElementById('prayerCity').value.split('|');
      try {
        const j = await safeFetch(\`https://api.aladhan.com/v1/timingsByCity?city=\${encodeURIComponent(city)}&country=\${encodeURIComponent(country)}&method=4\`);
        const t = j.data.timings;
        document.getElementById('prayerGrid').innerHTML = [['الفجر',t.Fajr],['الشروق',t.Sunrise],['الظهر',t.Dhuhr],['العصر',t.Asr],['المغرب',t.Maghrib],['العشاء',t.Isha]]
          .map(([l,v]) => \`<div class="prayer-slot"><span>\${l}</span><strong>\${v}</strong></div>\`).join('');
      } catch {
        document.getElementById('prayerGrid').innerHTML = '<div class="prayer-slot">تعذر تحميل المواقيت</div>';
      }
    }
    document.getElementById('loadPrayersBtn').addEventListener('click', loadPrayers);

    async function initQuran() {
      try {
        const j = await safeFetch('https://api.alquran.cloud/v1/surah');
        document.getElementById('surahSelect').innerHTML = j.data.map(s => \`<option value="\${s.number}">\${s.number}. \${s.name}</option>\`).join('');
        loadSurah(1);
      } catch {
        document.getElementById('quranList').innerHTML = '<div class="item">تعذر الوصول لمصدر القرآن مؤقتًا، جرّب التحديث.</div>';
      }
    }
    async function loadSurah(num) {
      try {
        const j = await safeFetch(\`https://api.alquran.cloud/v1/surah/\${num}/quran-uthmani\`);
        document.getElementById('quranList').innerHTML = j.data.ayahs.map(a => \`<div class="item"><strong>(\${a.numberInSurah})</strong> \${a.text}</div>\`).join('');
      } catch {
        document.getElementById('quranList').innerHTML = '<div class="item">تعذر تحميل السورة.</div>';
      }
    }
    document.getElementById('loadSurahBtn').addEventListener('click', () => loadSurah(document.getElementById('surahSelect').value));

    async function loadAnnouncements() {
      try {
        const list = await safeFetch('/api/announcements');
        const active = list.filter(a => a.active);
        if (active.length) document.getElementById('announcementsBar').textContent = active.map(a => '📢 ' + a.title + ': ' + a.text).join('  |  ');
        document.getElementById('adminAnnList').innerHTML = list.map(a => \`<div class="item"><strong>\${a.title}</strong> — \${a.text}</div>\`).join('');
      } catch {}
    }

    async function loadFavorites() {
      try {
        const j = await safeFetch('/api/favorites');
        favorites = j.items || [];
        document.getElementById('favoritesList').innerHTML = favorites.length
          ? favorites.map(h => \`<div class="item">\${h.text}</div>\`).join('')
          : '<div class="item">لا توجد عناصر محفوظة.</div>';
      } catch {}
    }

    document.getElementById('hadithSearchBtn').addEventListener('click', async () => {
      const q = document.getElementById('hadithQuery').value.trim();
      const narrator = document.getElementById('narratorInput').value.trim();
      const params = new URLSearchParams({ q, narrator });
      try {
        const j = await safeFetch('/api/hadith/search?' + params.toString());
        lastHadiths = j.items || [];
        document.getElementById('hadithList').innerHTML = lastHadiths.length
          ? lastHadiths.map(h => \`<div class="item">\${h.text}</div>\`).join('')
          : '<div class="item">لا توجد نتائج.</div>';
      } catch {
        document.getElementById('hadithList').innerHTML = '<div class="item">تعذر البحث حاليًا.</div>';
      }
    });

    const dialog = document.getElementById('loginDialog');
    document.getElementById('authBtn').addEventListener('click', async () => {
      if (currentUser) {
        await fetch('/api/auth/logout', { method: 'POST' });
        currentUser = null;
        document.getElementById('roleBadge').textContent = 'تصفح حر — بدون حساب';
        document.getElementById('adminControls').classList.add('hidden');
        document.getElementById('adminTabBtn').classList.add('hidden');
        document.getElementById('authBtn').textContent = 'دخول المالك';
      } else dialog.showModal();
    });
    document.getElementById('closeLogin').addEventListener('click', () => dialog.close());
    document.getElementById('submitLogin').addEventListener('click', async () => {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: document.getElementById('loginUser').value.trim(),
          password: document.getElementById('loginPass').value
        })
      });
      if (r.ok) {
        dialog.close();
        const me = await safeFetch('/api/me');
        currentUser = me.user;
        document.getElementById('roleBadge').textContent = 'رتبة: ' + currentUser.label;
        document.getElementById('adminControls').classList.remove('hidden');
        document.getElementById('adminTabBtn').classList.remove('hidden');
        document.getElementById('authBtn').textContent = 'خروج';
      }
    });

    document.getElementById('addAnnBtn').addEventListener('click', async () => {
      const title = document.getElementById('annTitle').value.trim();
      const text = document.getElementById('annText').value.trim();
      if (!title || !text) return;
      const r = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, text })
      });
      if (r.ok) {
        document.getElementById('annTitle').value = '';
        document.getElementById('annText').value = '';
        loadAnnouncements();
      }
    });

    loadAnnouncements();
    initQuran();
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const urlPath = parsedUrl.pathname;
  const cookies = parseCookies(req);
  const session = verifyToken(cookies.mishkat_session);
  const favBucket = session ? `user:${session.username}` : 'guest';
  if (!state.favoritesByOwner[favBucket]) state.favoritesByOwner[favBucket] = [];

  if (req.method === 'GET' && urlPath === '/health') return sendJson(res, 200, { status: 'ok' });
  if (req.method === 'GET' && (urlPath === '/' || urlPath === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(buildHtmlPage());
  }
  if (req.method === 'GET' && urlPath === '/icon.svg') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
    return res.end(ICON_SVG);
  }
  if (req.method === 'GET' && urlPath === '/api/me') return sendJson(res, 200, { user: session || null });

  if (req.method === 'POST' && urlPath === '/api/auth/login') {
    try {
      const { username, password } = await readBody(req);
      if (username === ADMIN_USER && password === ADMIN_PASS) {
        const token = signToken({ username: ADMIN_USER, role: 'owner', label: 'المشرف العام', exp: Date.now() + 604800000 });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': `mishkat_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/` });
        return res.end(JSON.stringify({ ok: true }));
      }
      return sendJson(res, 401, { error: 'Invalid credentials' });
    } catch { return sendJson(res, 400, { error: 'Bad request' }); }
  }

  if (req.method === 'POST' && urlPath === '/api/auth/logout') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': 'mishkat_session=; HttpOnly; Max-Age=0; Path=/' });
    return res.end(JSON.stringify({ ok: true }));
  }

  if (req.method === 'GET' && urlPath === '/api/announcements') return sendJson(res, 200, state.announcements);
  if (req.method === 'POST' && urlPath === '/api/announcements') {
    if (!session || session.role !== 'owner') return sendJson(res, 403, { error: 'Forbidden' });
    const { title, text } = await readBody(req);
    if (!title || !text) return sendJson(res, 400, { error: 'Missing fields' });
    const item = { id: 'ann-' + Date.now(), title: String(title), text: String(text), active: true };
    state.announcements.unshift(item);
    return sendJson(res, 201, item);
  }

  if (req.method === 'GET' && urlPath === '/api/hadith/search') {
    const q = (parsedUrl.searchParams.get('q') || 'الإيمان').trim();
    const narrator = (parsedUrl.searchParams.get('narrator') || '').trim();
    try {
      const data = await fetchJsonWithTimeout(`${HADITH_API_BASE}/hadiths/search?q=${encodeURIComponent(q)}&per_page=20`);
      const rawItems = Array.isArray(data?.data) ? data.data : [];
      let items = rawItems.map((h, idx) => ({ id: h.id ?? `h-${idx}`, text: h.text || h.matn || h.hadith || '', narrator: h.narrator || '' }));
      if (narrator) items = items.filter((i) => (i.narrator || '').includes(narrator) || (i.text || '').includes(narrator));
      return sendJson(res, 200, { items });
    } catch { return sendJson(res, 502, { items: [] }); }
  }

  if (req.method === 'GET' && urlPath === '/api/favorites') return sendJson(res, 200, { items: state.favoritesByOwner[favBucket] });

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('الصفحة غير موجودة');
});

server.listen(PORT, '0.0.0.0', () => console.log(`Mishkat Al-Noor running on port ${PORT}`));
