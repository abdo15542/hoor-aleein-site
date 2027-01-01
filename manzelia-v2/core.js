// ===== منزلية حور العين v2 — طبقة المنطق (بلا DOM، قابلة للاختبار في Node والمتصفح) =====
// القواعد الثابتة: لا أسعار/مخزون مخترعة (null = «يُؤكد عند الطلب»)،
// الوصل لا يثبت الدفع، حالات التنفيذ/الدفع/الشحنة منفصلة، منع تكرار الطلب.

export const CATEGORIES = [
  { id: 'kitchen', name: 'أدوات المطبخ' },
  { id: 'cookware', name: 'أواني الطهي' },
  { id: 'clean', name: 'التنظيف' },
  { id: 'storage', name: 'التنظيم والتخزين' },
  { id: 'furnish', name: 'المفروشات' },
  { id: 'decor', name: 'الديكور والإضاءة' },
  { id: 'bath', name: 'مستلزمات الحمام' },
  { id: 'coffee', name: 'القهوة والضيافة' },
];
// أقسام نسخة المنزلية الأولى → أقسام v2 (للقراءة من إعدادات homeGoods القائمة)
const CAT_ALIAS = { lighting: 'decor', kitchen: 'kitchen', coffee: 'coffee', storage: 'storage', bath: 'bath' };
export const catName = id => (CATEGORIES.find(c => c.id === id) || {}).name || '';

// منتجات حقيقية معروضة في «منزلية حور العين» — بلا أسعار مخترعة.
// بيانات المعاينة التجريبية (12 منتجاً بأسعار) أُزيلت من الإنتاج نهائياً.
export const SEED_PRODUCTS = [
  { id: 'p-coffee-cups', name: 'فناجين قهوة مع صحونها', cat: 'coffee', bg: '#f2f1ef',
    price: null, stock: null, unit: 'طقم', desc: 'طقم فناجين قهوة مع الصحون، من منزلية حور العين.' },
  { id: 'p-glass-mugs', name: 'مقّات زجاجية', cat: 'coffee', bg: '#f2f1ef',
    price: null, stock: null, unit: 'قطعة', desc: 'مقّات زجاجية للمشروبات الساخنة والباردة، من منزلية حور العين.' },
  { id: 'p-drying-rack', name: 'منشر ملابس', cat: 'clean', bg: '#f2f1ef',
    price: null, stock: null, unit: 'قطعة', desc: 'منشر ملابس عملي للبيت، من منزلية حور العين.' },
];

// ---------- تحقق وتنظيف ----------
export function cleanText(v, max = 300) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max);
}
function cleanList(v, maxItems = 20, maxLen = 40) {
  const arr = Array.isArray(v) ? v : String(v || '').split(/[,،]/);
  return [...new Set(arr.map(x => cleanText(String(x), maxLen)).filter(Boolean))].slice(0, maxItems);
}
const numOrNull = v => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));

export function validateCheckout(input) {
  const errors = {};
  const name = cleanText(input?.name, 60);
  const phone = cleanText(input?.phone, 20).replace(/[\s-]/g, '');
  const city = cleanText(input?.city, 40);
  const address = cleanText(input?.address || '', 200);
  const note = cleanText(input?.note || '', 300);
  if (name.length < 2) errors.name = 'اكتب الاسم';
  if (!/^(\+?218|00218|0)?9[1-9]\d{7}$/.test(phone)) errors.phone = 'رقم هاتف ليبي غير صحيح';
  if (city.length < 2) errors.city = 'اكتب المدينة';
  return { ok: !Object.keys(errors).length, errors, value: { name, phone, city, address, note } };
}

export function validateVariant(v) {
  const price = numOrNull(v?.price), stock = numOrNull(v?.stock);
  if (price !== null && (price < 0 || price > 1e7)) return null;
  if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 1e6)) return null;
  return { sku: cleanText(v?.sku || '', 40), color: cleanText(v?.color || '', 40),
    size: cleanText(v?.size || '', 40), price, stock };
}

export function validateProduct(input) {
  const errors = {};
  const name = cleanText(input?.name, 80);
  const catRaw = input?.cat || input?.category;
  const cat = CATEGORIES.some(c => c.id === catRaw) ? catRaw : (CAT_ALIAS[catRaw] || null);
  const price = numOrNull(input?.price), stock = numOrNull(input?.stock);
  const oldPrice = numOrNull(input?.oldPrice);
  const imgRaw = String(input?.img || '').trim();
  const img = imgRaw.startsWith('data:image/') ? imgRaw.slice(0, 400000) : cleanText(imgRaw, 600);
  const variants = (Array.isArray(input?.variants) ? input.variants : [])
    .map(validateVariant).filter(Boolean).slice(0, 60);
  if (name.length < 2) errors.name = 'اسم المنتج قصير';
  if (!cat) errors.cat = 'اختر القسم';
  if (price !== null && (price < 0 || price > 1e7)) errors.price = 'سعر غير صحيح';
  if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 1e6)) errors.stock = 'مخزون غير صحيح';
  if (oldPrice !== null && (oldPrice < 0 || (price !== null && oldPrice <= price))) errors.oldPrice = 'السعر قبل الخصم يجب أن يكون أكبر من السعر';
  if (img && !/^(https:\/\/|data:image\/(jpeg|png|webp);base64,|\.\/[A-Za-z0-9._\-\/]+$)/.test(img)
    || img.includes('..')) errors.img = 'رابط صورة غير صحيح';
  const skus = variants.map(v => v.sku).filter(Boolean);
  if (new Set(skus).size !== skus.length) errors.variants = 'رمز SKU مكرر بين المتغيرات';
  return { ok: !Object.keys(errors).length, errors, value: {
    name, cat, price, stock, oldPrice,
    sku: cleanText(input?.sku || '', 40), unit: cleanText(input?.unit || 'قطعة', 20) || 'قطعة',
    spec: cleanText(input?.spec || '', 160), material: cleanText(input?.material || '', 80),
    desc: cleanText(input?.desc || '', 500), icon: cleanText(input?.icon || '', 8),
    bg: /^#[0-9a-fA-F]{6}$/.test(input?.bg || '') ? input.bg : '#f0e6d8',
    isNew: !!input?.isNew, active: input?.active !== false,
    colors: cleanList(input?.colors), sizes: cleanList(input?.sizes),
    variants, ...(img ? { img } : {}) } };
}

// توحيد شكل منتج قادم من الإعدادات (v1 أو v2) إلى شكل v2
export function normalizeProduct(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const v = validateProduct(raw);
  const p = v.value;
  p.id = cleanText(String(raw.id || ''), 60) || ('p-' + Math.abs([...p.name].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)).toString(36));
  // متغيرات مشتقة من ألوان/مقاسات قديمة إن لم توجد متغيرات صريحة
  if (!p.variants.length && (p.colors.length || p.sizes.length)) {
    const colors = p.colors.length ? p.colors : [''];
    const sizes = p.sizes.length ? p.sizes : [''];
    for (const color of colors) for (const size of sizes)
      p.variants.push({ sku: '', color, size, price: null, stock: null });
  }
  return p;
}
export function firstAvailableVariant(p) {
  const vs = p?.variants || [];
  return vs.find(v => { const s = variantStock(p, v); return s === null || s === undefined || s > 0; })
    || vs[0] || null;
}
export const variantPrice = (p, v) => (v && v.price !== null && v.price !== undefined) ? v.price : p.price;
export const variantStock = (p, v) => (v && v.stock !== null && v.stock !== undefined) ? v.stock : p.stock;
export function productStock(p) {
  const vs = p.variants || [];
  if (vs.length && vs.every(v => v.stock !== null && v.stock !== undefined))
    return vs.reduce((a, v) => a + v.stock, 0);
  if (vs.some(v => v.stock !== null && v.stock !== undefined) && p.stock == null) {
    // بعض المتغيرات معلوم وبعضها لا: المجموع الحقيقي غير معلوم — لا نخترع رقماً،
    // إلا إذا نفدت كل المعلومة ولا متغير مجهول متوفر... نبقيه مجهولاً بصدق.
    return null;
  }
  return p.stock;
}
// أرخص سعر فعلي لمتغير متوفر (سعر المتغير أو سعر المنتج) — لفلتر/ترتيب/بطاقة صادقة
export function effectivePrice(p) {
  const vs = p.variants || [];
  if (!vs.length) return p.price ?? null;
  const avail = vs.filter(v => { const st = variantStock(p, v);
    return st === null || st === undefined || st > 0; });
  const pool = avail.length ? avail : vs;
  const prices = pool.map(v => variantPrice(p, v)).filter(x => x !== null && x !== undefined);
  return prices.length ? Math.min(...prices) : null;
}
export function discountPct(p) {
  const cur = effectivePrice(p);
  if (cur === null || !p.oldPrice || p.oldPrice <= cur) return 0;
  return Math.round((1 - cur / p.oldPrice) * 100);
}
export function priceLabel(p) {
  const vs = p.variants || [];
  const avail = vs.filter(v => { const st = variantStock(p, v);
    return st === null || st === undefined || st > 0; });
  const pool = avail.length ? avail : vs;
  const vp = pool.map(v => variantPrice(p, v)).filter(x => x !== null && x !== undefined);
  if (vp.length) {
    const min = Math.min(...vp), max = Math.max(...vp);
    return min === max ? fmtMoney(min) : 'ابتداءً من ' + fmtMoney(min);
  }
  return (p.price === null || p.price === undefined)
    ? 'السعر يُؤكد عند الطلب' : fmtMoney(p.price);
}
export function stockLabel(p) {
  const s = productStock(p);
  if (s === null || s === undefined) return 'التوفر يُؤكد عند الطلب';
  if (s === 0) return 'نفد من المخزون';
  if (s <= 5) return `بقي ${s} فقط`;
  return 'متوفر';
}
export const fmtMoney = n => (Math.round(Number(n) * 100) / 100).toString().replace(/\.0+$/, '') + ' د.ل';

// ---------- بحث عربي متسامح وفلترة وترتيب ----------
export function normalizeAr(s) {
  return String(s || '').toLowerCase().replace(/[إأآا]/g, 'ا').replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[\u064B-\u065F\u0640]/g, '').trim();
}
export function filterProducts(products, opts = {}) {
  const { query = '', cat = '', avail = '', sort = '', priceMin = null, priceMax = null,
    favOnly = false, favs = [], onSale = false, ratings = {} } = opts;
  const tokens = normalizeAr(cleanText(query, 80)).split(/\s+/).filter(Boolean);
  let list = (products || []).filter(p => p.active !== false);
  if (cat) list = list.filter(p => p.cat === cat);
  if (tokens.length) list = list.filter(p => {
    const hay = normalizeAr(`${p.name} ${p.desc || ''} ${p.spec || ''} ${p.material || ''} ${p.sku || ''} ${(p.variants || []).map(v => (v.color || '') + ' ' + (v.size || '') + ' ' + (v.sku || '')).join(' ')} ${catName(p.cat)}`);
    return tokens.every(t => hay.includes(t));
  });
  if (favOnly) list = list.filter(p => favs.includes(p.id));
  if (onSale) list = list.filter(p => discountPct(p) > 0);
  if (avail === 'in') list = list.filter(p => { const s = productStock(p); return s == null || s > 0; });
  if (avail === 'out') list = list.filter(p => productStock(p) === 0);
  if (priceMin !== null && Number.isFinite(priceMin)) list = list.filter(p => { const e = effectivePrice(p); return e != null && e >= priceMin; });
  if (priceMax !== null && Number.isFinite(priceMax)) list = list.filter(p => { const e = effectivePrice(p); return e != null && e <= priceMax; });
  const pr = p => effectivePrice(p);
  if (sort === 'low') list = [...list].sort((a, b) => (pr(a) ?? Infinity) - (pr(b) ?? Infinity));
  else if (sort === 'high') list = [...list].sort((a, b) => (pr(b) ?? -Infinity) - (pr(a) ?? -Infinity));
  else if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  else if (sort === 'new') list = [...list].sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
  else if (sort === 'avail') list = [...list].sort((a, b) => (productStock(a) === 0 ? 1 : 0) - (productStock(b) === 0 ? 1 : 0));
  else if (sort === 'rating') list = [...list].sort((a, b) =>
    ((ratings[b.id]?.avg || 0) - (ratings[a.id]?.avg || 0))
    || ((ratings[b.id]?.count || 0) - (ratings[a.id]?.count || 0)));
  else if (sort === 'sale') list = [...list].sort((a, b) => discountPct(b) - discountPct(a));
  return list;
}

// ---------- السلة بمتغيرات ----------
export const variantKey = (id, v) => `${id}|${v?.sku || ''}|${v?.color || ''}|${v?.size || ''}`;
export class Cart {
  constructor(items = []) { this.items = new Map(); for (const i of items) this.items.set(i.key, i); }
  add(product, variant, qty = 1) {
    if (!product?.id || !Number.isInteger(qty) || qty < 1 || qty > 99) return { ok: false, error: 'كمية غير صحيحة' };
    // بلا متغير محدد (زر البطاقة): أول متغير متوفر، لا أول متغير ولو نافداً
    const v = variant || firstAvailableVariant(product)
      || { sku: product.sku || '', color: '', size: '', price: null, stock: null };
    const stock = variantStock(product, v);
    if (stock !== null && stock !== undefined && stock <= 0) return { ok: false, error: 'نفد من المخزون' };
    const key = variantKey(product.id, v);
    const cur = this.items.get(key);
    const inCartVariant = cur ? cur.qty : 0;
    if (stock != null && inCartVariant + qty > stock)
      return { ok: false, error: `المتوفر من هذا المتغير ${stock} فقط` };
    const totalStock = productStock(product);
    const inCartProduct = [...this.items.values()].filter(i => i.id === product.id).reduce((a, i) => a + i.qty, 0);
    if (totalStock != null && inCartProduct + qty > totalStock)
      return { ok: false, error: `المتوفر من المنتج ${totalStock} فقط` };
    this.items.set(key, { key, id: product.id, name: product.name, icon: product.icon, bg: product.bg,
      img: product.img || '', sku: v.sku || product.sku || '', color: v.color || '', size: v.size || '',
      price: variantPrice(product, v), qty: Math.min(99, inCartVariant + qty) });
    return { ok: true };
  }
  setQty(key, qty, product) {
    const cur = this.items.get(key); if (!cur) return false;
    if (!Number.isInteger(qty) || qty < 0 || qty > 99) return false;
    if (qty === 0) { this.items.delete(key); return true; }
    if (product) {
      const v = product.variants?.find(x => variantKey(product.id, x) === key);
      const stock = v ? variantStock(product, v) : productStock(product);
      if (stock != null && qty > stock) return false;
    }
    cur.qty = qty; return true;
  }
  get count() { return [...this.items.values()].reduce((a, i) => a + i.qty, 0); }
  toJSON() { return [...this.items.values()].map(i => ({ ...i })); }
  clear() { this.items.clear(); }
}

// ---------- الكوبونات بحدود ----------
export function validateCoupon(coupon, subtotal, now = new Date(), customerUsed = 0) {
  if (!coupon) return { ok: false, error: 'رمز الكوبون غير صحيح' };
  if (coupon.active === false) return { ok: false, error: 'هذا الكوبون موقوف' };
  const t = now.getTime();
  if (coupon.startsAt && t < new Date(coupon.startsAt).getTime()) return { ok: false, error: 'الكوبون لم يبدأ بعد' };
  if (coupon.endsAt && t > new Date(coupon.endsAt).getTime()) return { ok: false, error: 'انتهت صلاحية الكوبون' };
  if (subtotal === null || subtotal === undefined)
    return { ok: false, error: 'يُحسب الخصم بعد تأكيد أسعار المنتجات عند الطلب' };
  if (coupon.minSubtotal != null && subtotal < coupon.minSubtotal)
    return { ok: false, error: `الكوبون لطلبات من ${fmtMoney(coupon.minSubtotal)} فأكثر` };
  if (coupon.usageLimit != null && (coupon.usedCount || 0) >= coupon.usageLimit)
    return { ok: false, error: 'استُنفد عدد مرات استخدام الكوبون' };
  if (coupon.perCustomerLimit != null && customerUsed >= coupon.perCustomerLimit)
    return { ok: false, error: 'استخدمت هذا الكوبون بالحد المسموح لك' };
  let discount = coupon.type === 'percent'
    ? subtotal * Math.min(100, Math.max(0, Number(coupon.value) || 0)) / 100
    : Math.max(0, Number(coupon.value) || 0);
  if (coupon.maxDiscount != null) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(Math.round(discount * 100) / 100, subtotal);
  if (discount <= 0) return { ok: false, error: 'الكوبون بلا قيمة خصم' };
  return { ok: true, discount, code: coupon.code };
}
export function normalizeCoupon(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const code = cleanText(String(raw.code || ''), 30).toUpperCase();
  if (!code) return null;
  return { code, type: raw.type === 'fixed' ? 'fixed' : 'percent',
    value: Math.max(0, Number(raw.value) || 0),
    minSubtotal: numOrNull(raw.minSubtotal), maxDiscount: numOrNull(raw.maxDiscount),
    startsAt: cleanText(raw.startsAt || '', 30), endsAt: cleanText(raw.endsAt || '', 30),
    usageLimit: numOrNull(raw.usageLimit), usedCount: Math.max(0, Number(raw.usedCount) || 0),
    perCustomerLimit: numOrNull(raw.perCustomerLimit), active: raw.active !== false };
}

// ---------- التوصيل والإجمالي (لا رقم مخترع) ----------
export function deliveryFor(delivery, city) {
  const c = normalizeAr(city || '');
  if (!c || !delivery || typeof delivery !== 'object') return null;
  const keys = Object.keys(delivery);
  for (const k of keys) if (normalizeAr(k) === c) return delivery[k];
  for (const k of keys) { const nk = normalizeAr(k);
    if (nk.length >= 3 && (c.includes(nk) || nk.includes(c))) return delivery[k]; }
  return null;
}
export function totalsFor(items, delivery, city, generalEta = '', couponResult = null) {
  let total = 0, allPriced = true, count = 0;
  for (const it of items || []) {
    count += it.qty || 1;
    if (it.price === null || it.price === undefined) allPriced = false;
    else total += it.price * (it.qty || 1);
  }
  const itemsTotal = allPriced ? Math.round(total * 100) / 100 : null;
  const discount = couponResult?.ok ? couponResult.discount : 0;
  const d = deliveryFor(delivery, city);
  const fee = d && d.fee !== null && d.fee !== undefined && Number.isFinite(Number(d.fee)) ? Number(d.fee) : null;
  return { count, itemsTotal, allPriced, discount,
    fee, eta: (d && d.eta) || generalEta || '',
    grand: (itemsTotal !== null && fee !== null)
      ? Math.round((itemsTotal - discount + fee) * 100) / 100 : null };
}

// ---------- الطلب: مرجع ومفتاح منع تكرار وحالات منفصلة ----------
const REF_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function makeOrderRef(rand = Math.random) {
  return 'MV2-' + Array.from({ length: 6 }, () => REF_CHARS[Math.floor(rand() * REF_CHARS.length)]).join('');
}
export function makeIdempotencyKey(rand = Math.random) {
  return 'idem-' + Array.from({ length: 16 }, () => REF_CHARS[Math.floor(rand() * REF_CHARS.length)]).join('');
}
// محاكاة/حارس منع التكرار: نفس المفتاح لا ينتج طلبين
export class IdempotencyGuard {
  constructor(seen = {}) { this.seen = new Map(Object.entries(seen)); }
  claim(key, ref) {
    if (this.seen.has(key)) return { duplicate: true, ref: this.seen.get(key) };
    this.seen.set(key, ref); return { duplicate: false, ref };
  }
  toJSON() { return Object.fromEntries([...this.seen].slice(-100)); }
}

export const ORDER_STATUS = {
  pending_send: 'بانتظار إرسال الطلب للمجمع', new: 'جديد',
  awaiting_transfer: 'بانتظار تأكيد التحويل', transferred: 'تم تأكيد دخول المبلغ',
  confirmed: 'مؤكد وجارٍ التجهيز', phone_no_answer: 'الهاتف لا يرد',
  out_of_stock: 'نفدت القطعة', delivered: 'تم التسليم',
  refunded: 'تم الإرجاع', cancelled: 'ملغي',
};
export const statusLabel = st => ORDER_STATUS[st] || String(st || '—');

// حالات منفصلة: تنفيذ / دفع / شحنة — مشتقة من حالة hoor_orders القائمة
export function deriveStates(status, payload = {}, courierStage = '') {
  const pay = payload.paymentMethod === 'cod' ? 'cod' : 'transfer';
  const paid = ['transferred', 'delivered'].includes(status) ||
    (payload.history || []).some(h => h.status === 'transferred') ||
    (status === 'confirmed' && pay === 'transfer');
  const fulfillment = { pending_send: 'بانتظار الإرسال', new: 'استُلم الطلب',
    awaiting_transfer: 'استُلم — بانتظار الدفع', transferred: 'استُلم — جارٍ التحضير',
    confirmed: 'يُجهَّز الآن', phone_no_answer: 'تعذّر الاتصال بك',
    out_of_stock: 'قطعة نافدة — بانتظار اتفاق', delivered: 'اكتمل',
    refunded: 'أُرجع المبلغ', cancelled: 'ملغي' }[status] || statusLabel(status);
  const payment = status === 'refunded' ? 'تم الإرجاع'
    : status === 'cancelled' && paid ? 'مدفوع — بانتظار رد المبلغ'
    : pay === 'cod' ? (status === 'delivered' ? 'مدفوع عند الاستلام' : 'الدفع عند الاستلام')
    : paid ? 'مدفوع ومؤكد'
    : status === 'cancelled' ? 'لم يُدفع'
    : 'بانتظار تأكيد التحويل';
  const shipment = status === 'delivered' ? 'سُلّمت'
    : status === 'cancelled' ? 'أُلغيت'
    : status === 'refunded' ? 'أُرجعت'
    : courierStage === 'on_way' ? 'في الطريق إليك'
    : courierStage === 'picked_up' ? 'مع المندوب'
    : courierStage === 'assigned' ? 'عُيّن مندوب'
    : status === 'confirmed' ? 'تُجهَّز للشحن'
    : 'لم تُشحن بعد';
  return { fulfillment, payment, shipment, paid };
}

export function buildOrder({ ref, idempotencyKey, items, customer, paymentMethod, bank,
  pricing, coupon, accountEmail, now = new Date() }) {
  const createdAt = now.toISOString();
  const initialStatus = paymentMethod === 'cod' ? 'new' : 'awaiting_transfer';
  const lines = ['طلب شراء جديد — منزلية حور العين', `رقم الطلب: ${ref}`, '————————————',
    ...items.map((i, n) => `${n + 1}. ${i.name}${i.color ? ' — ' + i.color : ''}${i.size ? ' (' + i.size + ')' : ''}${i.sku ? ' [' + i.sku + ']' : ''} × ${i.qty}`),
    `عدد القطع: ${pricing.count}`,
    `المنتجات: ${pricing.allPriced ? fmtMoney(pricing.itemsTotal) : 'السعر يُؤكد عند الطلب'}`,
    ...(pricing.discount ? [`خصم الكوبون ${coupon?.code || ''}: −${fmtMoney(pricing.discount)}`] : []),
    `التوصيل (${customer.city}): ${pricing.fee !== null ? fmtMoney(pricing.fee) : 'يُؤكد عند الطلب'}`,
    ...(pricing.grand !== null ? [`المجموع: ${fmtMoney(pricing.grand)}`] : []),
    ...(pricing.eta ? [`وقت التوصيل المتوقع: ${pricing.eta}`] : []),
    '————————————', `الاسم: ${customer.name}`, `الهاتف: ${customer.phone}`, `المدينة: ${customer.city}`,
    ...(customer.address ? [`العنوان: ${customer.address}`] : []),
    ...(customer.note ? [`ملاحظات: ${customer.note}`] : []),
    '————————————',
    paymentMethod === 'cod' ? 'الدفع: عند الاستلام' : `مصرف التحويل: ${bank}`,
    `حالة الطلب: ${statusLabel(initialStatus)}`];
  const payload = { store: 'منزلية حور العين', channel: 'manzelia-v2', ref, date: createdAt,
    idempotencyKey,
    items: items.map(i => ({ id: i.id, name: i.name, sku: i.sku || '', color: i.color || '',
      size: i.size || '', qty: i.qty, price: i.price ?? null })),
    pricing, coupon: coupon?.ok ? { code: coupon.code, discount: coupon.discount } : null,
    paymentMethod, bank: paymentMethod === 'cod' ? '' : bank,
    customer: { name: customer.name, phone: customer.phone, secondContact: '', city: customer.city,
      address: customer.address || '', location: '', notes: customer.note || '',
      email: accountEmail || '' },
    gift: null, schedule: null, familyName: '', contributors: [],
    text: lines.join('\n'),
    history: [{ status: initialStatus, at: createdAt, note: 'تم استلام طلبك' }],
    customerChoice: '' };
  payload.mv2 = deriveStates(initialStatus, payload);
  return { ref, status: initialStatus, payload };
}

// حارس انتقالات الإدارة — الوصل لا يثبت الدفع، ولا تجهيز قبل تأكيد المبلغ (تحويل)
export function transitionError(order, target) {
  const status = order.status, payload = order.payload || {};
  if (status === target) return 'same';
  const { paid } = deriveStates(status, payload);
  const cod = payload.paymentMethod === 'cod';
  const RANK = { new: 0, awaiting_transfer: 1, transferred: 2, confirmed: 3, delivered: 4 };
  if (target in RANK && status in RANK && RANK[target] < RANK[status])
    return 'هذه الخطوة تمت أصلاً — لا تكرار لها.';
  if (status === 'refunded') return 'هذا الطلب أُرجع مبلغه وانتهى، فلا حالة بعده.';
  if (status === 'cancelled' && paid && !['transferred', 'refunded'].includes(target))
    return 'طلب ملغي مدفوع: إعادته إلى «تم تأكيد دخول المبلغ» أو «تم الإرجاع» فقط.';
  if (status === 'cancelled' && !paid && !['new', 'awaiting_transfer'].includes(target))
    return 'الطلب ملغي. أعده أولاً إلى «جديد» أو «بانتظار تأكيد التحويل».';
  if (paid && ['new', 'awaiting_transfer'].includes(target))
    return 'هذا الطلب مدفوع ومؤكد، فلا يعود إلى «جديد» أو «بانتظار تأكيد التحويل».';
  if (status === 'delivered' && target !== 'refunded')
    return 'الطلب سُلّم وانتهى. الحالة الوحيدة بعده «تم الإرجاع».';
  if (!cod && ['confirmed', 'delivered'].includes(target) && !paid)
    return 'لا تجهيز ولا تسليم قبل تأكيد دخول المبلغ في حسابك — الوصل وحده لا يثبت الدفع.';
  if (cod && target === 'awaiting_transfer')
    return 'طلب الدفع عند الاستلام لا ينتظر تحويلاً.';
  if (target === 'refunded' && !paid && !cod)
    return 'لم يُؤكَّد دخول مبلغه بعد، فلا إرجاع. إن لم يدخل المبلغ فاجعله «ملغي».';
  if (target === 'refunded' && cod && status !== 'delivered')
    return 'طلب عند الاستلام لم يُسلَّم بعد — ألغه بدل الإرجاع.';
  return '';
}
export const canCustomerCancel = status =>
  ['pending_send', 'new', 'awaiting_transfer'].includes(status);
export const canCustomerReturn = status => status === 'delivered';

// رمز الاستلام المشتق: نفس اشتقاق مجمع حور العين
export function deliveryCode(ref, phone) {
  const p = String(phone || '').replace(/\D/g, '').slice(-9);
  const str = String(ref || '') + '|' + p; let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
  return String(1000 + (h % 9000));
}

// ---------- صلاحيات الإدارة ----------
export const ROLES = {
  owner: { label: 'المالك', can: ['orders', 'status', 'chat', 'products', 'coupons', 'delivery', 'policies', 'admins', 'reports', 'couriers', 'reviews', 'questions', 'audit'] },
  manager: { label: 'مدير متجر', can: ['orders', 'status', 'chat', 'products', 'coupons', 'delivery', 'reports', 'couriers', 'reviews', 'questions'] },
  support: { label: 'دعم', can: ['orders', 'chat'] },
};
export function resolveRole(email, admins) {
  const e = String(email || '').trim().toLowerCase();
  if (!e) return null;
  const hit = (admins || []).find(a => String(a.email || '').trim().toLowerCase() === e);
  return hit && ROLES[hit.role] ? hit.role : null;
}
export const canDo = (role, action) => !!ROLES[role]?.can.includes(action);

// ---------- تقارير حقيقية من الطلبات الواصلة فقط ----------
export function buildReports(orders, products, now = new Date(), lowThreshold = 5) {
  const day = 864e5, t = now.getTime();
  const byStatus = {}, top = {}, couponUsage = {}, byCity = {}, revenue = {}, phones = {};
  const localDay = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
    + '-' + String(d.getDate()).padStart(2, '0');
  const daily = Array.from({length:14},(_,i)=>{const d=new Date(now);d.setDate(d.getDate()-(13-i));
    return {date:localDay(d),orders:0,paid:0};});
  const dailyMap = Object.fromEntries(daily.map(d=>[d.date,d]));
  let pieces = 0, paidSum = 0, paidCount = 0, today = 0, last7 = 0, last30 = 0,
    todayPaid = 0, cod = 0, transfer = 0, cancelled = 0, refunded = 0;
  for (const o of orders || []) {
    byStatus[o.status] = (byStatus[o.status] || 0) + 1;
    const p = o.payload || {}, pr = p.pricing || {};
    const created = new Date(o.created_at || p.date || 0).getTime();
    const { paid } = deriveStates(o.status, p);
    const amount = pr.grand ?? pr.itemsTotal;
    if (created && t - created < day && new Date(created).toDateString() === now.toDateString()) today++;
    if (created && t - created < 7 * day) last7++;
    if (created && t - created < 30 * day) last30++;
    if (p.paymentMethod === 'cod') cod++; else transfer++;
    if (o.status === 'cancelled') cancelled++;
    if (o.status === 'refunded') refunded++;
    if (paid && amount !== null && amount !== undefined) {
      paidSum += amount; paidCount++;
      if (created && new Date(created).toDateString() === now.toDateString()) todayPaid += amount;
    }
    if (!['cancelled', 'refunded'].includes(o.status)) for (const i of p.items || []) {
      pieces += i.qty || 1;
      top[i.name] = (top[i.name] || 0) + (i.qty || 1);
    }
    if (p.coupon?.code) couponUsage[p.coupon.code] = (couponUsage[p.coupon.code] || 0) + 1;
    const city = p.customer?.city || 'غير محددة';
    byCity[city] = byCity[city] || {orders:0,paid:0}; byCity[city].orders++;
    if (paid && amount != null) byCity[city].paid = Math.round((byCity[city].paid+amount)*100)/100;
    const ph = p.customer?.phone; if (ph) phones[ph]=(phones[ph]||0)+1;
    const dk = created ? localDay(new Date(created)) : '';
    if (dailyMap[dk]) { dailyMap[dk].orders++; if (paid && amount != null) dailyMap[dk].paid=Math.round((dailyMap[dk].paid+amount)*100)/100; }
    for (const i of p.items || []) if (paid && i.price != null)
      revenue[i.name]=Math.round(((revenue[i.name]||0)+i.price*(i.qty||1))*100)/100;
  }
  const lowStock = lowStockList(products, lowThreshold);
  return { total: (orders || []).length, today, last7, last30, byStatus, pieces,
    paidSum: Math.round(paidSum * 100) / 100, paidCount,
    todayPaid: Math.round(todayPaid * 100) / 100, cod, transfer, cancelled, refunded,
    topProducts: Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 10)
      .map(([name, qty]) => ({ name, qty })),
    couponUsage, lowStock, daily,
    byCity: Object.entries(byCity).sort((a,b)=>b[1].orders-a[1].orders).map(([city,v])=>({city,...v})),
    topRevenue: Object.entries(revenue).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([name,amount])=>({name,amount})),
    avgPaid: paidCount ? Math.round(paidSum/paidCount*100)/100 : 0,
    cancelRate: (orders||[]).length ? Math.round(cancelled/(orders||[]).length*1000)/10 : 0,
    repeatCustomers: Object.values(phones).filter(n=>n>1).length,
    customers: Object.keys(phones).length };
}

// ---------- تهريب XSS ----------
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// خصم/إرجاع مخزون عند قبول الطلب أو إلغائه — نقي وقابل للاختبار، لا ينزل تحت الصفر
export function applyStockDelta(products, items, sign) {
  const next = JSON.parse(JSON.stringify(products || []));
  let changed = false; const missing = [];
  for (const i of items || []) {
    const p = next.find(x => x.id === i.id);
    if (!p) { missing.push(i.name || i.id); continue; }
    const qty = Math.max(0, Math.floor(i.qty || 0)); if (!qty) continue;
    const v = (p.variants || []).find(x => (i.sku && x.sku === i.sku) ||
      ((x.color||'') === (i.color||'') && (x.size||'') === (i.size||'')));
    if (v && v.stock !== null && v.stock !== undefined) {
      v.stock = Math.max(0, v.stock + sign * qty); changed = true;
    } else if (p.stock !== null && p.stock !== undefined) {
      p.stock = Math.max(0, p.stock + sign * qty); changed = true;
    }
  }
  return { products: next, changed, missing };
}

// ---------- تنبيه انخفاض مخزون (منتج ومتغير) بحد يحرره المالك ----------
export function lowStockList(products, threshold = 5) {
  const t = Number.isFinite(Number(threshold)) ? Math.max(0, Math.floor(Number(threshold))) : 5;
  const out = [];
  for (const p of products || []) {
    if (p.active === false) continue;
    const vars = (p.variants || []).filter(v => v.stock !== null && v.stock !== undefined);
    if (vars.length) {
      for (const v of vars) if (v.stock <= t)
        out.push({ id: p.id, name: p.name + ([v.color, v.size].filter(Boolean).length
          ? ' — ' + [v.color, v.size].filter(Boolean).join(' · ') : ''), stock: v.stock });
    } else {
      const s = productStock(p);
      if (s !== null && s !== undefined && s <= t) out.push({ id: p.id, name: p.name, stock: s });
    }
  }
  return out.sort((a, b) => a.stock - b.stock);
}

// ---------- تصدير CSV آمن من حقن الصيغ ----------
export function csvCell(x) {
  let v = String(x ?? '');
  if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
  return '"' + v.replace(/"/g, '""') + '"';
}
export function ordersCsv(orders) {
  const head = ['المرجع', 'التاريخ', 'الزبون', 'الهاتف', 'المدينة', 'الحالة', 'الدفع',
    'المنتجات', 'المجموع', 'الكوبون'];
  const rows = (orders || []).map(o => { const p = o.payload || {}, c = p.customer || {};
    return [o.ref, o.created_at, c.name || '', c.phone || '', c.city || '', statusLabel(o.status),
      p.paymentMethod === 'cod' ? 'عند الاستلام' : 'تحويل',
      (p.items || []).map(i => `${i.name} × ${i.qty}`).join('، '),
      p.pricing?.grand ?? '', p.coupon?.code || ''].map(csvCell).join(','); });
  return [head.map(csvCell).join(','), ...rows].join('\n');
}
export function reportsCsv(r) {
  const lines = [['تقرير منزلية حور العين', new Date().toISOString().slice(0, 10)],
    ['طلبات واصلة', r.total], ['طلبات اليوم', r.today], ['آخر 7 أيام', r.last7],
    ['آخر 30 يوماً', r.last30], ['مبالغ مؤكد دخولها', r.paidSum],
    ['متوسط الطلب المؤكد', r.avgPaid], ['نسبة الإلغاء ٪', r.cancelRate],
    ['زبائن', r.customers], ['زبائن كرروا الطلب', r.repeatCustomers], [],
    ['اليوم', 'طلبات', 'محصّل مؤكد'],
    ...r.daily.map(d => [d.date, d.orders, d.paid]), [],
    ['المدينة', 'طلبات', 'محصّل مؤكد'],
    ...r.byCity.map(x => [x.city, x.orders, x.paid]), [],
    ['الحالة', 'عدد'],
    ...Object.entries(r.byStatus).map(([s, n]) => [statusLabel(s), n]), [],
    ['الأكثر طلباً', 'قطع'],
    ...r.topProducts.map(x => [x.name, x.qty]), [],
    ['الأعلى إيراداً مؤكداً', 'د.ل'],
    ...r.topRevenue.map(x => [x.name, x.amount])];
  return lines.map(row => row.map(csvCell).join(',')).join('\n');
}

// ---------- تقييمات مشترين مؤهلين فقط (طلب مسلّم فيه المنتج) ----------
export function validateReview(input) {
  const rating = Number(input?.rating);
  const text = cleanText(input?.text || '', 500);
  const name = cleanText(input?.name || '', 60);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return { ok: false, error: 'اختر تقييمك من نجمة إلى خمس' };
  if (text.length < 3) return { ok: false, error: 'اكتب كلمة عن تجربتك' };
  return { ok: true, value: { rating, text, name: name.split(' ')[0] || 'زبون' } };
}
export function normalizeReview(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const v = validateReview(raw);
  if (!v.ok || !cleanText(String(raw.productId || ''), 60)) return null;
  return { id: cleanText(String(raw.id || raw.inquiryRef || ''), 60),
    productId: cleanText(String(raw.productId), 60), rating: v.value.rating,
    text: v.value.text, name: v.value.name,
    orderRef: cleanText(String(raw.orderRef || ''), 30),
    verified: !!raw.verified, at: cleanText(String(raw.at || ''), 40) };
}
export function reviewSummary(reviews, productId) {
  const list = (reviews || []).filter(r => r.productId === productId);
  if (!list.length) return { count: 0, avg: 0, list: [] };
  const avg = Math.round(list.reduce((a, r) => a + r.rating, 0) / list.length * 10) / 10;
  return { count: list.length, avg, list };
}
export function eligibleReviewOrder(myOrders, productId, reviewedKeys = [], approved = []) {
  const done = new Set([...reviewedKeys,
    ...(approved || []).filter(r => r.productId === productId).map(r => r.orderRef + '|' + productId)]);
  return (myOrders || []).find(o => o.status === 'delivered'
    && (o.items || []).some(i => i.id === productId)
    && !done.has(o.code + '|' + productId)) || null;
}

// ---------- سجل عمليات الإدارة ----------
export function auditEntry(actor, role, action, detail = '', now = new Date()) {
  return { at: now.toISOString(), actor: cleanText(String(actor || ''), 80),
    role: cleanText(String(role || ''), 20), action: cleanText(String(action || ''), 80),
    detail: cleanText(String(detail || ''), 200) };
}
export function appendAudit(log, entry, cap = 200) {
  return [...(Array.isArray(log) ? log : []), entry].slice(-cap);
}

// ---------- عناوين محفوظة ----------
export function validateAddress(input) {
  const a = { label: cleanText(input?.label || '', 30), name: cleanText(input?.name || '', 60),
    phone: cleanText(input?.phone || '', 20).replace(/[\s-]/g, ''),
    city: cleanText(input?.city || '', 40), address: cleanText(input?.address || '', 200) };
  if (a.name.length < 2) return { ok: false, error: 'اكتب الاسم' };
  if (a.city.length < 2) return { ok: false, error: 'اكتب المدينة' };
  if (a.phone && !/^(\+?218|00218|0)?9[1-9]\d{7}$/.test(a.phone))
    return { ok: false, error: 'رقم هاتف ليبي غير صحيح' };
  return { ok: true, value: a };
}
export const addressKey = a => [a?.phone || '', a?.city || '', a?.address || ''].join('|');


// ---------- أسئلة المنتج (يسأل الزبون، يجيب المجمع، لا يُنشر إلا بعد المراجعة) ----------
export function validateQuestion(input) {
  const q = cleanText(input?.question || '', 400);
  const name = cleanText(input?.name || '', 60);
  const phone = cleanText(input?.phone || '', 20).replace(/[\s-]/g, '');
  if (q.length < 4) return { ok: false, error: 'اكتب سؤالك عن المنتج' };
  if (phone && !/^(\+?218|00218|0)?9[1-9]\d{7}$/.test(phone))
    return { ok: false, error: 'رقم هاتف ليبي غير صحيح' };
  return { ok: true, value: { question: q, name: name.split(' ')[0] || 'زبون', phone } };
}
export function normalizeQa(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const productId = cleanText(String(raw.productId || ''), 60);
  const question = cleanText(raw.question || '', 400);
  const answer = cleanText(raw.answer || '', 600);
  if (!productId || question.length < 4 || answer.length < 2) return null;
  return { id: cleanText(String(raw.id || ''), 60), productId, question, answer,
    name: cleanText(raw.name || '', 60).split(' ')[0] || 'زبون',
    at: cleanText(String(raw.at || ''), 40) };
}

// ---------- مقارنة منتجات (بيانات حقيقية فقط) ----------
export function compareRows(products, reviews = []) {
  const cell = v => (v === null || v === undefined || v === '') ? '—' : String(v);
  const rows = [
    ['السعر', p => priceLabel(p)],
    ['قبل الخصم', p => p.oldPrice ? fmtMoney(p.oldPrice) : '—'],
    ['التوفر', p => stockLabel(p)],
    ['القسم', p => catName(p.cat)],
    ['الخامة', p => cell(p.material)],
    ['المواصفات', p => cell(p.spec)],
    ['وحدة البيع', p => cell(p.unit)],
    ['المتغيرات', p => (p.variants || []).filter(v => v.color || v.size)
      .map(v => [v.color, v.size].filter(Boolean).join(' · ')).join('، ') || '—'],
    ['تقييم المشترين', p => { const r = reviewSummary(reviews, p.id);
      return r.count ? `★ ${r.avg} (${r.count})` : 'لا تقييم معتمد بعد'; }],
  ];
  return rows.map(([label, f]) => ({ label, values: (products || []).map(f) }));
}

// ---------- اقتراحات بحث من الكتالوج الحقيقي ----------
export function searchSuggestions(products, query, limit = 6) {
  const q = normalizeAr(cleanText(query, 80));
  if (q.length < 2) return [];
  const out = [];
  for (const p of products || []) {
    if (p.active === false) continue;
    if (normalizeAr(p.name).includes(q) && !out.includes(p.name)) out.push(p.name);
    const c = catName(p.cat);
    if (c && normalizeAr(c).includes(q) && !out.includes(c)) out.push(c);
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}

// ---------- مدن التوصيل المسعّرة من المالك فقط ----------
export function deliveryCities(delivery) {
  if (!delivery || typeof delivery !== 'object') return [];
  return Object.entries(delivery)
    .filter(([, d]) => d && (d.fee !== null && d.fee !== undefined && Number.isFinite(Number(d.fee)) || d.eta))
    .map(([city, d]) => ({ city, fee: d.fee != null && Number.isFinite(Number(d.fee)) ? Number(d.fee) : null,
      eta: cleanText(d.eta || '', 80) }))
    .sort((a, b) => a.city.localeCompare(b.city, 'ar'));
}

// ---------- بحث/فلترة طلبات الإدارة ----------
export function filterAdminOrders(orders, query = '', status = '') {
  const q = normalizeAr(cleanText(query, 80));
  const digits = String(query || '').replace(/\D/g, '');
  return (orders || []).filter(o => {
    if (status && o.status !== status) return false;
    if (!q && !digits) return true;
    const p = o.payload || {}, c = p.customer || {};
    const hay = normalizeAr(`${o.ref} ${c.name || ''} ${c.city || ''} ${(p.items || []).map(i => i.name).join(' ')}`);
    return (q && hay.includes(q))
      || (digits.length >= 4 && String(c.phone || '').replace(/\D/g, '').includes(digits));
  });
}

// ---------- نسخ منتج (مخفي وبلا SKU حتى لا يتكرر ولا يُنشر بالخطأ) ----------
export function duplicateProduct(p, newId) {
  const copy = JSON.parse(JSON.stringify(p || {}));
  copy.id = cleanText(String(newId || ''), 60);
  copy.name = cleanText((copy.name || 'منتج') + ' — نسخة', 80);
  copy.sku = ''; copy.active = false;
  copy.variants = (copy.variants || []).map(v => ({ ...v, sku: '' }));
  return normalizeProduct(copy);
}

// ---------- نص فاتورة طلب (طباعة/نسخ — أرقام الطلب نفسه فقط) ----------
export function buildInvoiceText({ ref, date, customer = {}, items = [], pricing = {},
  paymentMethod = '', bank = '', status = '' }) {
  const lines = ['منزلية حور العين — فاتورة طلب', `رقم الطلب: ${ref || ''}`];
  if (date) lines.push(`التاريخ: ${date}`);
  if (customer.name) lines.push(`الزبون: ${customer.name}`);
  if (customer.phone) lines.push(`الهاتف: ${customer.phone}`);
  if (customer.city) lines.push(`المدينة: ${customer.city}`);
  if (customer.address) lines.push(`العنوان: ${customer.address}`);
  lines.push('————————————');
  (items || []).forEach((i, n) => lines.push(
    `${n + 1}. ${i.name}${i.color ? ' — ' + i.color : ''}${i.size ? ' (' + i.size + ')' : ''} × ${i.qty}` +
    (i.price !== null && i.price !== undefined ? ` = ${fmtMoney(i.price * i.qty)}` : ' — السعر يُؤكد عند الطلب')));
  lines.push('————————————');
  lines.push(`المنتجات: ${pricing.itemsTotal != null ? fmtMoney(pricing.itemsTotal) : 'يُؤكد عند الطلب'}`);
  if (pricing.discount) lines.push(`خصم الكوبون: −${fmtMoney(pricing.discount)}`);
  lines.push(`التوصيل: ${pricing.fee != null ? fmtMoney(pricing.fee) : 'يُؤكد عند الطلب'}`);
  lines.push(`المجموع: ${pricing.grand != null ? fmtMoney(pricing.grand) : 'يُؤكد عند الطلب'}`);
  lines.push(paymentMethod === 'cod' ? 'الدفع: عند الاستلام'
    : `الدفع: تحويل بنكي${bank ? ' — ' + bank : ''}`);
  if (status) lines.push(`الحالة: ${statusLabel(status)}`);
  return lines.join('\n');
}
