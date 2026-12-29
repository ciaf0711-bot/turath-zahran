const state = {
  user: null,
  products: [],
  announcements: [],
  orders: [],
  cart: JSON.parse(localStorage.getItem('mishkat_cart') || '[]'),
  dhikrIndex: 0,
  dhikrCount: 0
};

const DHIKR_LIST = [
  'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
  'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ',
  'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
  'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ'
];

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), 2600);
}

async function api(path, opts = {}) {
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'حدث خطأ');
  return data;
}

function saveCart() {
  localStorage.setItem('mishkat_cart', JSON.stringify(state.cart));
  renderCartCount();
}

function renderCartCount() {
  const count = state.cart.reduce((s, i) => s + i.qty, 0);
  document.getElementById('cartCount').textContent = count;
}

function renderAuthUI() {
  const isOwner = state.user?.role === 'owner';
  document.querySelectorAll('.owner-only').forEach((el) => el.classList.toggle('hidden', !isOwner));
  document.getElementById('openAuthBtn').textContent = state.user ? state.user.name : 'دخول / حساب';
  document.getElementById('logoutBtn').classList.toggle('hidden', !state.user);
}

function renderAnnouncements() {
  const bar = document.getElementById('announcementsBar');
  if (!state.announcements.length) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  bar.innerHTML = `<div class="container announcements-inner">${
    state.announcements.map((a) => `<span class="ann-chip"><strong>${escapeHtml(a.title)}:</strong> ${escapeHtml(a.text)}</span>`).join('')
  }</div>`;
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function renderProducts() {
  const grid = document.getElementById('productsGrid');
  grid.innerHTML = state.products.map((p) => `
    <article class="card product-card">
      <img src="${escapeHtml(p.imageUrl || '/icon.svg')}" alt="${escapeHtml(p.title)}" />
      <h3>${escapeHtml(p.title)}</h3>
      <p class="muted">${escapeHtml(p.description || '')}</p>
      <div class="list-row">
        <span class="price">${p.priceSar} ر.س</span>
        <span class="muted">المتوفر: ${p.stock}</span>
      </div>
      <button class="btn btn-gold" style="width:100%;margin-top:12px" onclick="addToCart('${p.id}')" ${p.stock < 1 ? 'disabled' : ''}>
        ${p.stock < 1 ? 'نفذت الكمية' : 'أضف إلى السلة'}
      </button>
    </article>
  `).join('');

  if (state.user?.role === 'owner') {
    document.getElementById('ownerProductsList').innerHTML = state.products.map((p) => `
      <div class="card list-row">
        <div><strong>${escapeHtml(p.title)}</strong> — ${p.priceSar} ر.س (المخزون: ${p.stock})</div>
        <button class="btn btn-ghost" onclick="deleteProduct('${p.id}')">حذف</button>
      </div>
    `).join('');

    document.getElementById('ownerAnnouncementsList').innerHTML = state.announcements.map((a) => `
      <div class="card list-row">
        <div><strong>${escapeHtml(a.title)}</strong> — ${escapeHtml(a.text)}</div>
        <button class="btn btn-ghost" onclick="deleteAnnouncement('${a.id}')">حذف</button>
      </div>
    `).join('');
  }
}

window.addToCart = function(productId) {
  const prod = state.products.find((p) => p.id === productId);
  if (!prod || prod.stock < 1) return;
  const existing = state.cart.find((i) => i.productId === productId);
  if (existing) existing.qty = Math.min(prod.stock, existing.qty + 1);
  else state.cart.push({ productId: prod.id, title: prod.title, priceSar: prod.priceSar, qty: 1 });
  saveCart();
  toast('تمت الإضافة إلى السلة');
};

window.deleteProduct = async function(id) {
  await api(`/api/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
  toast('تم حذف المنتج');
  await loadCatalog();
};

window.deleteAnnouncement = async function(id) {
  await api(`/api/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' });
  toast('تم حذف الإعلان');
  await loadCatalog();
};

window.updateOrderStatus = async function(orderId, status) {
  await api(`/api/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  });
  toast('تم تحديث حالة الطلب');
  await loadOrders();
};

function renderCartModal() {
  const box = document.getElementById('cartItems');
  let total = 0;
  box.innerHTML = state.cart.length ? state.cart.map((item) => {
    total += item.priceSar * item.qty;
    return `<div class="card list-row"><span>${escapeHtml(item.title)} × ${item.qty}</span><strong>${item.priceSar * item.qty} ر.س</strong></div>`;
  }).join('') : '<p class="muted">السلة فارغة</p>';
  document.getElementById('cartTotal').textContent = total;
}

function renderOrders() {
  const statuses = ['قيد المراجعة', 'تم التأكيد', 'جاري الشحن', 'مكتمل', 'ملغي'];
  const target = document.getElementById('ordersList');
  if (!state.user) {
    target.innerHTML = '<div class="card muted">سجّل دخولك لعرض طلباتك.</div>';
    return;
  }
  target.innerHTML = state.orders.length ? state.orders.map((o) => `
    <div class="card stack">
      <div class="list-row"><strong>${o.id}</strong><span class="badge">${o.status}</span></div>
      <div class="muted">${o.city} — ${o.address} — ${o.paymentMethod}</div>
      <div>الإجمالي: <strong>${o.totalSar} ر.س</strong></div>
    </div>
  `).join('') : '<div class="card muted">لا توجد طلبات بعد.</div>';

  if (state.user.role === 'owner') {
    document.getElementById('ownerOrdersList').innerHTML = state.orders.map((o) => `
      <div class="card stack">
        <div class="list-row">
          <strong>${o.id} — ${escapeHtml(o.customerName)} (${escapeHtml(o.customerPhone)})</strong>
          <select onchange="updateOrderStatus('${o.id}', this.value)" style="width:auto">
            ${statuses.map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="muted">${escapeHtml(o.city)} • ${escapeHtml(o.address)} • ${o.totalSar} ر.س</div>
      </div>
    `).join('');
  }
}

async function loadCatalog() {
  const [pData, aData] = await Promise.all([api('/api/products'), api('/api/announcements')]);
  state.products = pData.products || [];
  state.announcements = aData.announcements || [];
  renderAnnouncements();
  renderProducts();
}

async function loadOrders() {
  if (!state.user) return;
  const data = await api('/api/orders');
  state.orders = data.orders || [];
  renderOrders();
}

// الأحداث
document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    if (btn.dataset.tab === 'orders' || btn.dataset.tab === 'owner') loadOrders();
  });
});

document.getElementById('openCartBtn').addEventListener('click', () => {
  renderCartModal();
  document.getElementById('cartModal').classList.remove('hidden');
});
document.getElementById('openAuthBtn').addEventListener('click', () => {
  document.getElementById('authModal').classList.remove('hidden');
});
document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => document.getElementById(btn.dataset.close).classList.add('hidden'));
});

document.getElementById('showLoginBtn').addEventListener('click', () => {
  document.getElementById('loginForm').classList.remove('hidden');
  document.getElementById('registerForm').classList.add('hidden');
});
document.getElementById('showRegisterBtn').addEventListener('click', () => {
  document.getElementById('registerForm').classList.remove('hidden');
  document.getElementById('loginForm').classList.add('hidden');
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await api('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: document.getElementById('loginEmail').value,
        password: document.getElementById('loginPassword').value
      })
    });
    state.user = data.user;
    renderAuthUI();
    renderProducts();
    document.getElementById('authModal').classList.add('hidden');
    toast(`مرحبًا ${state.user.name}`);
    await loadOrders();
  } catch (err) { toast(err.message); }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await api('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('regName').value,
        email: document.getElementById('regEmail').value,
        password: document.getElementById('regPassword').value
      })
    });
    state.user = data.user;
    renderAuthUI();
    document.getElementById('authModal').classList.add('hidden');
    toast('تم إنشاء حسابك بنجاح');
  } catch (err) { toast(err.message); }
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await api('/api/auth/logout', { method: 'POST' });
  state.user = null;
  state.orders = [];
  renderAuthUI();
  renderOrders();
  toast('تم تسجيل الخروج');
});

document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.user) return toast('أنشئ حسابًا أو سجّل دخولك أولًا لإتمام الطلب');
  if (!state.cart.length) return toast('السلة فارغة');
  try {
    const data = await api('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: state.cart,
        customerPhone: document.getElementById('shipPhone').value,
        city: document.getElementById('shipCity').value,
        address: document.getElementById('shipAddress').value,
        paymentMethod: document.getElementById('paymentMethod').value
      })
    });
    state.cart = [];
    saveCart();
    document.getElementById('cartModal').classList.add('hidden');
    toast(`تم إنشاء الطلب ${data.order.id}`);
    await loadCatalog();
    await loadOrders();
  } catch (err) { toast(err.message); }
});

document.getElementById('addProductForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    let imageUrl = document.getElementById('prodImageUrl').value.trim();
    const file = document.getElementById('prodImageFile').files[0];
    if (file) {
      const up = await fetch('/api/uploads/image', {
        method: 'POST',
        headers: { 'Content-Type': file.type },
        body: file
      });
      const upData = await up.json();
      if (!up.ok) throw new Error(upData.error || 'فشل رفع الصورة');
      imageUrl = upData.url;
    }
    await api('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: document.getElementById('prodTitle').value,
        description: document.getElementById('prodDesc').value,
        priceSar: Number(document.getElementById('prodPrice').value),
        stock: Number(document.getElementById('prodStock').value),
        imageUrl: imageUrl || '/icon.svg'
      })
    });
    e.target.reset();
    toast('تم نشر المنتج');
    await loadCatalog();
  } catch (err) { toast(err.message); }
});

document.getElementById('addAnnouncementForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/announcements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: document.getElementById('annTitle').value,
        text: document.getElementById('annText').value
      })
    });
    e.target.reset();
    toast('تم نشر الإعلان');
    await loadCatalog();
  } catch (err) { toast(err.message); }
});

document.getElementById('dhikrPlusBtn').addEventListener('click', () => {
  state.dhikrCount += 1;
  document.getElementById('dhikrCount').textContent = state.dhikrCount;
});
document.getElementById('dhikrNextBtn').addEventListener('click', () => {
  state.dhikrIndex = (state.dhikrIndex + 1) % DHIKR_LIST.length;
  state.dhikrCount = 0;
  document.getElementById('dhikrPhrase').textContent = DHIKR_LIST[state.dhikrIndex];
  document.getElementById('dhikrCount').textContent = 0;
});
document.getElementById('dhikrResetBtn').addEventListener('click', () => {
  state.dhikrCount = 0;
  document.getElementById('dhikrCount').textContent = 0;
});

(async function init() {
  renderCartCount();
  try {
    const me = await api('/api/auth/me');
    state.user = me.user;
  } catch {}
  renderAuthUI();
  await loadCatalog();
  await loadOrders();
})();
