const http = require('http');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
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

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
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
    :root {
      --bg:#071813;
      --panel:#0E2F26;
      --card:rgba(14,47,38,.78);
      --header-bg:rgba(7,24,19,.9);
      --item-bg:rgba(7,24,19,.55);
      --gold:#C9A24B;
      --ivory:#F3EDE0;
      --muted:rgba(243,237,224,.78);
      --border:rgba(201,162,75,.28);
    }
    body.light-mode {
      --bg:#F3EDE0;
      --panel:#E5DCC7;
      --card:rgba(255,255,255,.92);
      --header-bg:rgba(243,237,224,.95);
      --item-bg:rgba(231,222,201,.7);
      --gold:#8F6A1E;
      --ivory:#0E2F26;
      --muted:#334E46;
      --border:rgba(143,106,30,.32);
    }
    * { box-sizing:border-box; margin:0; padding:0; }
    body {
      font-family:'Tajawal',sans-serif;
      background:radial-gradient(circle at top,var(--panel),var(--bg));
      color:var(--ivory);
      min-height:100vh;
      transition:background .25s ease,color .25s ease;
    }
    .banner {
      background:rgba(201,162,75,.14);
      border-bottom:1px solid var(--border);
      padding:10px 18px;
      text-align:center;
      color:var(--gold);
      font-weight:700;
    }
    .reminder-toast {
      max-width:1120px; margin:16px auto 0; padding:16px 20px;
      border-radius:18px; border:1px solid var(--gold);
      background:linear-gradient(135deg, rgba(14,47,38,.96), rgba(7,24,19,.98));
      display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px;
      box-shadow:0 12px 30px rgba(0,0,0,.25);
    }
    body.light-mode .reminder-toast {
      background:linear-gradient(135deg, #FFFDF7, #EFE5CF);
    }
    .reminder-toast strong { font-family:'Amiri',serif; font-size:1.35rem; color:var(--gold); }
    .reminder-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
    header {
      display:flex; flex-wrap:wrap; gap:12px; align-items:center; justify-content:space-between;
      padding:14px 22px; background:var(--header-bg); border-bottom:1px solid var(--border);
      position:sticky; top:0; z-index:20; backdrop-filter:blur(10px);
    }
    .brand { display:flex; gap:10px; align-items:center; }
    .brand img { width:40px; height:40px; border-radius:10px; border:1px solid var(--border); }
    .brand h1 { font-family:'Amiri',serif; color:var(--gold); font-size:1.35rem; }
    .tabs { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
    button, input, select {
      font-family:inherit; border-radius:10px; border:1px solid var(--border);
      padding:9px 12px; background:var(--bg); color:var(--ivory);
    }
    button { cursor:pointer; color:var(--gold); border-color:var(--gold); transition:all .2s ease; }
    button.active, button:hover { background:var(--gold); color:#071813; }
    main { max-width:1120px; margin:0 auto; padding:24px 18px 40px; display:grid; gap:20px; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:18px; padding:20px; }
    .card h2, .card h3 { font-family:'Amiri',serif; color:var(--gold); margin-bottom:12px; }
    .daily-card {
      display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:14px;
      border-right:4px solid var(--gold);
    }
    .row { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:12px; }
    .badge { display:inline-block; padding:4px 10px; border-radius:999px; background:rgba(201,162,75,.18); color:var(--gold); font-size:.85rem; }
    .list { display:grid; gap:10px; max-height:520px; overflow:auto; }
    .item { padding:14px; border-radius:12px; background:var(--item-bg); border:1px solid var(--border); line-height:1.9; display:grid; gap:8px; }
    .meta { display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between; font-size:.88rem; color:var(--muted); }
    .tasbih-box {
      display:grid; gap:14px; text-align:center; padding:22px;
      border-radius:16px; background:var(--item-bg); border:1px solid var(--border);
      margin-bottom:16px;
    }
    .tasbih-count { font-family:'Amiri',serif; font-size:3rem; color:var(--gold); line-height:1.1; }
    .tasbih-actions { display:flex; flex-wrap:wrap; justify-content:center; gap:10px; }
    .prayer-grid { display:grid; gap:12px; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); }
    .prayer-slot { padding:14px; border-radius:14px; background:var(--item-bg); border:1px solid var(--border); text-align:center; }
    .prayer-slot span { display:block; color:var(--muted); font-size:.9rem; }
    .prayer-slot strong { font-family:'Amiri',serif; font-size:1.5rem; color:var(--gold); }
    .accounts-prompt {
      display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px;
      padding:16px 20px; border-radius:16px; border:1px dashed var(--gold); background:rgba(201,162,75,.08);
    }
    .hidden { display:none; }
    footer {
      max-width:1120px; margin:0 auto 44px; padding:26px 22px;
      background:var(--card); border:1px solid var(--border); border-radius:22px;
      display:grid; gap:16px; line-height:1.95;
      opacity:0; transform:translateY(24px);
      transition:opacity .65s ease, transform .65s ease;
    }
    footer.revealed { opacity:1; transform:translateY(0); }
    .footer-grid { display:grid; gap:16px; grid-template-columns:repeat(auto-fit,minmax(250px,1fr)); }
    .footer-box h3 { font-family:'Amiri',serif; color:var(--gold); font-size:1.3rem; margin-bottom:6px; }
    .footer-box p, .footer-box a { color:var(--muted); text-decoration:none; word-break:break-word; }
    .footer-box a:hover { color:var(--gold); text-decoration:underline; }
    .footer-notes { padding-top:14px; border-top:1px solid var(--border); color:var(--muted); font-size:.95rem; display:grid; gap:6px; }
  </style>
</head>
<body>
  <div id="announcementsBar" class="banner">جاري تحميل الإعلانات...</div>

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
    <section class="card daily-card">
      <div>
        <span class="badge">إشراقة اليوم</span>
        <h3 id="dailyQuoteTitle" style="margin-top:6px;">نورٌ يهدي .. وذِكرٌ يطمئن</h3>
        <p id="dailyQuoteText" style="line-height:1.9;">﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾ — سورة الرعد.</p>
      </div>
      <div class="row" style="margin:0;">
        <button id="nextQuoteBtn" type="button">إشراقة أخرى</button>
        <button id="copyQuoteBtn" type="button">نسخ للفائدة</button>
      </div>
    </section>

    <section id="tab-quran" class="card">
      <h2>المصحف الشريف</h2>
      <div class="row">
        <select id="surahSelect"></select>
        <button id="loadSurahBtn" type="button">عرض السورة</button>
      </div>
      <div id="quranList" class="list"></div>
    </section>

    <section id="tab-hadith" class="card hidden">
      <h2>موسوعة الأحاديث (بحث بالكتب والرواة)</h2>
      <div class="row">
        <select id="bookSelect" style="min-width:210px;">
          <option value="">كل الكتب</option>
        </select>
        <input id="narratorInput" placeholder="اسم الراوي أو إسناد..." style="min-width:180px;" />
        <input id="hadithQuery" placeholder="كلمة أو عبارة في الحديث..." style="flex:1;min-width:220px;" />
        <button id="hadithSearchBtn" type="button">بحث</button>
      </div>
      <div id="hadithList" class="list">
        <div class="item">اختر كتابًا أو اكتب كلمة/راويًا ثم اضغط بحث.</div>
      </div>
    </section>

    <section id="tab-adhkar" class="card hidden">
      <h2>عداد التسبيح التفاعلي والأذكار</h2>
      <div class="tasbih-box">
        <div class="row" style="justify-content:center;margin:0;">
          <select id="tasbihPhrase">
            <option value="subhanallah">سُبْحَانَ اللَّهِ</option>
            <option value="alhamdulillah">الْحَمْدُ لِلَّهِ</option>
            <option value="allahuakbar">اللَّهُ أَكْبَرُ</option>
            <option value="istighfar">أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ</option>
            <option value="salawat">اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ</option>
          </select>
          <select id="tasbihTarget">
            <option value="33">الهدف: 33</option>
            <option value="100">الهدف: 100</option>
            <option value="1000">الهدف: 1000</option>
          </select>
        </div>
        <div class="tasbih-count" id="tasbihCount">0</div>
        <div class="meta" style="justify-content:center;">
          <span id="tasbihProgress">0 / 33</span>
        </div>
        <div class="tasbih-actions">
          <button id="tasbihIncBtn" type="button" style="padding:12px 26px;font-weight:700;">سبّح (+1)</button>
          <button id="tasbihResetBtn" type="button">تصفير العداد</button>
        </div>
      </div>

      <div class="list">
        <div id="morningAdhkar" class="item">
          <strong>أذكار الصباح:</strong>
          <span>أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ.</span>
        </div>
        <div id="eveningAdhkar" class="item">
          <strong>أذكار المساء:</strong>
          <span>أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ.</span>
        </div>
        <div class="item">
          <strong>سيد الاستغفار:</strong>
          <span>اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ.</span>
        </div>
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
      <div id="prayerGrid" class="prayer-grid">
        <div class="prayer-slot"><span>جاري التحميل...</span><strong>--:--</strong></div>
      </div>
    </section>

    <section id="tab-favorites" class="card hidden">
      <h2>الأحاديث المحفوظة في المفضلة</h2>
      <div id="favoritesList" class="list"></div>
    </section>

    <section id="tab-admin" class="card hidden">
      <h2>لوحة رتبة المالك وإدارة الإعلانات</h2>
      <div id="adminControls" class="hidden">
        <div class="row">
          <input id="annTitle" placeholder="عنوان الإعلان" />
          <input id="annText" placeholder="نص الإعلان" style="flex:1;min-width:220px" />
          <button id="addAnnBtn" type="button">نشر إعلان</button>
        </div>
        <div id="adminAnnList" class="list"></div>
      </div>
    </section>

    <div class="accounts-prompt" id="accountsPrompt">
      <div>
        <strong>تصفح بدون حسابات حاليًا:</strong> هل تبون نضيف حسابات للأعضاء لحفظ المفضلة والختمات في السحابة مستقبلًا؟
      </div>
      <button id="dismissPromptBtn" type="button">تمام، لاحقًا</button>
    </div>
  </main>

  <footer id="siteFooter">
    <div class="footer-grid">
      <div class="footer-box">
        <h3>الحقوق والمطور</h3>
        <p>تم إنشاء وتطوير منصة <strong>مِشكاة النور | MISHKAT AL-NOOR</strong> بواسطة: تركي سعود الزهراني.</p>
        <p>البريد الإلكتروني الرسمي: <a href="mailto:${safeEmail}">${safeEmail}</a></p>
        <p>للتواصل المباشر مع المالك: <a href="mailto:${safeContactEmail}">${safeContactEmail}</a></p>
      </div>
      <div class="footer-box">
        <h3>حساب المنصة على تيك توك</h3>
        <p>تابع المقاطع والفوائد والرسائل الدعوية عبر: <a href="${safeTiktok}" target="_blank" rel="noopener noreferrer">${safeTiktok}</a></p>
      </div>
    </div>
    <div class="footer-notes">
      <p><strong>كلمة ورسالة إضافية:</strong> «نورٌ يهدي .. وذِكرٌ يطمئن .. وقرآنٌ يُتلى». نسأل الله أن يجعل هذا العمل خالصًا لوجهه الكريم، وأن ينفع به كل قارئ ومستمع.</p>
      <p><strong>تنبيه علمي وحقوقي:</strong> جميع حقوق الهوية البصرية والتصميم والواجهة محفوظة لمؤسس المنصة، ويُرجى تحرّي الدقة ومراجعة العلماء الموثوقين في المسائل الفقهية والتخريج.</p>
    </div>
  </footer>

  <dialog id="loginDialog" style="margin:auto;padding:22px;border-radius:16px;background:#0E2F26;color:#F3EDE0;border:1px solid #C9A24B;">
    <h3 style="font-family:Amiri,serif;color:#C9A24B;margin-bottom:12px;">دخول المالك (اختياري)</h3>
    <div style="display:grid;gap:10px;min-width:260px;">
      <input id="loginUser" placeholder="اسم المستخدم" />
      <input id="loginPass" type="password" placeholder="كلمة المرور" />
      <div class="row" style="margin:0;">
        <button id="submitLogin" type="button">دخول</button>
        <button id="closeLogin" type="button">إغلاق</button>
      </div>
    </div>
  </dialog>

  <script>
    let currentUser = null;
    let lastHadiths = [];
    let favorites = [];
    let activeReminderTarget = 'morningAdhkar';

    const quotes = [
      { title: 'طمأنينة الذكر', text: '﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾ — سورة الرعد.' },
      { title: 'فضل تعلم القرآن', text: 'قال رسول الله ﷺ: «خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ» — رواه البخاري.' },
      { title: 'الاستغفار والفرج', text: '﴿فَقُلْتُ اسْتَغْفِرُوا رَبَّكُمْ إِنَّهُ كَانَ غَفَّارًا﴾ — سورة نوح.' }
    ];
    let quoteIdx = 0;
    function renderQuote() {
      const q = quotes[quoteIdx % quotes.length];
      document.getElementById('dailyQuoteTitle').textContent = q.title;
      document.getElementById('dailyQuoteText').textContent = q.text;
    }
    document.getElementById('nextQuoteBtn').addEventListener('click', () => { quoteIdx++; renderQuote(); });
    document.getElementById('copyQuoteBtn').addEventListener('click', async () => {
      const text = document.getElementById('dailyQuoteText').textContent;
      try { await navigator.clipboard.writeText(text); } catch {}
    });

    const reminderBox = document.getElementById('adhkarReminder');
    function showReminder(mode) {
      if (mode === 'morning') {
        activeReminderTarget = 'morningAdhkar';
        document.getElementById('reminderTitle').textContent = 'تذكير الأذكار — لا تفرّط بها';
        document.getElementById('reminderText').textContent = 'حان وقت أذكار الصباح، اجعلها بداية يومك وطمأنينتك.';
      } else if (mode === 'evening') {
        activeReminderTarget = 'eveningAdhkar';
        document.getElementById('reminderTitle').textContent = 'لا تفرّط بأذكارك المسائية';
        document.getElementById('reminderText').textContent = 'دخل وقت المساء، لا تفوّت أذكار المساء وحفظك.';
      } else {
        reminderBox.classList.add('hidden');
        return;
      }
      reminderBox.classList.remove('hidden');
    }

    function evaluateTimeReminder() {
      const hour = new Date().getHours();
      if (hour >= 6 && hour < 12) return showReminder('morning');
      if (hour >= 16 && hour <= 23) return showReminder('evening');
      showReminder(null);
    }
    evaluateTimeReminder();

    document.getElementById('goToAdhkarBtn').addEventListener('click', () => {
      switchTab('adhkar');
      const target = document.getElementById(activeReminderTarget) || document.getElementById('tab-adhkar');
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    document.getElementById('previewMorningBtn').addEventListener('click', () => showReminder('morning'));
    document.getElementById('previewEveningBtn').addEventListener('click', () => showReminder('evening'));
    document.getElementById('hideReminderBtn').addEventListener('click', () => reminderBox.classList.add('hidden'));

    const promptBox = document.getElementById('accountsPrompt');
    if (localStorage.getItem('mishkat_accounts_prompt_dismissed') === '1') promptBox.classList.add('hidden');
    document.getElementById('dismissPromptBtn').addEventListener('click', () => {
      localStorage.setItem('mishkat_accounts_prompt_dismissed', '1');
      promptBox.classList.add('hidden');
    });

    const footerEl = document.getElementById('siteFooter');
    if ('IntersectionObserver' in window && footerEl) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            footerEl.classList.add('revealed');
            observer.disconnect();
          }
        });
      }, { threshold: 0.08 });
      observer.observe(footerEl);
    } else if (footerEl) {
      footerEl.classList.add('revealed');
    }

    const themeBtn = document.getElementById('themeBtn');
    function applyTheme(mode) {
      const isLight = mode === 'light';
      document.body.classList.toggle('light-mode', isLight);
      themeBtn.textContent = isLight ? 'الوضع الليلي' : 'الوضع النهاري';
      localStorage.setItem('mishkat_theme', mode);
    }
    applyTheme(localStorage.getItem('mishkat_theme') === 'light' ? 'light' : 'dark');
    themeBtn.addEventListener('click', () => {
      const next = document.body.classList.contains('light-mode') ? 'dark' : 'light';
      applyTheme(next);
    });

    const tasbihPhrase = document.getElementById('tasbihPhrase');
    const tasbihTarget = document.getElementById('tasbihTarget');
    const tasbihCountEl = document.getElementById('tasbihCount');
    const tasbihProgressEl = document.getElementById('tasbihProgress');
    const tasbihState = JSON.parse(localStorage.getItem('mishkat_tasbih') || '{}');
    function renderTasbih() {
      const key = tasbihPhrase.value;
      const target = Number(tasbihTarget.value) || 33;
      const count = Number(tasbihState[key] || 0);
      tasbihCountEl.textContent = String(count);
      tasbihProgressEl.textContent = count + ' / ' + target;
    }
    tasbihPhrase.addEventListener('change', renderTasbih);
    tasbihTarget.addEventListener('change', renderTasbih);
    document.getElementById('tasbihIncBtn').addEventListener('click', () => {
      const key = tasbihPhrase.value;
      tasbihState[key] = (Number(tasbihState[key]) || 0) + 1;
      localStorage.setItem('mishkat_tasbih', JSON.stringify(tasbihState));
      renderTasbih();
    });
    document.getElementById('tasbihResetBtn').addEventListener('click', () => {
      const key = tasbihPhrase.value;
      tasbihState[key] = 0;
      localStorage.setItem('mishkat_tasbih', JSON.stringify(tasbihState));
      renderTasbih();
    });
    renderTasbih();

    function switchTab(tabName) {
      document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
      document.querySelectorAll('main section[id^="tab-"]').forEach(s => s.classList.add('hidden'));
      document.getElementById('tab-' + tabName).classList.remove('hidden');
      if (tabName === 'favorites') loadFavorites();
      if (tabName === 'prayers') loadPrayers();
    }
    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    async function loadPrayers() {
      const [city, country] = document.getElementById('prayerCity').value.split('|');
      const grid = document.getElementById('prayerGrid');
      try {
        const res = await fetch(\`https://api.aladhan.com/v1/timingsByCity?city=\${encodeURIComponent(city)}&country=\${encodeURIComponent(country)}&method=4\`);
        const json = await res.json();
        const t = json.data.timings;
        const slots = [
          ['الفجر', t.Fajr], ['الشروق', t.Sunrise], ['الظهر', t.Dhuhr],
          ['العصر', t.Asr], ['المغرب', t.Maghrib], ['العشاء', t.Isha]
        ];
        grid.innerHTML = slots.map(([label, time]) => \`<div class="prayer-slot"><span>\${label}</span><strong>\${time}</strong></div>\`).join('');
      } catch {
        grid.innerHTML = '<div class="prayer-slot"><span>تعذر تحميل المواقيت</span><strong>--:--</strong></div>';
      }
    }
    document.getElementById('loadPrayersBtn').addEventListener('click', loadPrayers);

    async function refreshSession() {
      const res = await fetch('/api/me');
      const data = await res.json();
      currentUser = data.user;
      const badge = document.getElementById('roleBadge');
      const controls = document.getElementById('adminControls');
      const adminTabBtn = document.getElementById('adminTabBtn');
      const authBtn = document.getElementById('authBtn');
      if (currentUser && currentUser.role === 'owner') {
        badge.textContent = 'رتبة: ' + currentUser.label;
        controls.classList.remove('hidden');
        adminTabBtn.classList.remove('hidden');
        authBtn.textContent = 'خروج';
      } else {
        badge.textContent = 'تصفح حر — بدون حساب';
        controls.classList.add('hidden');
        adminTabBtn.classList.add('hidden');
        authBtn.textContent = 'دخول المالك';
        if (!document.getElementById('tab-admin').classList.contains('hidden')) switchTab('quran');
      }
    }

    async function loadAnnouncements() {
      const res = await fetch('/api/announcements');
      const list = await res.json();
      const bar = document.getElementById('announcementsBar');
      const active = list.filter(a => a.active);
      bar.textContent = active.length ? active.map(a => '📢 ' + a.title + ': ' + a.text).join('  |  ') : 'مرحباً بك في منصة مِشكاة النور';

      const adminList = document.getElementById('adminAnnList');
      adminList.innerHTML = list.map(a => \`
        <div class="item" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <div><strong>\${a.title}</strong> — \${a.text}</div>
          <button type="button" onclick="deleteAnn('\${a.id}')">حذف</button>
        </div>
      \`).join('');
    }
    window.deleteAnn = async (id) => {
      await fetch('/api/announcements/' + encodeURIComponent(id), { method: 'DELETE' });
      loadAnnouncements();
    };
    document.getElementById('addAnnBtn').addEventListener('click', async () => {
      const title = document.getElementById('annTitle').value.trim();
      const text = document.getElementById('annText').value.trim();
      if (!title || !text) return;
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, text })
      });
      if (res.ok) {
        document.getElementById('annTitle').value = '';
        document.getElementById('annText').value = '';
        loadAnnouncements();
      }
    });

    const dialog = document.getElementById('loginDialog');
    document.getElementById('authBtn').addEventListener('click', async () => {
      if (currentUser) {
        await fetch('/api/auth/logout', { method: 'POST' });
        await refreshSession();
        await loadFavorites();
      } else {
        dialog.showModal();
      }
    });
    document.getElementById('closeLogin').addEventListener('click', () => dialog.close());
    document.getElementById('submitLogin').addEventListener('click', async () => {
      const username = document.getElementById('loginUser').value.trim();
      const password = document.getElementById('loginPass').value;
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (res.ok) {
        dialog.close();
        await refreshSession();
        await loadAnnouncements();
        await loadFavorites();
        switchTab('admin');
      } else {
        alert('بيانات الدخول غير صحيحة');
      }
    });

    async function initQuran() {
      const sel = document.getElementById('surahSelect');
      try {
        const res = await fetch('https://api.alquran.cloud/v1/surah');
        const json = await res.json();
        sel.innerHTML = json.data.map(s => \`<option value="\${s.number}">\${s.number}. \${s.name}</option>\`).join('');
        loadSurah(1);
      } catch {
        sel.innerHTML = '<option value="1">1. الفاتحة</option>';
        document.getElementById('quranList').innerHTML = '<div class="item">تعذر الاتصال بمصدر القرآن حاليًا.</div>';
      }
    }
    async function loadSurah(num) {
      const box = document.getElementById('quranList');
      box.innerHTML = '<div class="item">جاري تحميل السورة...</div>';
      try {
        const res = await fetch(\`https://api.alquran.cloud/v1/surah/\${num}/quran-uthmani\`);
        const json = await res.json();
        box.innerHTML = json.data.ayahs.map(a => \`<div class="item"><strong>(\${a.numberInSurah})</strong> \${a.text}</div>\`).join('');
      } catch {
        box.innerHTML = '<div class="item">تعذر تحميل الآيات الآن.</div>';
      }
    }
    document.getElementById('loadSurahBtn').addEventListener('click', () => loadSurah(document.getElementById('surahSelect').value));

    async function initHadithBooks() {
      const sel = document.getElementById('bookSelect');
      try {
        const res = await fetch('/api/hadith/books');
        const json = await res.json();
        const books = Array.isArray(json.books) ? json.books : [];
        sel.innerHTML = '<option value="">كل الكتب</option>' + books.map(b =>
          \`<option value="\${b.id}">\${b.name || b.title || ('كتاب #' + b.id)}</option>\`
        ).join('');
      } catch {}
    }
    function renderHadiths(items) {
      const box = document.getElementById('hadithList');
      if (!items.length) {
        box.innerHTML = '<div class="item">لا توجد نتائج مطابقة.</div>';
        return;
      }
      box.innerHTML = items.map(h => {
        const isFav = favorites.some(f => String(f.id) === String(h.id));
        return \`
          <div class="item">
            <div>\${h.text}</div>
            <div class="meta">
              <span>الكتاب: \${h.book || 'غير محدد'} | الراوي: \${h.narrator || 'غير مذكور'}</span>
              <button type="button" onclick="toggleFavorite('\${encodeURIComponent(h.id)}')">\${isFav ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}</button>
            </div>
          </div>
        \`;
      }).join('');
    }
    async function searchHadiths() {
      const bookId = document.getElementById('bookSelect').value;
      const narrator = document.getElementById('narratorInput').value.trim();
      const q = document.getElementById('hadithQuery').value.trim();
      const box = document.getElementById('hadithList');
      box.innerHTML = '<div class="item">جاري البحث في مصدر الأحاديث...</div>';
      const params = new URLSearchParams();
      if (bookId) params.set('book_id', bookId);
      if (narrator) params.set('narrator', narrator);
      if (q) params.set('q', q);
      try {
        const res = await fetch('/api/hadith/search?' + params.toString());
        const json = await res.json();
        lastHadiths = Array.isArray(json.items) ? json.items : [];
        renderHadiths(lastHadiths);
      } catch {
        box.innerHTML = '<div class="item">تعذر الوصول إلى مصدر الأحاديث الخارجي حاليًا.</div>';
      }
    }
    document.getElementById('hadithSearchBtn').addEventListener('click', searchHadiths);

    async function loadFavorites() {
      const localKey = 'mishkat_favs_' + (currentUser ? currentUser.username : 'guest');
      let list = [];
      try {
        const res = await fetch('/api/favorites');
        const json = await res.json();
        list = Array.isArray(json.items) ? json.items : [];
      } catch {
        list = JSON.parse(localStorage.getItem(localKey) || '[]');
      }
      favorites = list;
      localStorage.setItem(localKey, JSON.stringify(favorites));
      const box = document.getElementById('favoritesList');
      if (!favorites.length) {
        box.innerHTML = '<div class="item">لا توجد أحاديث محفوظة في المفضلة بعد.</div>';
        return;
      }
      box.innerHTML = favorites.map(h => \`
        <div class="item">
          <div>\${h.text}</div>
          <div class="meta">
            <span>الكتاب: \${h.book || 'غير محدد'} | الراوي: \${h.narrator || 'غير مذكور'}</span>
            <button type="button" onclick="toggleFavorite('\${encodeURIComponent(h.id)}')">حذف</button>
          </div>
        </div>
      \`).join('');
    }
    window.toggleFavorite = async (encodedId) => {
      const id = decodeURIComponent(encodedId);
      const exists = favorites.some(f => String(f.id) === String(id));
      if (exists) {
        await fetch('/api/favorites/' + encodeURIComponent(id), { method: 'DELETE' });
      } else {
        const item = lastHadiths.find(h => String(h.id) === String(id));
        if (!item) return;
        await fetch('/api/favorites', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item)
        });
      }
      await loadFavorites();
      if (lastHadiths.length) renderHadiths(lastHadiths);
    };

    refreshSession().then(() => loadFavorites());
    loadAnnouncements();
    initQuran();
    initHadithBooks();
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

  if (req.method === 'GET' && (urlPath === '/' || urlPath === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(buildHtmlPage());
  }

  if (req.method === 'GET' && urlPath === '/icon.svg') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
    return res.end(ICON_SVG);
  }

  if (req.method === 'GET' && urlPath === '/api/me') {
    return sendJson(res, 200, { user: session || null });
  }

  if (req.method === 'POST' && urlPath === '/api/auth/login') {
    try {
      const { username, password } = await readBody(req);
      if (username === ADMIN_USER && password === ADMIN_PASS) {
        const token = signToken({
          username: ADMIN_USER,
          role: 'owner',
          label: 'المشرف العام — رتبة مخصصة',
          exp: Date.now() + 1000 * 60 * 60 * 24 * 7
        });
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Set-Cookie': `mishkat_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/`
        });
        return res.end(JSON.stringify({ ok: true }));
      }
      return sendJson(res, 401, { error: 'Invalid credentials' });
    } catch {
      return sendJson(res, 400, { error: 'Bad request' });
    }
  }

  if (req.method === 'POST' && urlPath === '/api/auth/logout') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Set-Cookie': 'mishkat_session=; HttpOnly; Max-Age=0; Path=/'
    });
    return res.end(JSON.stringify({ ok: true }));
  }

  if (req.method === 'GET' && urlPath === '/api/announcements') {
    return sendJson(res, 200, state.announcements);
  }

  if (req.method === 'POST' && urlPath === '/api/announcements') {
    if (!session || session.role !== 'owner') return sendJson(res, 403, { error: 'Forbidden' });
    try {
      const { title, text } = await readBody(req);
      if (!title || !text) return sendJson(res, 400, { error: 'Missing fields' });
      const item = { id: 'ann-' + Date.now(), title: String(title), text: String(text), active: true };
      state.announcements.unshift(item);
      return sendJson(res, 201, item);
    } catch {
      return sendJson(res, 400, { error: 'Bad request' });
    }
  }

  if (req.method === 'DELETE' && urlPath.startsWith('/api/announcements/')) {
    if (!session || session.role !== 'owner') return sendJson(res, 403, { error: 'Forbidden' });
    const id = decodeURIComponent(urlPath.replace('/api/announcements/', ''));
    state.announcements = state.announcements.filter((a) => a.id !== id);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'GET' && urlPath === '/api/hadith/books') {
    try {
      const data = await fetchJsonWithTimeout(`${HADITH_API_BASE}/books`);
      const books = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
      return sendJson(res, 200, { books });
    } catch (err) {
      return sendJson(res, 502, { error: 'Failed to load books', details: err.message });
    }
  }

  if (req.method === 'GET' && urlPath === '/api/hadith/search') {
    const q = (parsedUrl.searchParams.get('q') || '').trim();
    const narrator = (parsedUrl.searchParams.get('narrator') || '').trim();
    const bookId = (parsedUrl.searchParams.get('book_id') || '').trim();
    const queryTerm = q || narrator || 'الإيمان';

    const upstreamParams = new URLSearchParams({ q: queryTerm, per_page: '20' });
    if (bookId) upstreamParams.set('book_id', bookId);

    try {
      const data = await fetchJsonWithTimeout(`${HADITH_API_BASE}/hadiths/search?${upstreamParams.toString()}`);
      const rawItems = Array.isArray(data?.data) ? data.data : [];
      let items = rawItems.map((h, idx) => ({
        id: h.id ?? `h-${idx}`,
        text: h.text || h.matn || h.hadith || '',
        book: h.book?.name || h.book_name || (bookId ? `كتاب #${bookId}` : 'موسوعة الحديث'),
        narrator: h.narrator || h.chains?.[0]?.narrator || h.sanad || ''
      }));

      if (narrator) {
        const needle = narrator.toLowerCase();
        items = items.filter((item) =>
          (item.narrator || '').toLowerCase().includes(needle) ||
          (item.text || '').toLowerCase().includes(needle)
        );
      }
      return sendJson(res, 200, { items });
    } catch (err) {
      return sendJson(res, 502, { error: 'Hadith search failed', details: err.message });
    }
  }

  if (req.method === 'GET' && urlPath === '/api/favorites') {
    return sendJson(res, 200, { items: state.favoritesByOwner[favBucket] });
  }

  if (req.method === 'POST' && urlPath === '/api/favorites') {
    try {
      const item = await readBody(req);
      if (!item || !item.id || !item.text) return sendJson(res, 400, { error: 'Invalid hadith item' });
      const exists = state.favoritesByOwner[favBucket].some((f) => String(f.id) === String(item.id));
      if (!exists) {
        state.favoritesByOwner[favBucket].unshift({
          id: String(item.id),
          text: String(item.text),
          book: String(item.book || ''),
          narrator: String(item.narrator || '')
        });
      }
      return sendJson(res, 201, { ok: true });
    } catch {
      return sendJson(res, 400, { error: 'Bad request' });
    }
  }

  if (req.method === 'DELETE' && urlPath.startsWith('/api/favorites/')) {
    const id = decodeURIComponent(urlPath.replace('/api/favorites/', ''));
    state.favoritesByOwner[favBucket] = state.favoritesByOwner[favBucket].filter((f) => String(f.id) !== String(id));
    return sendJson(res, 200, { ok: true });
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('الصفحة غير موجودة');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Mishkat Al-Noor running on port ${PORT}`);
});
