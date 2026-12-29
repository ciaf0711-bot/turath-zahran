const crypto = require('crypto');

function requireAuth(ctx) {
  if (!ctx.session || !ctx.session.id) {
    ctx.sendJson(ctx.res, 401, { error: 'يجب تسجيل الدخول أولًا' });
    return false;
  }
  return true;
}

function requireOwner(ctx) {
  if (!ctx.session || ctx.session.role !== 'owner') {
    ctx.sendJson(ctx.res, 403, { error: 'هذه الصلاحية مخصصة للأونر فقط' });
    return false;
  }
  return true;
}

const ALLOWED_STATUSES = ['قيد المراجعة', 'تم التأكيد', 'جاري الشحن', 'مكتمل', 'ملغي'];

module.exports = async function ordersRoutes(ctx) {
  const { req, res, pathname, session, readBody, sendJson, readStore, writeStore } = ctx;

  if (req.method === 'GET' && pathname === '/api/orders') {
    if (!requireAuth(ctx)) return;
    const store = readStore();
    if (session.role === 'owner') {
      return sendJson(res, 200, { orders: store.orders });
    }
    return sendJson(res, 200, { orders: store.orders.filter((o) => o.userId === session.id) });
  }

  if (req.method === 'POST' && pathname === '/api/orders') {
    if (!requireAuth(ctx)) return;
    try {
      const { items, customerPhone, city, address, paymentMethod } = await readBody(req);
      if (!Array.isArray(items) || items.length === 0) {
        return sendJson(res, 400, { error: 'السلة فارغة' });
      }
      if (!String(customerPhone || '').trim() || !String(city || '').trim() || !String(address || '').trim()) {
        return sendJson(res, 400, { error: 'أدخل الجوال والمدينة والعنوان' });
      }

      const store = readStore();
      let totalSar = 0;
      const normalizedItems = [];

      for (const entry of items) {
        const prod = store.products.find((p) => p.id === entry.productId);
        const qty = Math.max(1, Math.floor(Number(entry.qty) || 1));
        if (!prod) continue;
        if (prod.stock < qty) {
          return sendJson(res, 400, { error: `الكمية غير متوفرة للمنتج: ${prod.title}` });
        }
        prod.stock -= qty;
        totalSar += prod.priceSar * qty;
        normalizedItems.push({
          productId: prod.id,
          title: prod.title,
          priceSar: prod.priceSar,
          qty
        });
      }

      if (!normalizedItems.length) {
        return sendJson(res, 400, { error: 'لا توجد منتجات صالحة في الطلب' });
      }

      const order = {
        id: 'ORD-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
        userId: session.id,
        customerName: session.name,
        customerEmail: session.email,
        customerPhone: String(customerPhone).trim(),
        city: String(city).trim(),
        address: String(address).trim(),
        paymentMethod: String(paymentMethod || 'تحويل بنكي').trim(),
        status: 'قيد المراجعة',
        totalSar,
        items: normalizedItems,
        createdAt: new Date().toISOString()
      };

      store.orders.unshift(order);
      writeStore(store);
      return sendJson(res, 201, { order });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'تعذر إنشاء الطلب' });
    }
  }

  if (req.method === 'PATCH' && pathname.startsWith('/api/orders/') && pathname.endsWith('/status')) {
    if (!requireOwner(ctx)) return;
    const id = decodeURIComponent(pathname.replace('/api/orders/', '').replace('/status', ''));
    const { status } = await readBody(req);
    if (!ALLOWED_STATUSES.includes(status)) {
      return sendJson(res, 400, { error: 'حالة الطلب غير صحيحة' });
    }

    const store = readStore();
    const order = store.orders.find((o) => o.id === id);
    if (!order) return sendJson(res, 404, { error: 'الطلب غير موجود' });
    order.status = status;
    writeStore(store);
    return sendJson(res, 200, { order });
  }

  return sendJson(res, 404, { error: 'المسار غير موجود' });
};
