const crypto = require('crypto');

function requireOwner(ctx) {
  if (!ctx.session || ctx.session.role !== 'owner') {
    ctx.sendJson(ctx.res, 403, { error: 'هذه الصلاحية مخصصة للأونر فقط' });
    return false;
  }
  return true;
}

module.exports = async function announcementsRoutes(ctx) {
  const { req, res, pathname, readBody, sendJson, readStore, writeStore } = ctx;

  if (req.method === 'GET' && pathname === '/api/announcements') {
    const store = readStore();
    return sendJson(res, 200, { announcements: store.announcements });
  }

  if (req.method === 'POST' && pathname === '/api/announcements') {
    if (!requireOwner(ctx)) return;
    const { title, text } = await readBody(req);
    if (!String(title || '').trim() || !String(text || '').trim()) {
      return sendJson(res, 400, { error: 'أدخل عنوان الإعلان ونصه' });
    }
    const store = readStore();
    const item = {
      id: 'ann-' + crypto.randomBytes(4).toString('hex'),
      title: String(title).trim(),
      text: String(text).trim(),
      active: true,
      createdAt: new Date().toISOString()
    };
    store.announcements.unshift(item);
    writeStore(store);
    return sendJson(res, 201, { announcement: item });
  }

  if (req.method === 'DELETE' && pathname.startsWith('/api/announcements/')) {
    if (!requireOwner(ctx)) return;
    const id = decodeURIComponent(pathname.replace('/api/announcements/', ''));
    const store = readStore();
    store.announcements = store.announcements.filter((a) => a.id !== id);
    writeStore(store);
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'المسار غير موجود' });
};
