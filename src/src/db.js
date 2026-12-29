const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'store.json');

const initialData = {
  users: [],
  products: [
    {
      id: 'prod-1',
      title: 'مصحف المدينة المنورة الفاخر',
      description: 'طباعة واضحة بغلاف أخضر وذهبي مناسب للإهداء.',
      priceSar: 120,
      stock: 15,
      imageUrl: '/icon.svg',
      createdAt: new Date().toISOString()
    }
  ],
  announcements: [
    {
      id: 'ann-1',
      title: 'افتتاح متجر مِشكاة النور',
      text: 'تصفح حر بدون حساب، وأنشئ حسابك لإتمام الطلبات ومتابعتها.',
      active: true
    }
  ],
  orders: [],
  favoritesByUser: {
    guest: []
  }
};

function ensureStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), 'utf8');
  }
}

function readStore() {
  ensureStore();
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return structuredClone(initialData);
  }
}

function writeStore(data) {
  ensureStore();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

module.exports = { DATA_DIR, DB_FILE, readStore, writeStore };
