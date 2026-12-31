// ===== طبقة المنطق الأساسية — بلا DOM، قابلة للاختبار في Node والمتصفح =====
// فصل تام: العرض (index.html) لا يلمس التخزين، والمنطق لا يلمس العرض.

export const CATEGORIES = [
  { id: 'kitchen', name: 'المطبخ' },
  { id: 'coffee', name: 'القهوة والشاي' },
  { id: 'storage', name: 'التخزين والتنظيم' },
  { id: 'bath', name: 'الحمّام' },
  { id: 'lighting', name: 'الإضاءة والديكور' },
];

// منتجات حقيقية معروضة في «منزلية حور العين» — بلا أسعار مخترعة
export const SEED_PRODUCTS = [
  { id: 'p-coffee-cups', name: 'فناجين قهوة مع صحونها', category: 'coffee', price: null, stock: null, desc: 'طقم فناجين قهوة مع الصحون، من منزلية حور العين.' },
  { id: 'p-glass-mugs', name: 'مقّات زجاجية', category: 'coffee', price: null, stock: null, desc: 'مقّات زجاجية للمشروبات الساخنة والباردة، من منزلية حور العين.' },
  { id: 'p-drying-rack', name: 'منشر ملابس', category: 'storage', price: null, stock: null, desc: 'منشر ملابس عملي للبيت، من منزلية حور العين.' },
];

// ---------- تحقق صارم من المدخلات (قواعد Zod/Joi بأسلوب خفيف بلا تبعيات) ----------
const LIMITS = { name: 60, phone: 20, city: 40, note: 300, search: 80, productName: 80, desc: 500 };
export function cleanText(v, max) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max);
}
export function validateCheckout(input) {
  const errors = {};
  const name = cleanText(input?.name, LIMITS.name);
  const phone = cleanText(input?.phone, LIMITS.phone).replace(/[\s-]/g, '');
  const city = cleanText(input?.city, LIMITS.city);
  const note = cleanText(input?.note || '', LIMITS.note);
  if (name.length < 2) errors.name = 'اكتب الاسم';
  if (!/^(\+?218|0)?9[1-9]\d{7}$/.test(phone)) errors.phone = 'رقم هاتف ليبي غير صحيح';
  if (city.length < 2) errors.city = 'اكتب المدينة';
  return { ok: Object.keys(errors).length === 0, errors, value: { name, phone, city, note } };
}
function cleanList(v, maxItems = 20, maxLen = 40) {
  const arr = Array.isArray(v) ? v : String(v || '').split(/[,،]/);
  return [...new Set(arr.map(x => cleanText(String(x), maxLen)).filter(Boolean))].slice(0, maxItems);
}
export function validateProduct(input) {
  const errors = {};
  const name = cleanText(input?.name, LIMITS.productName);
  const category = CATEGORIES.some(c => c.id === input?.category) ? input.category : null;
  const price = input?.price === '' || input?.price == null ? null : Number(input.price);
  const stock = input?.stock === '' || input?.stock == null ? null : Number(input.stock);
  const img = cleanText(input?.img || '', 500);
  if (name.length < 2) errors.name = 'اسم المنتج قصير';
  if (!category) errors.category = 'اختر القسم';
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 1e7)) errors.price = 'سعر غير صحيح';
  if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 1e6)) errors.stock = 'مخزون غير صحيح';
  if (img && !/^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/.test(img)) errors.img = 'رابط صورة غير صحيح';
  return { ok: Object.keys(errors).length === 0, errors,
    value: { name, category, price, stock, desc: cleanText(input?.desc || '', LIMITS.desc),
      colors: cleanList(input?.colors), sizes: cleanList(input?.sizes), ...(img ? { img } : {}) } };
}

// ---------- تهريب XSS: كل نص مستخدم يمر من هنا قبل العرض ----------
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- السلة (بمتغيرات لون/مقاس إن وُجدت في بيانات المنتج) ----------
export function variantKey(id, color = '', size = '') { return `${id}|${color || ''}|${size || ''}`; }
export class Cart {
  constructor() { this.items = new Map(); }
  add(product, qty = 1, color = '', size = '') {
    if (!product?.id || !Number.isInteger(qty) || qty < 1 || qty > 99) return false;
    const colors = Array.isArray(product.colors) ? product.colors : [];
    const sizes = Array.isArray(product.sizes) ? product.sizes : [];
    if (colors.length && !colors.includes(color)) return false;
    if (sizes.length && !sizes.includes(size)) return false;
    const key = variantKey(product.id, color, size);
    const inCart = [...this.items.values()].filter(i => i.product.id === product.id)
      .reduce((a, i) => a + i.qty, 0);
    if (product.stock !== null && product.stock !== undefined && inCart + qty > product.stock) return false;
    const cur = this.items.get(key) || { product, qty: 0, color: color || '', size: size || '', key };
    cur.qty = Math.min(99, cur.qty + qty); cur.product = product;
    this.items.set(key, cur); return true;
  }
  setQty(key, qty) {
    if (!this.items.has(key)) return false;
    if (!Number.isInteger(qty) || qty < 0 || qty > 99) return false;
    if (qty === 0) this.items.delete(key); else this.items.get(key).qty = qty;
    return true;
  }
  get count() { return [...this.items.values()].reduce((a, i) => a + i.qty, 0); }
  get pricedTotal() { // null إن وُجد منتج بلا سعر — لا نخترع مجموعاً
    let t = 0;
    for (const { product, qty } of this.items.values()) {
      if (product.price === null || product.price === undefined) return null;
      t += product.price * qty;
    }
    return t;
  }
  toJSON() { return [...this.items.values()].map(i => ({ id: i.product.id, name: i.product.name,
    color: i.color || '', size: i.size || '', qty: i.qty,
    price: (i.product.price === null || i.product.price === undefined) ? null : i.product.price })); }
  clear() { this.items.clear(); }
}

// ---------- الطلبات والمخزون ----------
export function makeOrderCode(rand = Math.random) {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return 'HG-' + Array.from({ length: 6 }, () => chars[Math.floor(rand() * chars.length)]).join('');
}
export function createOrder(cart, customer, now = new Date()) {
  if (!cart || cart.count === 0) return { ok: false, error: 'السلة فارغة' };
  const v = validateCheckout(customer);
  if (!v.ok) return { ok: false, errors: v.errors };
  return { ok: true, order: {
    code: makeOrderCode(), items: cart.toJSON(), total: cart.pricedTotal,
    customer: v.value, status: 'جديد', createdAt: now.toISOString(),
  } };
}
export function applyStockDecrement(products, order) {
  const next = products.map(p => ({ ...p }));
  for (const item of order.items) {
    const p = next.find(x => x.id === item.id);
    if (p && p.stock !== null && p.stock !== undefined) p.stock = Math.max(0, p.stock - item.qty);
  }
  return next;
}

// ---------- بحث عربي بسيط متسامح ----------
export function normalizeAr(s) {
  return String(s || '').toLowerCase().replace(/[إأآا]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652]/g, '').trim();
}
export function searchProducts(products, query, categoryId) {
  const q = normalizeAr(cleanText(query || '', LIMITS.search));
  return products.filter(p =>
    (!categoryId || categoryId === 'all' || p.category === categoryId) &&
    (!q || normalizeAr(p.name + ' ' + (p.desc || '')).includes(q)));
}
export function priceLabel(p) { return p.price === null || p.price === undefined ? 'السعر يُؤكد عند الطلب' : `${p.price} د.ل`; }
export function stockLabel(p) {
  if (p.stock === null || p.stock === undefined) return 'التوفر يُؤكد عند الطلب';
  return p.stock > 0 ? `متوفر: ${p.stock}` : 'نفد من المخزون';
}

// ---------- فلترة وترتيب (سعر/توفر/مفضلة) ----------
export function filterProducts(products, opts = {}) {
  const { query = '', categoryId = 'all', avail = 'all', priceMin = null, priceMax = null,
    sort = 'default', favOnly = false, favs = [] } = opts;
  let list = searchProducts(products, query, categoryId);
  if (favOnly) list = list.filter(p => favs.includes(p.id));
  if (avail === 'in') list = list.filter(p => p.stock === null || p.stock === undefined || p.stock > 0);
  if (avail === 'out') list = list.filter(p => p.stock === 0);
  if (priceMin !== null && Number.isFinite(priceMin)) list = list.filter(p => p.price !== null && p.price !== undefined && p.price >= priceMin);
  if (priceMax !== null && Number.isFinite(priceMax)) list = list.filter(p => p.price !== null && p.price !== undefined && p.price <= priceMax);
  const priced = p => (p.price === null || p.price === undefined) ? null : p.price;
  if (sort === 'price-asc') list = [...list].sort((a, b) => (priced(a) ?? Infinity) - (priced(b) ?? Infinity));
  else if (sort === 'price-desc') list = [...list].sort((a, b) => (priced(b) ?? -Infinity) - (priced(a) ?? -Infinity));
  else if (sort === 'name') list = [...list].sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
  else if (sort === 'avail') list = [...list].sort((a, b) => (a.stock === 0 ? 1 : 0) - (b.stock === 0 ? 1 : 0));
  return list;
}

// ---------- التوصيل بمدينة: رسوم المالك فقط، وإلا لا رقم مخترع ----------
export function deliveryFor(delivery, city) {
  const c = normalizeAr(city || ''); if (!c || !delivery || typeof delivery !== 'object') return null;
  const keys = Object.keys(delivery);
  for (const k of keys) if (normalizeAr(k) === c) return delivery[k];
  for (const k of keys) { const nk = normalizeAr(k);
    if (nk.length >= 3 && (c.includes(nk) || nk.includes(c))) return delivery[k]; }
  return null;
}
export function totalsFor(items, delivery, city, generalEta = '') {
  let total = 0, allPriced = true, count = 0;
  for (const it of items || []) {
    count += it.qty || 1;
    if (it.price === null || it.price === undefined) allPriced = false;
    else total += it.price * (it.qty || 1);
  }
  const d = deliveryFor(delivery, city);
  const fee = d && d.fee !== null && d.fee !== undefined && Number.isFinite(Number(d.fee)) ? Number(d.fee) : null;
  return { count, itemsTotal: allPriced ? total : null, allPriced, fee,
    eta: (d && d.eta) || generalEta || '',
    grand: (allPriced && fee !== null) ? total + fee : null };
}

// ---------- حالات الطلب: نفس عقد مجمع حور العين ----------
export const ORDER_STATUS = {
  pending_send: 'بانتظار إرسال الطلب للمجمع',
  new: 'جديد',
  awaiting_transfer: 'بانتظار تأكيد التحويل',
  transferred: 'تم تأكيد دخول المبلغ',
  confirmed: 'مؤكد وجارٍ التجهيز',
  phone_no_answer: 'الهاتف لا يرد',
  out_of_stock: 'نفدت القطعة',
  delivered: 'تم التسليم',
  refunded: 'تم الإرجاع',
  cancelled: 'ملغي',
};
export function statusLabel(st) { return ORDER_STATUS[st] || String(st || '—'); }
// رمز الاستلام المشتق: نفس اشتقاق مجمع حور العين (رقم الطلب + آخر 9 من الهاتف)
export function deliveryCode(ref, phone) {
  const p = String(phone || '').replace(/\D/g, '').slice(-9);
  const str = String(ref || '') + '|' + p; let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
  return String(1000 + (h % 9000));
}
