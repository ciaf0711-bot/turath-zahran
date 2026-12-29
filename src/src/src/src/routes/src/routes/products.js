const crypto = require('crypto');

function requireOwner(ctx) {
  if (!ctx.session || ctx.session.role !== 'owner') {
    ctx.sendJson(ctx.res, 403, { error: 'هذه الصلاحية مخصصة للأونر فقط' });
    return false;
  }
  return true;
}

module.exports = async function productsRoutes(ctx) {
  const { req, res, pathname, readBody, sendJson, readStore, writeStore } = ctx;

  if (req.method === 'GET' && pathname === '/api/products') {
    const store = readStore();
    return sendJson(res, 200, { products: store.products });
  }

  if (req.method === 'POST' && pathname === '/api/products') {
    if (!requireOwner(ctx)) return;
    try {
      const { title, description, priceSar, stock, imageUrl } = await readBody(req);
      const price = Number(priceSar);
      const qty = Number(stock ?? 10);
      if (!String(title || '').trim() || !Number.isFinite(price) || price <= 0) {
        return sendJson(res, 400, { error: 'أدخل اسم المنتج وسعرًا صحيحًا بالريال' });
      }

      const store = readStore();
      const product = {
        id: 'prod-' + crypto.randomBytes(5).toString('hex'),
        title: String(title).trim(),
        description: String(description || '').trim(),
        priceSar: price,
        stock: Number.isFinite(qty) && qty >= 0 ? Math.floor(qty) : 0,
        imageUrl: String(imageUrl || '/icon.svg').trim() || '/icon.svg',
        createdAt: new Date().toISOString()
      };
      store.products.unshift(product);
      writeStore(store);
      return sendJson(res, 201, { product });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'طلب غير صالح' });
    }
  }

  if (req.method === 'PATCH' && pathname.startsWith('/api/products/')) {
    if (!requireOwner(ctx)) return;
    const id = decodeURIComponent(pathname.replace('/api/products/', ''));
    const body = await readBody(req);
    const store = readStore();
    const prod = store.products.find((p) => p.id === id);
    if (!prod) return sendJson(res, 404, { error: 'المنتج غير موجود' });

    if (body.title !== undefined) prod.title = String(body.title).trim();
    if (body.description !== undefined) prod.description = String(body.description).trim();
    if (body.priceSar !== undefined && Number(body.priceSar) > 0) prod.priceSar = Number(body.priceSar);
    if (body.stock !== undefined && Number(body.stock) >= 0) prod.stock = Math.floor(Number(body.stock));
    if (body.imageUrl !== undefined) prod.imageUrl = String(body.imageUrl).trim() || '/icon.svg';

    writeStore(store);
    return sendJson(res, 200, { product: prod });
  }

  if (req.method === 'DELETE' && pathname.startsWith('/api/products/')) {
    if (!requireOwner(ctx)) return;
    const id = decodeURIComponent(pathname.replace('/api/products/', ''));
    const store = readStore();
    store.products = store.products.filter((p) => p.id !== id);
    writeStore(store);
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'المسار غير موجود' });
};
