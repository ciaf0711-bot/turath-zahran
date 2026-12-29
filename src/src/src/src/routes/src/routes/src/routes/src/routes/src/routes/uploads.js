const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ALLOWED_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif'
};

module.exports = async function uploadsRoutes(ctx) {
  const { req, res, pathname, session, sendJson, UPLOADS_DIR } = ctx;

  if (req.method === 'POST' && pathname === '/api/uploads/image') {
    if (!session || session.role !== 'owner') {
      return sendJson(res, 403, { error: 'هذه الصلاحية مخصصة للأونر فقط' });
    }

    const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const ext = ALLOWED_EXT[contentType];
    if (!ext) {
      return sendJson(res, 400, { error: 'ارفع صورة بصيغة JPG أو PNG أو WEBP أو GIF' });
    }

    const chunks = [];
    let totalBytes = 0;
    const maxBytes = 5 * 1024 * 1024;

    for await (const chunk of req) {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        return sendJson(res, 413, { error: 'حجم الصورة يتجاوز 5 ميجابايت' });
      }
      chunks.push(chunk);
    }

    const fileName = `prod-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, fileName), Buffer.concat(chunks));

    return sendJson(res, 201, { url: `/uploads/${fileName}` });
  }

  return sendJson(res, 404, { error: 'المسار غير موجود' });
};
