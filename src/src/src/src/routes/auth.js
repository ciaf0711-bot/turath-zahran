const crypto = require('crypto');
const {
  OWNER_EMAIL,
  OWNER_PASS,
  hashPassword,
  verifyPassword,
  signToken
} = require('../auth');

function setSessionCookie(res, token) {
  res.setHeader(
    'Set-Cookie',
    `mishkat_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 7}`
  );
}

module.exports = async function authRoutes(ctx) {
  const { req, res, pathname, session, readBody, sendJson, readStore, writeStore } = ctx;

  if (req.method === 'GET' && pathname === '/api/auth/me') {
    return sendJson(res, 200, { user: session || null });
  }

  if (req.method === 'POST' && pathname === '/api/auth/register') {
    try {
      const { name, email, password } = await readBody(req);
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!name || !cleanEmail || !password || String(password).length < 6) {
        return sendJson(res, 400, { error: 'أدخل الاسم والبريد وكلمة مرور (6 أحرف فأكثر)' });
      }
      if (cleanEmail === OWNER_EMAIL) {
        return sendJson(res, 409, { error: 'هذا البريد مخصص لحساب الأونر' });
      }

      const store = readStore();
      if (store.users.some((u) => u.email === cleanEmail)) {
        return sendJson(res, 409, { error: 'الحساب مسجل مسبقًا' });
      }

      const user = {
        id: 'usr-' + crypto.randomBytes(6).toString('hex'),
        name: String(name).trim(),
        email: cleanEmail,
        role: 'customer',
        passwordHash: hashPassword(String(password)),
        createdAt: new Date().toISOString()
      };
      store.users.push(user);
      writeStore(store);

      const token = signToken({
        id: user.id,
        name: user.name,
        email: user.email,
        role: 'customer',
        exp: Date.now() + 1000 * 60 * 60 * 24 * 7
      });
      setSessionCookie(res, token);
      return sendJson(res, 201, {
        user: { id: user.id, name: user.name, email: user.email, role: 'customer' }
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'طلب غير صالح' });
    }
  }

  if (req.method === 'POST' && pathname === '/api/auth/login') {
    try {
      const { email, password } = await readBody(req);
      const cleanEmail = String(email || '').trim().toLowerCase();
      const pass = String(password || '');

      if (cleanEmail === OWNER_EMAIL && pass === OWNER_PASS) {
        const ownerUser = {
          id: 'owner-turki',
          name: 'تركي سعود الزهراني (الأونر)',
          email: OWNER_EMAIL,
          role: 'owner',
          exp: Date.now() + 1000 * 60 * 60 * 24 * 7
        };
        setSessionCookie(res, signToken(ownerUser));
        return sendJson(res, 200, {
          user: { id: ownerUser.id, name: ownerUser.name, email: ownerUser.email, role: 'owner' }
        });
      }

      const store = readStore();
      const user = store.users.find((u) => u.email === cleanEmail);
      if (!user || !verifyPassword(pass, user.passwordHash)) {
        return sendJson(res, 401, { error: 'بيانات الدخول غير صحيحة' });
      }

      const payload = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: 'customer',
        exp: Date.now() + 1000 * 60 * 60 * 24 * 7
      };
      setSessionCookie(res, signToken(payload));
      return sendJson(res, 200, {
        user: { id: user.id, name: user.name, email: user.email, role: 'customer' }
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'طلب غير صالح' });
    }
  }

  if (req.method === 'POST' && pathname === '/api/auth/logout') {
    res.setHeader('Set-Cookie', 'mishkat_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'المسار غير موجود' });
};
