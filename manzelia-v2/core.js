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
// أرقام عربية ٠١٢٣ (ومشرقية ۰۱۲۳) وفاصلة عشرية عربية ٫ أو فاصلة , — تُطبَّع قبل أي تحقق
export function normalizeDigits(v) {
  return String(v ?? '')
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/٫/g, '.').replace(/٬/g, '');
}
export function parseAmount(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = normalizeDigits(v).trim().replace(/[\s_]/g, '');
  if (!s) return null;
  if (s.includes(',') && !s.includes('.')) s = s.replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const numOrNull = v => (v === '' || v == null ? null : parseAmount(v));
export const normalizePhone = v =>
  normalizeDigits(cleanText(String(v ?? ''), 24)).replace(/[\s\-()]/g, '');
export const validLibyanPhone = v => /^(\+?218|00218|0)?9[1-9]\d{7}$/.test(normalizePhone(v));
export const phoneKey = v => normalizePhone(v).replace(/\D/g, '').slice(-9);

export function validateCheckout(input) {
  const errors = {};
  const name = cleanText(input?.name, 60);
  const phone = normalizePhone(input?.phone);
  const altPhone = input?.altPhone ? normalizePhone(input.altPhone) : '';
  const fulfillment = input?.fulfillment === 'pickup' ? 'pickup' : 'delivery';
  const city = cleanText(input?.city, 40);
  const address = cleanText(input?.address || '', 200);
  const note = cleanText(input?.note || '', 300);
  const preferredTime = cleanText(input?.preferredTime || '', 80);
  const giftMessage = cleanText(input?.giftMessage || '', 300);
  const giftHidePrice = input?.giftHidePrice === true;
  let geo = null;
  if (input?.geo && (input.geo.lat !== '' && input.geo.lat != null)) {
    const lat = parseAmount(input.geo.lat), lng = parseAmount(input.geo.lng);
    const acc = parseAmount(input.geo.accuracy);
    if (lat === null || lng === null || lat < -90 || lat > 90 || lng < -180 || lng > 180)
      errors.geo = 'موقع GPS غير صحيح — أعد تحديده أو امسحه';
    else geo = { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6,
      ...(acc !== null && acc >= 0 ? { accuracy: Math.round(acc) } : {}) };
  }
  if (name.length < 2) errors.name = 'اكتب الاسم';
  if (!validLibyanPhone(phone)) errors.phone = 'رقم هاتف ليبي غير صحيح';
  if (altPhone && !validLibyanPhone(altPhone)) errors.altPhone = 'رقم الهاتف البديل غير صحيح';
  if (fulfillment === 'delivery' && city.length < 2) errors.city = 'اكتب المدينة';
  return { ok: !Object.keys(errors).length, errors,
    value: { name, phone, altPhone, fulfillment, city, address, note, preferredTime, giftMessage, giftHidePrice, geo } };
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
  const cleanImg = raw => { const r = String(raw || '').trim();
    return r.startsWith('data:image/') ? r.slice(0, 400000) : cleanText(r, 600); };
  const imgOk = x => !x || (/^(https:\/\/|data:image\/(jpeg|png|webp);base64,|\.\/[A-Za-z0-9._\-\/]+$)/.test(x)
    && !x.includes('..'));
  const img = cleanImg(input?.img);
  // معرض صور المنتج: حتى 6 صور حقيقية، الأولى هي الرئيسية (img) دائماً
  const imgs = [...new Set([img, ...(Array.isArray(input?.imgs) ? input.imgs.map(cleanImg) : [])]
    .filter(Boolean))].slice(0, 6);
  const variants = (Array.isArray(input?.variants) ? input.variants : [])
    .map(validateVariant).filter(Boolean).slice(0, 60);
  if (name.length < 2) errors.name = 'اسم المنتج قصير';
  if (!cat) errors.cat = 'اختر القسم';
  if (price !== null && (price < 0 || price > 1e7)) errors.price = 'سعر غير صحيح';
  if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 1e6)) errors.stock = 'مخزون غير صحيح';
  if (oldPrice !== null && (oldPrice < 0 || (price !== null && oldPrice <= price))) errors.oldPrice = 'السعر قبل الخصم يجب أن يكون أكبر من السعر';
  if (!imgs.every(imgOk)) errors.img = 'رابط صورة غير صحيح';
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
    variants, ...(imgs.length ? { img: imgs[0], imgs } : {}) } };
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
// مرادفات ليبية شائعة لأدوات المنزل — بحث «كاشيك» يجد «ملعقة» وهكذا
export const SEARCH_SYNONYMS = [
  ['مق','كوب','كاس','كأس'],['فنجان','فناجين'],['صحن','طبق','صحون','اطباق'],
  ['قدر','طنجرة','طنجره'],['مقلاة','طاوة','طاوه'],['ملعقة','كاشيك','ملاعق'],
  ['شوكة','فركيتة','فركيته'],['سكين','موس'],['ابريق','إبريق','براد'],
  ['منشر','نشر','تجفيف'],['سلة','سبت'],['طاولة','طاوله','ميز'],['مخدة','وسادة','مخده'],
  ['منشفة','فوطة','فوطه'],['بطانية','بطانيه','حرام'],['فرن','كوشة','كوشه'],
  ['مكنسة','مكنسه'],['ثلاجة','ثلاجه','فريزر'],['غسالة','غساله'],['خلاط','خلاطة'],
  ['كرسي','كراسي'],['سرير','تخت'],['خزانة','دولاب','خزانه'],['مرآة','مراية','مرايه'],
  ['سجادة','زربية','زربيه','سجاده'],['ستارة','ستاره'],['مصباح','لمبة','لمبه','ثريا'],
  ['صينية','صينيه','سفرة'],['علبة','علبه','حافظة'],['مصفاة','مصفاه','غربال'],
  ['مكواة','مكواه','حداد'],['دلو','سطل'],['جاروف','مجرفة'],['مبشرة','مبشره'],
].map(g => g.map(w => normalizeAr(w)));
export function tokenMatches(token, hay) {
  if (hay.includes(token)) return true;
  const group = SEARCH_SYNONYMS.find(g => g.includes(token));
  return !!group && group.some(w => hay.includes(w));
}
export function filterProducts(products, opts = {}) {
  const { query = '', cat = '', avail = '', sort = '', priceMin = null, priceMax = null,
    favOnly = false, favs = [], onSale = false, ratings = {} } = opts;
  const tokens = normalizeAr(cleanText(query, 80)).split(/\s+/).filter(Boolean);
  let list = (products || []).filter(p => p.active !== false);
  if (cat) list = list.filter(p => p.cat === cat);
  if (tokens.length) list = list.filter(p => {
    const hay = normalizeAr(`${p.name} ${p.desc || ''} ${p.spec || ''} ${p.material || ''} ${p.sku || ''} ${(p.variants || []).map(v => (v.color || '') + ' ' + (v.size || '') + ' ' + (v.sku || '')).join(' ')} ${catName(p.cat)}`);
    return tokens.every(t => tokenMatches(t, hay));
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
      // مجموع كل متغيرات المنتج في السلة لا يتجاوز مخزونه الكلي
      const total = productStock(product);
      if (total != null) {
        const others = [...this.items.values()]
          .filter(i => i.id === product.id && i.key !== key)
          .reduce((a, i) => a + i.qty, 0);
        if (others + qty > total) return false;
      }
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
  const code = normalizeDigits(cleanText(String(raw.code || ''), 30)).toUpperCase();
  if (!code) return null;
  return { code, type: raw.type === 'fixed' ? 'fixed' : 'percent',
    value: Math.max(0, parseAmount(raw.value) || 0),
    minSubtotal: numOrNull(raw.minSubtotal), maxDiscount: numOrNull(raw.maxDiscount),
    startsAt: cleanText(raw.startsAt || '', 30), endsAt: cleanText(raw.endsAt || '', 30),
    usageLimit: numOrNull(raw.usageLimit), usedCount: Math.max(0, parseAmount(raw.usedCount) || 0),
    perCustomerLimit: numOrNull(raw.perCustomerLimit), active: raw.active !== false };
}

// ---------- التوصيل والإجمالي (لا رقم مخترع) ----------
// مطابقة مدينة دقيقة بعد تطبيع المسافات والحروف — لا مطابقة جزئية تخترع رسماً لمدينة أخرى
export const cityKey = s => normalizeAr(String(s || '').replace(/\s+/g, ' '));
export function deliveryFor(delivery, city) {
  const c = cityKey(city);
  if (!c || !delivery || typeof delivery !== 'object' || Array.isArray(delivery)) return null;
  for (const k of Object.keys(delivery)) {
    if (cityKey(k) !== c) continue;
    const d = delivery[k];
    if (!d || typeof d !== 'object') return null;
    const fee = d.fee === null || d.fee === undefined || d.fee === '' ? null : parseAmount(d.fee);
    return { fee: (fee !== null && fee >= 0) ? fee : null, eta: cleanText(d.eta || '', 80) };
  }
  return null;
}
export function totalsFor(items, delivery, city, generalEta = '', couponResult = null, opts = {}) {
  let total = 0, allPriced = true, count = 0;
  for (const it of items || []) {
    count += it.qty || 1;
    if (it.price === null || it.price === undefined) allPriced = false;
    else total += it.price * (it.qty || 1);
  }
  const itemsTotal = allPriced ? Math.round(total * 100) / 100 : null;
  const discount = couponResult?.ok ? couponResult.discount : 0;
  const pickup = opts.fulfillment === 'pickup';
  const d = pickup ? null : deliveryFor(delivery, city);
  const fee = pickup ? 0 : (d ? d.fee : null);
  return { count, itemsTotal, allPriced, discount, fulfillment: pickup ? 'pickup' : 'delivery',
    fee, eta: pickup ? (opts.pickupHours || '') : ((d && d.eta) || generalEta || ''),
    grand: (itemsTotal !== null && fee !== null)
      ? Math.round((itemsTotal - discount + fee) * 100) / 100 : null };
}

// ---------- الطلب: مرجع ومفتاح منع تكرار وحالات منفصلة ----------
const REF_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
// مرجع أطول (10 رموز) أقل تصادماً بكثير — المراجع القديمة (6) تبقى مقروءة ومقبولة في التتبع
export function makeOrderRef(rand = Math.random) {
  return 'MV2-' + Array.from({ length: 10 }, () => REF_CHARS[Math.floor(rand() * REF_CHARS.length)]).join('');
}
export const isOrderRef = s => /^MV2-([A-Z0-9]{6}|[A-Z0-9]{10})$/.test(String(s || '').trim().toUpperCase());
export function makeIdempotencyKey(rand = Math.random) {
  return 'idem-' + Array.from({ length: 20 }, () => REF_CHARS[Math.floor(rand() * REF_CHARS.length)]).join('');
}
// حارس منع التكرار: لا يُطالَب بالمفتاح (claim) إلا بعد إرسال مؤكد أو دخول قائمة الانتظار،
// حتى لا يضيع طلب فشل إرساله ولم يدخل الانتظار. peek للفحص دون حجز.
export class IdempotencyGuard {
  constructor(seen = {}) {
    this.seen = new Map(Object.entries(
      (seen && typeof seen === 'object' && !Array.isArray(seen)) ? seen : {}));
  }
  peek(key) { return this.seen.has(key) ? { duplicate: true, ref: this.seen.get(key) } : null; }
  claim(key, ref) {
    if (this.seen.has(key)) return { duplicate: true, ref: this.seen.get(key) };
    this.seen.set(key, ref); return { duplicate: false, ref };
  }
  toJSON() { return Object.fromEntries([...this.seen].slice(-100)); }
}
// توقيع إتمام الطلب: يشمل السلة والزبون والكوبون والدفع والاستلام — أي تغيير = طلب جديد
export function checkoutSignature({ items = [], customer = {}, paymentMethod = '', bank = '',
  couponCode = '' } = {}) {
  return JSON.stringify({
    items: items.map(i => [i.key || i.id, i.qty, i.price ?? null]),
    name: customer.name || '', phone: phoneKey(customer.phone),
    altPhone: phoneKey(customer.altPhone), fulfillment: customer.fulfillment || 'delivery',
    city: cityKey(customer.city), address: customer.address || '',
    preferredTime: customer.preferredTime || '', giftMessage: customer.giftMessage || '',
    giftHidePrice: customer.giftHidePrice === true,
    geo: customer.geo ? [customer.geo.lat, customer.geo.lng] : null,
    paymentMethod, bank: paymentMethod === 'transfer' ? bank : '', couponCode: couponCode || '',
  });
}
// مقارنة لقطة إتمام الطلب قبل/بعد إعادة التحقق من أحدث إعدادات — تغيّر جوهري يوقف الزبون
export function checkoutChanges(before, after) {
  const changes = [];
  const bMap = new Map((before?.items || []).map(i => [i.key || i.id, i]));
  const aMap = new Map((after?.items || []).map(i => [i.key || i.id, i]));
  for (const [k, b] of bMap) {
    const a = aMap.get(k);
    if (!a) { changes.push(`«${b.name || 'منتج'}» لم يعد معروضاً وأُزيل من طلبك`); continue; }
    if (a.qty !== b.qty) changes.push(`كمية «${a.name || b.name}» أصبحت ${a.qty} حسب المتوفر الآن`);
    if ((a.price ?? null) !== (b.price ?? null))
      changes.push(a.price == null
        ? `سعر «${a.name || b.name}» أصبح يُؤكد عند الطلب`
        : `سعر «${a.name || b.name}» أصبح ${fmtMoney(a.price)}`);
  }
  for (const [k, a] of aMap) if (!bMap.has(k)) changes.push(`أُضيف «${a.name || 'منتج'}» إلى طلبك`);
  if ((before?.fee ?? null) !== (after?.fee ?? null))
    changes.push(after?.fee == null ? 'رسم التوصيل أصبح يُؤكد عند الطلب'
      : `رسم التوصيل أصبح ${fmtMoney(after.fee)}`);
  if ((before?.discount || 0) !== (after?.discount || 0))
    changes.push(after?.discount ? `خصم الكوبون أصبح ${fmtMoney(after.discount)}`
      : 'الكوبون لم يعد صالحاً لهذا الطلب فأُلغي خصمه');
  if (before?.fulfillment !== after?.fulfillment)
    changes.push('طريقة الاستلام تغيّرت — راجع طلبك');
  return changes;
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
  const shipment = status === 'delivered'
    ? (payload.fulfillment === 'pickup' ? 'استُلم من المجمع' : 'سُلّمت')
    : status === 'cancelled' ? 'أُلغيت'
    : status === 'refunded' ? 'أُرجعت'
    : payload.fulfillment === 'pickup' ? 'استلام من المجمع'
    : courierStage === 'on_way' ? 'في الطريق إليك'
    : courierStage === 'picked_up' ? 'مع المندوب'
    : courierStage === 'assigned' ? 'عُيّن مندوب'
    : status === 'confirmed' ? 'تُجهَّز للشحن'
    : 'لم تُشحن بعد';
  return { fulfillment, payment, shipment, paid };
}

export function buildOrder({ ref, idempotencyKey, items, customer, paymentMethod, bank,
  pricing, coupon, accountEmail, pickup = null, now = new Date() }) {
  const createdAt = now.toISOString();
  const initialStatus = paymentMethod === 'cod' ? 'new' : 'awaiting_transfer';
  const isPickup = customer.fulfillment === 'pickup';
  const geo = customer.geo || null;
  const lines = ['طلب شراء جديد — منزلية حور العين', `رقم الطلب: ${ref}`, '————————————',
    ...items.map((i, n) => `${n + 1}. ${i.name}${i.color ? ' — ' + i.color : ''}${i.size ? ' (' + i.size + ')' : ''}${i.sku ? ' [' + i.sku + ']' : ''} × ${i.qty}`),
    `عدد القطع: ${pricing.count}`,
    `المنتجات: ${pricing.allPriced ? fmtMoney(pricing.itemsTotal) : 'السعر يُؤكد عند الطلب'}`,
    ...(pricing.discount ? [`خصم الكوبون ${coupon?.code || ''}: −${fmtMoney(pricing.discount)}`] : []),
    isPickup ? `الاستلام: من المجمع${pickup?.place ? ' — ' + pickup.place : ''} (بلا رسم توصيل)`
      : `التوصيل (${customer.city}): ${pricing.fee !== null ? fmtMoney(pricing.fee) : 'يُؤكد عند الطلب'}`,
    ...(pricing.grand !== null ? [`المجموع: ${fmtMoney(pricing.grand)}`] : []),
    ...(pricing.eta ? [isPickup ? `مواعيد الاستلام: ${pricing.eta}` : `وقت التوصيل المتوقع: ${pricing.eta}`] : []),
    '————————————', `الاسم: ${customer.name}`, `الهاتف: ${customer.phone}`,
    ...(customer.altPhone ? [`هاتف بديل: ${customer.altPhone}`] : []),
    ...(isPickup ? [] : [`المدينة: ${customer.city}`]),
    ...(customer.address ? [`العنوان: ${customer.address}`] : []),
    ...(geo ? [`الموقع: https://www.google.com/maps?q=${geo.lat},${geo.lng}`] : []),
    ...(customer.preferredTime ? [`الوقت المفضّل: ${customer.preferredTime}`] : []),
    ...(customer.note ? [`ملاحظات: ${customer.note}`] : []),
    ...(customer.giftMessage ? [`🎁 رسالة هدية: ${customer.giftMessage}`] : []),
    ...(customer.giftHidePrice ? ['🎁 هدية: لا تضع السعر في الفاتورة المرسلة'] : []),
    '————————————',
    paymentMethod === 'cod' ? (isPickup ? 'الدفع: عند الاستلام من المجمع' : 'الدفع: عند الاستلام')
      : `مصرف التحويل: ${bank}`,
    `حالة الطلب: ${statusLabel(initialStatus)}`];
  const payload = { store: 'منزلية حور العين', channel: 'manzelia-v2', ref, date: createdAt,
    idempotencyKey, fulfillment: isPickup ? 'pickup' : 'delivery',
    ...(isPickup ? { pickup: { place: cleanText(pickup?.place || '', 200),
      hours: cleanText(pickup?.hours || '', 120) } } : {}),
    items: items.map(i => ({ id: i.id, name: i.name, sku: i.sku || '', color: i.color || '',
      size: i.size || '', qty: i.qty, price: i.price ?? null })),
    pricing, coupon: coupon?.ok ? { code: coupon.code, discount: coupon.discount } : null,
    paymentMethod, bank: paymentMethod === 'cod' ? '' : bank,
    customer: { name: customer.name, phone: customer.phone,
      secondContact: customer.altPhone || '', city: isPickup ? '' : customer.city,
      address: customer.address || '',
      location: geo ? `${geo.lat},${geo.lng}` : '',
      ...(geo ? { geo } : {}),
      preferredTime: customer.preferredTime || '',
      notes: customer.note || '', email: accountEmail || '' },
    gift: (customer.giftMessage || customer.giftHidePrice)
      ? { message: customer.giftMessage || '', hidePrice: customer.giftHidePrice === true } : null, schedule: null, familyName: '', contributors: [],
    text: lines.join('\n'),
    history: [{ status: initialStatus, at: createdAt, note: 'تم استلام طلبك' }],
    customerChoice: '' };
  payload.mv2 = deriveStates(initialStatus, payload);
  return { ref, status: initialStatus, payload };
}

// ---------- تأكيد سعر منظّم: المالك يكتب سعراً مؤكداً، الزبون يوافق/يرفض، لا تجهيز قبل الموافقة ----------
export function needsPriceConfirmation(payload = {}) {
  if (payload.priceConfirmation?.status === 'approved') return false;
  const items = payload.items || [];
  if (!items.length) return false; // طلب قديم بلا بنود مسجلة — لا نحجبه بأثر رجعي
  if (items.some(i => i.price === null || i.price === undefined)) return true;
  const pr = payload.pricing || {};
  if (payload.fulfillment !== 'pickup' && (pr.fee === null || pr.fee === undefined)) return true;
  return pr.grand === null || pr.grand === undefined;
}
export function validatePriceConfirmation(items, prices, fee, discount = 0) {
  if (!Array.isArray(items) || !items.length) return { ok: false, error: 'لا منتجات في الطلب' };
  const out = [];
  for (let n = 0; n < items.length; n++) {
    const price = parseAmount(prices?.[n]);
    if (price === null || price < 0 || price > 1e7)
      return { ok: false, error: `اكتب سعراً مؤكداً صحيحاً لمنتج «${items[n].name || n + 1}»` };
    out.push({ id: items[n].id, name: items[n].name, sku: items[n].sku || '',
      color: items[n].color || '', size: items[n].size || '',
      qty: items[n].qty || 1, price: Math.round(price * 100) / 100 });
  }
  const f = parseAmount(fee);
  if (f === null || f < 0 || f > 1e7) return { ok: false, error: 'اكتب رسم توصيل مؤكداً صحيحاً (صفر للاستلام من المجمع)' };
  const itemsTotal = Math.round(out.reduce((a, i) => a + i.price * i.qty, 0) * 100) / 100;
  const disc = Math.min(Math.max(0, parseAmount(discount) || 0), itemsTotal);
  return { ok: true, value: { status: 'pending', items: out, itemsTotal,
    fee: Math.round(f * 100) / 100, discount: disc,
    grand: Math.round((itemsTotal - disc + f) * 100) / 100 } };
}
// رسالة محادثة تحمل التأكيد للزبون (نص مقروء + بيانات منظمة في آخر سطر)
export function priceConfirmationMessage(ref, pc) {
  const lines = [`تأكيد سعر طلبك ${ref} من منزلية حور العين:`,
    ...pc.items.map((i, n) => `${n + 1}. ${i.name}${i.color ? ' — ' + i.color : ''}${i.size ? ' (' + i.size + ')' : ''} × ${i.qty} = ${fmtMoney(i.price * i.qty)}`),
    `المنتجات: ${fmtMoney(pc.itemsTotal)}`,
    ...(pc.discount ? [`خصم الكوبون: −${fmtMoney(pc.discount)}`] : []),
    pc.fee ? `التوصيل: ${fmtMoney(pc.fee)}` : 'الاستلام من المجمع: بلا رسم توصيل',
    `المجموع المؤكد: ${fmtMoney(pc.grand)}`,
    'وافق أو ارفض من صفحة طلبك في المتجر — لن نجهّز الطلب قبل موافقتك.'];
  return lines.join('\n') + `\n[MV2PC:${JSON.stringify({ at: pc.at, items: pc.items.map(i => i.price),
    fee: pc.fee, itemsTotal: pc.itemsTotal, discount: pc.discount, grand: pc.grand })}]`;
}
export function parsePriceConfirmationMessage(body) {
  const m = String(body || '').match(/\[MV2PC:(\{.*\})\]\s*$/s);
  if (!m) return null;
  try {
    const j = JSON.parse(m[1]);
    if (!j.at || !Array.isArray(j.items) || !Number.isFinite(j.grand)) return null;
    return { at: String(j.at), prices: j.items.map(x => parseAmount(x)),
      fee: parseAmount(j.fee), itemsTotal: parseAmount(j.itemsTotal),
      discount: parseAmount(j.discount) || 0, grand: parseAmount(j.grand) };
  } catch { return null; }
}
export const priceResponseMessage = (ref, pcAt, approved) =>
  `${approved ? 'وافقت' : 'رفضت'} على السعر المؤكد لطلبي ${ref}.`
  + `\n[MV2PC-${approved ? 'APPROVE' : 'REJECT'}:${pcAt}]`;
export function parsePriceResponseMessage(body) {
  const m = String(body || '').match(/\[MV2PC-(APPROVE|REJECT):([^\]]+)\]/);
  return m ? { approved: m[1] === 'APPROVE', at: m[2] } : null;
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
  if (['confirmed', 'delivered'].includes(target) && needsPriceConfirmation(payload))
    return payload.priceConfirmation?.status === 'pending'
      ? 'أرسلت تأكيد السعر للزبون ولم يوافق بعد — لا تجهيز قبل موافقته.'
      : payload.priceConfirmation?.status === 'rejected'
        ? 'رفض الزبون السعر المؤكد — أرسل سعراً جديداً أو ألغِ الطلب، لا تجهيز الآن.'
        : 'سعر هذا الطلب غير مؤكد بعد — اكتب السعر المؤكد في بطاقة الطلب وأرسله للزبون، ولا تجهيز قبل موافقته.';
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
  const p = phoneKey(phone);
  const str = String(ref || '') + '|' + p; let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
  return String(1000 + (h % 9000));
}

// ---------- صلاحيات الإدارة ----------
export const ROLES = {
  owner: { label: 'المالك', can: ['orders', 'status', 'chat', 'support', 'products', 'coupons', 'delivery', 'policies', 'admins', 'reports', 'couriers', 'reviews', 'questions', 'audit'] },
  manager: { label: 'مدير متجر', can: ['orders', 'status', 'chat', 'support', 'products', 'coupons', 'delivery', 'reports', 'couriers', 'reviews', 'questions'] },
  support: { label: 'دعم', can: ['orders', 'chat', 'support'] },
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
    // المُرجع/الملغي لا يُحسب إيراداً مؤكداً ولا كوبوناً مهما كان مدفوعاً قبلها
    const dead = ['cancelled', 'refunded'].includes(o.status);
    const { paid: paidRaw } = deriveStates(o.status, p);
    const paid = paidRaw && !dead;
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
    if (p.coupon?.code && !dead) couponUsage[p.coupon.code] = (couponUsage[p.coupon.code] || 0) + 1;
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

// خصم/إرجاع مخزون عند قبول الطلب أو إلغائه — نقي وقابل للاختبار، لا ينزل تحت الصفر.
// الخصم الفعلي يُسجَّل في applied بمقداره الحقيقي (قد يكون أقل من المطلوب عند نقص المخزون)،
// والإرجاع لا يتجاوز ما خُصم فعلاً (stockApplied في كل عنصر) فلا يخترع مخزوناً.
// مطابقة المتغير بـSKU أولاً إن وجد — وإن لم يوجد SKU مطابق لا نخصم من متغير آخر باللون/المقاس.
export function applyStockDelta(products, items, sign) {
  const next = JSON.parse(JSON.stringify(products || []));
  let changed = false; const missing = []; const applied = [];
  for (const i of items || []) {
    const p = next.find(x => x.id === i.id);
    if (!p) { missing.push(i.name || i.id); continue; }
    let qty = Math.max(0, Math.floor(i.qty || 0)); if (!qty) continue;
    if (sign > 0) {
      // إرجاع: فقط بمقدار ما خُصم فعلاً لهذا العنصر؛ بلا سجل خصم لا نخترع مخزوناً
      const cap = i.stockApplied === null || i.stockApplied === undefined
        ? 0 : Math.max(0, Math.floor(i.stockApplied));
      qty = Math.min(qty, cap);
      if (!qty) continue;
    }
    const vars = p.variants || [];
    const v = i.sku ? vars.find(x => x.sku && x.sku === i.sku)
      : vars.find(x => (x.color || '') === (i.color || '') && (x.size || '') === (i.size || ''));
    if (i.sku && vars.length && !v) { missing.push(i.name || i.id); continue; }
    let actual = 0, target = '';
    if (v && v.stock !== null && v.stock !== undefined) {
      actual = sign < 0 ? Math.min(qty, Math.max(0, v.stock)) : qty;
      v.stock = Math.max(0, v.stock + sign * actual); target = 'variant';
    } else if (p.stock !== null && p.stock !== undefined) {
      actual = sign < 0 ? Math.min(qty, Math.max(0, p.stock)) : qty;
      p.stock = Math.max(0, p.stock + sign * actual); target = 'product';
    }
    if (actual > 0) {
      changed = true;
      applied.push({ id: i.id, name: i.name || p.name, sku: i.sku || v?.sku || '',
        color: i.color || '', size: i.size || '', qty: actual, target });
    }
  }
  return { products: next, changed, missing, applied,
    totalApplied: applied.reduce((a, x) => a + x.qty, 0) };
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
    phone: input?.phone ? normalizePhone(input.phone) : '',
    city: cleanText(input?.city || '', 40), address: cleanText(input?.address || '', 200) };
  if (a.name.length < 2) return { ok: false, error: 'اكتب الاسم' };
  if (a.city.length < 2) return { ok: false, error: 'اكتب المدينة' };
  if (a.phone && !validLibyanPhone(a.phone))
    return { ok: false, error: 'رقم هاتف ليبي غير صحيح' };
  return { ok: true, value: a };
}
export const addressKey = a => [a?.phone || '', a?.city || '', a?.address || ''].join('|');


// ---------- أسئلة المنتج (يسأل الزبون، يجيب المجمع، لا يُنشر إلا بعد المراجعة) ----------
export function validateQuestion(input) {
  const q = cleanText(input?.question || '', 400);
  const name = cleanText(input?.name || '', 60);
  const phone = input?.phone ? normalizePhone(input.phone) : '';
  if (q.length < 4) return { ok: false, error: 'اكتب سؤالك عن المنتج' };
  if (phone && !validLibyanPhone(phone))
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
    .filter(([, d]) => d && typeof d === 'object'
      && ((parseAmount(d.fee) !== null && parseAmount(d.fee) >= 0) || d.eta))
    .map(([city, d]) => ({ city, fee: parseAmount(d.fee) !== null && parseAmount(d.fee) >= 0 ? parseAmount(d.fee) : null,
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

// صور المنتج كلها (الرئيسية أولاً) — متوافق مع منتجات بصورة واحدة قديمة
export function productImages(p) {
  const list = [...(Array.isArray(p?.imgs) ? p.imgs : []), p?.img || '']
    .filter(x => typeof x === 'string' && /^(https:\/\/|data:image\/|\.\/)/.test(x));
  return [...new Set(list)].slice(0, 6);
}
// جاهزية الكتالوج للبيع: ما ينقص المالك فعلاً (بلا أرقام مخترعة)
export function catalogReadiness(products) {
  const list = products || [];
  const priced = p => effectivePrice(p) !== null;
  const stocked = p => productStock(p) !== null && productStock(p) !== undefined;
  return { total: list.length,
    visible: list.filter(p => p.active !== false).length,
    hidden: list.filter(p => p.active === false).length,
    noPrice: list.filter(p => !priced(p)).length,
    noPhoto: list.filter(p => !productImages(p).length).length,
    noStock: list.filter(p => !stocked(p)).length,
    out: list.filter(p => productStock(p) === 0).length,
    ready: list.filter(p => p.active !== false && priced(p)
      && productImages(p).length && stocked(p) && productStock(p) > 0).length };
}
// بحث/فلترة منتجات لوحة الإدارة (الكل يشمل المخفي — عكس بحث الزبائن)
export function filterAdminProducts(products, query = '', filter = '', lowThreshold = 5) {
  const q = normalizeAr(cleanText(query, 80));
  return (products || []).filter(p => {
    if (filter === 'visible' && p.active === false) return false;
    if (filter === 'hidden' && p.active !== false) return false;
    if (filter === 'no-price' && effectivePrice(p) !== null) return false;
    if (filter === 'no-photo' && productImages(p).length) return false;
    if (filter === 'no-stock' && productStock(p) != null) return false;
    if (filter === 'out' && productStock(p) !== 0) return false;
    if (filter === 'low') { const st = productStock(p);
      if (st == null || st <= 0 || st > lowThreshold) return false; }
    if (!q) return true;
    const hay = normalizeAr(`${p.name} ${p.sku || ''} ${catName(p.cat)} `
      + (p.variants || []).map(v => `${v.color || ''} ${v.size || ''} ${v.sku || ''}`).join(' '));
    return q.split(/\s+/).every(t => hay.includes(t));
  });
}
// رسالة دعم عامة بلا طلب — تصل لوحة الإدارة كاستفسار
export function validateSupport(input) {
  const errors = {};
  const name = cleanText(input?.name, 60);
  const phone = normalizePhone(input?.phone);
  const message = cleanText(input?.message, 1000);
  if (name.length < 2) errors.name = 'اكتب اسمك';
  if (!validLibyanPhone(phone)) errors.phone = 'رقم هاتف ليبي غير صحيح';
  if (message.length < 5) errors.message = 'اكتب رسالتك للمجمع';
  return { ok: !Object.keys(errors).length, errors, value: { name, phone, message } };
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
  paymentMethod = '', bank = '', status = '', fulfillment = '', hidePrices = false,
  giftMessage = '' }) {
  const lines = ['منزلية حور العين — فاتورة طلب', `رقم الطلب: ${ref || ''}`];
  if (date) lines.push(`التاريخ: ${date}`);
  if (customer.name) lines.push(`الزبون: ${customer.name}`);
  if (customer.phone) lines.push(`الهاتف: ${customer.phone}`);
  if (customer.city) lines.push(`المدينة: ${customer.city}`);
  if (customer.address) lines.push(`العنوان: ${customer.address}`);
  lines.push('————————————');
  (items || []).forEach((i, n) => lines.push(
    `${n + 1}. ${i.name}${i.color ? ' — ' + i.color : ''}${i.size ? ' (' + i.size + ')' : ''} × ${i.qty}` +
    (hidePrices ? '' : (i.price !== null && i.price !== undefined ? ` = ${fmtMoney(i.price * i.qty)}` : ' — السعر يُؤكد عند الطلب'))));
  lines.push('————————————');
  if (!hidePrices) {
    lines.push(`المنتجات: ${pricing.itemsTotal != null ? fmtMoney(pricing.itemsTotal) : 'يُؤكد عند الطلب'}`);
    if (pricing.discount) lines.push(`خصم الكوبون: −${fmtMoney(pricing.discount)}`);
    lines.push(fulfillment === 'pickup' ? 'الاستلام: من المجمع (بلا رسم توصيل)'
      : `التوصيل: ${pricing.fee != null ? fmtMoney(pricing.fee) : 'يُؤكد عند الطلب'}`);
    lines.push(`المجموع: ${pricing.grand != null ? fmtMoney(pricing.grand) : 'يُؤكد عند الطلب'}`);
  }
  if (giftMessage) lines.push(`🎁 ${giftMessage}`);
  lines.push(paymentMethod === 'cod' ? 'الدفع: عند الاستلام'
    : `الدفع: تحويل بنكي${bank ? ' — ' + bank : ''}`);
  if (status) lines.push(`الحالة: ${statusLabel(status)}`);
  return lines.join('\n');
}

// ---------- استلام من المجمع (يفعّله المالك بنص مكان/مواعيد منه) ----------
export function normalizePickup(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    return { enabled: false, place: '', hours: '' };
  const place = cleanText(raw.place || '', 200), hours = cleanText(raw.hours || '', 120);
  return { enabled: !!raw.enabled && place.length >= 2, place, hours };
}

// ---------- شكل إعدادات الخادم: خطأ الشكل لا يصفّر شيئاً ----------
export function parseSettingsRows(rows) {
  if (!Array.isArray(rows)) return { ok: false, error: 'rows-not-array' };
  if (!rows.length) return { ok: true, data: {}, empty: true };
  const data = rows[0]?.data;
  if (!data || typeof data !== 'object' || Array.isArray(data))
    return { ok: false, error: 'data-not-object' };
  for (const k of ['homeGoodsV2', 'homeGoods']) {
    const v = data[k];
    if (v === undefined || v === null) continue;
    if (typeof v !== 'object' || Array.isArray(v)) return { ok: false, error: k + '-not-object' };
    if (v.products !== undefined && !Array.isArray(v.products))
      return { ok: false, error: k + '.products-not-array' };
    if (v.delivery !== undefined && (typeof v.delivery !== 'object' || Array.isArray(v.delivery)))
      return { ok: false, error: k + '.delivery-not-object' };
    if (v.coupons !== undefined && !Array.isArray(v.coupons))
      return { ok: false, error: k + '.coupons-not-array' };
    if (v.admins !== undefined && !Array.isArray(v.admins))
      return { ok: false, error: k + '.admins-not-array' };
  }
  return { ok: true, data };
}

// ---------- سجل زبون تلقائي من طلباته السابقة بنفس الهاتف ----------
export function customerHistory(orders, phone, excludeRef = '') {
  const key = phoneKey(phone);
  if (key.length < 9) return { count: 0, delivered: 0, cancelled: 0, refunded: 0,
    paidSum: 0, lastAt: '', lastRef: '', lastStatus: '', items: [] };
  const mine = (orders || []).filter(o => o.ref !== excludeRef
    && phoneKey(o.payload?.customer?.phone) === key);
  let delivered = 0, cancelled = 0, refunded = 0, paidSum = 0;
  const itemCount = {};
  for (const o of mine) {
    if (o.status === 'delivered') delivered++;
    if (o.status === 'cancelled') cancelled++;
    if (o.status === 'refunded') refunded++;
    const dead = ['cancelled', 'refunded'].includes(o.status);
    const { paid } = deriveStates(o.status, o.payload || {});
    const amount = o.payload?.pricing?.grand ?? o.payload?.pricing?.itemsTotal;
    if (paid && !dead && amount != null) paidSum += amount;
    if (!dead) for (const i of o.payload?.items || [])
      itemCount[i.name] = (itemCount[i.name] || 0) + (i.qty || 1);
  }
  const sorted = [...mine].sort((a, b) =>
    String(b.created_at || b.payload?.date || '').localeCompare(String(a.created_at || a.payload?.date || '')));
  return { count: mine.length, delivered, cancelled, refunded,
    paidSum: Math.round(paidSum * 100) / 100,
    lastAt: sorted[0]?.created_at || sorted[0]?.payload?.date || '',
    lastRef: sorted[0]?.ref || '', lastStatus: sorted[0]?.status || '',
    items: Object.entries(itemCount).sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([name, qty]) => ({ name, qty })) };
}

// ---------- تصدير/استيراد نسخة إعدادات المتجر JSON بتحقق ----------
export function buildSettingsExport(settings, now = new Date()) {
  return { store: 'منزلية حور العين', kind: 'manzelia-v2-settings', version: 1,
    exportedAt: now.toISOString(), settings };
}
export function validateSettingsImport(obj, currentOwnerEmail = '') {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj))
    return { ok: false, errors: ['الملف ليس نسخة إعدادات صالحة'] };
  if (obj.kind !== 'manzelia-v2-settings' || obj.store !== 'منزلية حور العين')
    errors.push('هذا الملف ليس نسخة إعدادات منزلية حور العين');
  const s = obj.settings;
  if (!s || typeof s !== 'object' || Array.isArray(s))
    return { ok: false, errors: [...errors, 'لا إعدادات داخل الملف'] };
  if (!Array.isArray(s.products)) errors.push('قائمة المنتجات مفقودة أو فاسدة');
  const products = [];
  const ids = new Set();
  for (const raw of (Array.isArray(s.products) ? s.products : [])) {
    const p = normalizeProduct(raw);
    const v = validateProduct(raw || {});
    if (!p || !v.ok) { errors.push(`منتج فاسد: ${cleanText(String(raw?.name || 'بلا اسم'), 40)}`); continue; }
    if (ids.has(p.id)) { errors.push(`معرّف منتج مكرر: ${p.id}`); continue; }
    ids.add(p.id); products.push(p);
  }
  const delivery = {};
  if (s.delivery !== undefined && (typeof s.delivery !== 'object' || Array.isArray(s.delivery)))
    errors.push('بيانات التوصيل فاسدة');
  for (const [city, d] of Object.entries(s.delivery || {})) {
    const fee = d?.fee === null || d?.fee === undefined || d?.fee === '' ? null : parseAmount(d.fee);
    if (fee !== null && fee < 0) { errors.push(`رسم توصيل سالب لمدينة ${city}`); continue; }
    if (fee === null && d?.fee !== null && d?.fee !== undefined && d?.fee !== '')
      { errors.push(`رسم توصيل غير صحيح لمدينة ${city}`); continue; }
    delivery[cleanText(city, 40)] = { fee, eta: cleanText(d?.eta || '', 80) };
  }
  const coupons = (Array.isArray(s.coupons) ? s.coupons : [])
    .map(normalizeCoupon).filter(c => c && c.value > 0);
  if (s.coupons !== undefined && !Array.isArray(s.coupons)) errors.push('بيانات الكوبونات فاسدة');
  const admins = (Array.isArray(s.admins) ? s.admins : [])
    .map(a => ({ email: cleanText(String(a?.email || ''), 80).toLowerCase(), role: a?.role }))
    .filter(a => a.email.includes('@') && ROLES[a.role]);
  if (!admins.some(a => a.role === 'owner')) errors.push('لا مالك في قائمة الصلاحيات المستوردة');
  if (currentOwnerEmail && !admins.some(a => a.role === 'owner'
      && a.email === currentOwnerEmail.trim().toLowerCase()))
    errors.push('النسخة لا تُبقيك مالكاً — رُفض الاستيراد حتى لا تُقفل اللوحة عليك');
  const policies = {};
  if (s.policies && typeof s.policies === 'object' && !Array.isArray(s.policies))
    for (const k of ['delivery', 'payment', 'returns', 'cancel', 'privacy', 'terms'])
      if (typeof s.policies[k] === 'string') policies[k] = cleanText(s.policies[k], 2000);
  const reviews = (Array.isArray(s.reviews) ? s.reviews : []).map(normalizeReview).filter(Boolean);
  const qa = (Array.isArray(s.qa) ? s.qa : []).map(normalizeQa).filter(Boolean);
  const value = { products, delivery, eta: cleanText(s.eta || '', 80), coupons, admins,
    policies, pickup: normalizePickup(s.pickup), reviews, qa,
    reviewModeration: { approvedIds: Array.isArray(s.reviewModeration?.approvedIds) ? s.reviewModeration.approvedIds : [],
      rejectedIds: Array.isArray(s.reviewModeration?.rejectedIds) ? s.reviewModeration.rejectedIds : [] },
    qaModeration: { approvedIds: Array.isArray(s.qaModeration?.approvedIds) ? s.qaModeration.approvedIds : [],
      rejectedIds: Array.isArray(s.qaModeration?.rejectedIds) ? s.qaModeration.rejectedIds : [] },
    lowStockThreshold: Math.max(0, Math.min(1000,
      Math.floor(parseAmount(s.lowStockThreshold) ?? 5))) };
  return { ok: !errors.length, errors, value,
    summary: { products: products.length, cities: Object.keys(delivery).length,
      coupons: coupons.length, admins: admins.length, reviews: reviews.length, qa: qa.length,
      pickup: value.pickup.enabled, exportedAt: cleanText(String(obj.exportedAt || ''), 40) } };
}

// ---------- استيراد/تصدير منتجات CSV + تعديل أسعار جماعي (أدمن) ----------
// الهدف: المالك يدخل منتجات كثيرة دفعة واحدة من ملف، بلا اختراع سعر/مخزون:
// الخلية الفارغة تبقى null («يُؤكد عند الطلب»)، والدمج بـSKU أو الاسم+القسم،
// وصور/متغيرات المنتج القائم لا تُمسح إن لم تكن في الملف.
export function parseCsv(text) {
  const s = String(text || '').replace(/^\ufeff/, '');
  if (!s.trim()) return [];
  const firstLine = s.split(/\r?\n/, 1)[0];
  const delim = (firstLine.split(';').length > firstLine.split(',').length) ? ';' : ',';
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(c => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some(c => c.trim() !== '')) rows.push(row);
  return rows;
}
const CSV_HEADERS = {
  name: ['الاسم', 'اسم المنتج', 'المنتج', 'name', 'product'],
  cat: ['القسم', 'قسم', 'cat', 'category'],
  price: ['السعر', 'سعر', 'price'],
  oldPrice: ['السعر قبل الخصم', 'قبل الخصم', 'oldprice', 'old price'],
  stock: ['المخزون', 'مخزون', 'الكمية', 'stock', 'qty'],
  sku: ['sku', 'الرمز', 'رمز المنتج'],
  unit: ['وحدة البيع', 'الوحدة', 'unit'],
  spec: ['المواصفات', 'مواصفات', 'spec'],
  material: ['الخامة', 'خامة', 'material'],
  desc: ['الوصف', 'وصف', 'desc', 'description'],
  img: ['رابط الصورة', 'الصورة', 'img', 'image'],
  active: ['معروض', 'ظاهر', 'active', 'visible'],
  isNew: ['جديد', 'isnew', 'new'],
};
const csvHeaderKey = h => {
  const n = normalizeAr(cleanText(String(h || ''), 40));
  for (const [k, aliases] of Object.entries(CSV_HEADERS))
    if (aliases.some(a => normalizeAr(a) === n)) return k;
  return null;
};
const catFromText = v => {
  const t = cleanText(String(v || ''), 60);
  if (!t) return null;
  if (CATEGORIES.some(c => c.id === t)) return t;
  if (CAT_ALIAS[t]) return CAT_ALIAS[t];
  const n = normalizeAr(t);
  const hit = CATEGORIES.find(c => normalizeAr(c.name) === n
    || normalizeAr(c.name).includes(n) || n.includes(normalizeAr(c.name)));
  return hit ? hit.id : null;
};
const csvBool = v => {
  const t = normalizeAr(cleanText(String(v ?? ''), 20));
  if (!t) return null;
  if (['نعم', 'اي', 'صح', '1', 'true', 'yes', 'معروض', 'ظاهر'].includes(t)) return true;
  if (['لا', '0', 'false', 'no', 'مخفي'].includes(t)) return false;
  return null;
};
export function productsCsv(products) {
  const head = ['الاسم', 'القسم', 'السعر', 'السعر قبل الخصم', 'المخزون', 'SKU',
    'وحدة البيع', 'المواصفات', 'الخامة', 'الوصف', 'رابط الصورة', 'معروض', 'جديد'];
  const rows = (products || []).map(p => [p.name, catName(p.cat), p.price ?? '',
    p.oldPrice ?? '', p.stock ?? '', p.sku || '', p.unit || 'قطعة', p.spec || '',
    p.material || '', p.desc || '',
    (p.img && String(p.img).startsWith('https://')) ? p.img : '',
    p.active !== false ? 'نعم' : 'لا', p.isNew ? 'نعم' : 'لا'].map(csvCell).join(','));
  return [head.map(csvCell).join(','), ...rows].join('\n');
}
export function importProductsCsv(text, existing = [], idGen = null) {
  const rows = parseCsv(text);
  const errors = [];
  if (rows.length < 2) return { ok: false, errors: ['الملف فارغ أو بلا صفوف منتجات'],
    products: existing, summary: { added: 0, updated: 0, skipped: 0 } };
  const head = rows[0].map(csvHeaderKey);
  if (!head.includes('name'))
    return { ok: false, errors: ['لا عمود «الاسم» في الملف — صدّر المنتجات أولاً واستعمل نفس الأعمدة'],
      products: existing, summary: { added: 0, updated: 0, skipped: 0 } };
  if (rows.length - 1 > 500)
    return { ok: false, errors: ['أكثر من 500 منتج في ملف واحد — قسّمه'],
      products: existing, summary: { added: 0, updated: 0, skipped: 0 } };
  const out = (existing || []).map(p => normalizeProduct(JSON.parse(JSON.stringify(p))));
  let added = 0, updated = 0, skipped = 0, seq = 0;
  const bySku = sku => sku ? out.find(p => (p.sku || '').toLowerCase() === sku.toLowerCase()) : null;
  const byNameCat = (name, cat) => out.find(p =>
    normalizeAr(p.name) === normalizeAr(name) && (!cat || p.cat === cat));
  for (let r = 1; r < rows.length; r++) {
    const raw = {};
    head.forEach((k, i) => { if (k) raw[k] = cleanText(String(rows[r][i] ?? ''), k === 'desc' ? 500 : 200); });
    const line = r + 1;
    if (!raw.name || raw.name.length < 2) { errors.push(`سطر ${line}: اسم المنتج ناقص`); skipped++; continue; }
    const cat = raw.cat ? catFromText(raw.cat) : null;
    if (raw.cat && !cat) { errors.push(`سطر ${line}: قسم غير معروف «${raw.cat}»`); skipped++; continue; }
    const price = raw.price ? parseAmount(raw.price) : null;
    const oldPrice = raw.oldPrice ? parseAmount(raw.oldPrice) : null;
    const stock = raw.stock ? parseAmount(raw.stock) : null;
    if (raw.price && (price === null || price < 0)) { errors.push(`سطر ${line}: سعر غير صحيح`); skipped++; continue; }
    if (raw.oldPrice && (oldPrice === null || oldPrice < 0)) { errors.push(`سطر ${line}: سعر قبل الخصم غير صحيح`); skipped++; continue; }
    if (raw.stock && (stock === null || !Number.isInteger(stock) || stock < 0)) { errors.push(`سطر ${line}: مخزون غير صحيح`); skipped++; continue; }
    const hit = bySku(raw.sku) || byNameCat(raw.name, cat);
    const base = hit ? JSON.parse(JSON.stringify(hit)) : {
      id: idGen ? idGen() : ('p-' + Date.now().toString(36) + '-' + (++seq)),
      name: raw.name, cat: cat || 'kitchen', price: null, stock: null, variants: [] };
    if (!hit && !cat) { errors.push(`سطر ${line}: منتج جديد بلا قسم معروف`); skipped++; continue; }
    base.name = raw.name;
    if (cat) base.cat = cat;
    if (raw.price) base.price = price;
    if (raw.oldPrice) base.oldPrice = oldPrice;
    if (raw.stock) base.stock = stock;
    if (raw.sku) base.sku = raw.sku;
    if (raw.unit) base.unit = raw.unit;
    if (raw.spec) base.spec = raw.spec;
    if (raw.material) base.material = raw.material;
    if (raw.desc) base.desc = raw.desc;
    if (raw.img && raw.img.startsWith('https://')) { base.img = raw.img; base.imgs = [raw.img]; }
    const act = csvBool(raw.active); if (act !== null) base.active = act;
    const isn = csvBool(raw.isNew); if (isn !== null) base.isNew = isn;
    const v = validateProduct(base);
    if (!v.ok) { errors.push(`سطر ${line}: ${Object.values(v.errors).join('، ')}`); skipped++; continue; }
    const merged = normalizeProduct({ ...base, ...v.value });
    if (hit) { out[out.indexOf(hit)] = merged; updated++; }
    else { out.push(merged); added++; }
  }
  return { ok: added + updated > 0, errors, products: out,
    summary: { added, updated, skipped } };
}
// تعديل أسعار جماعي على منتجات مختارة (الظاهرة بالفلتر) — بلا سعر لا يُخترع له سعر
export function bulkAdjustPrices(products, ids, mode, value) {
  const v = parseAmount(value);
  if (v === null || v === 0) return { ok: false, error: 'اكتب مقدار التعديل (موجب للرفع وسالب للخفض)' };
  if (mode === 'percent' && v <= -100) return { ok: false, error: 'خفض بنسبة 100٪ أو أكثر يصفّر الأسعار — مرفوض' };
  if (mode !== 'percent' && mode !== 'fixed') return { ok: false, error: 'نوع التعديل غير صحيح' };
  const idSet = new Set(ids || []);
  const adj = price => {
    if (price === null || price === undefined) return null;
    const next = mode === 'percent' ? price * (1 + v / 100) : price + v;
    const rounded = Math.round(next * 100) / 100;
    return rounded > 0 ? rounded : null; // نتيجة صفر/سالبة: لا تُطبق على هذا السعر
  };
  let changed = 0, skippedNoPrice = 0, skippedZero = 0;
  const out = (products || []).map(p => {
    if (!idSet.has(p.id)) return p;
    const copy = JSON.parse(JSON.stringify(p));
    let touched = false, hadPrice = false, zeroed = false;
    const apply = (obj, key) => {
      if (obj[key] === null || obj[key] === undefined) return;
      hadPrice = true;
      const next = adj(obj[key]);
      if (next === null) { zeroed = true; return; }
      if (next !== obj[key]) { obj[key] = next; touched = true; }
    };
    apply(copy, 'price');
    for (const variant of copy.variants || []) apply(variant, 'price');
    if (copy.oldPrice != null && copy.price != null && copy.oldPrice <= copy.price)
      copy.oldPrice = null; // خصم لم يعد حقيقياً بعد الرفع — يُحذف لا يُزيَّف
    if (touched) changed++;
    else if (!hadPrice) skippedNoPrice++;
    else if (zeroed) skippedZero++;
    return normalizeProduct(copy);
  });
  return { ok: changed > 0, products: out, summary: { changed, skippedNoPrice, skippedZero },
    error: changed ? '' : 'لا سعر قابل للتعديل في المنتجات المختارة' };
}

// ---------- زبائن الأدمن: تجميع حقيقي من الطلبات الواصلة فقط ----------
export function aggregateCustomers(orders, query = '', sort = 'recent') {
  const byPhone = new Map();
  for (const o of orders || []) {
    const c = o.payload?.customer || {};
    const key = phoneKey(c.phone);
    if (key.length < 9) continue;
    if (!byPhone.has(key)) byPhone.set(key, { phone: c.phone || '', name: c.name || '',
      city: c.city || '', orders: 0, delivered: 0, cancelled: 0, refunded: 0,
      paidSum: 0, lastAt: '', lastRef: '', lastStatus: '', items: {} });
    const g = byPhone.get(key);
    const at = o.created_at || o.payload?.date || '';
    g.orders++;
    if (o.status === 'delivered') g.delivered++;
    if (o.status === 'cancelled') g.cancelled++;
    if (o.status === 'refunded') g.refunded++;
    const dead = ['cancelled', 'refunded'].includes(o.status);
    const { paid } = deriveStates(o.status, o.payload || {});
    const amount = o.payload?.pricing?.grand ?? o.payload?.pricing?.itemsTotal;
    if (paid && !dead && amount != null) g.paidSum += amount;
    if (!dead) for (const i of o.payload?.items || [])
      g.items[i.name] = (g.items[i.name] || 0) + (i.qty || 1);
    if (String(at) >= String(g.lastAt)) {
      g.lastAt = at; g.lastRef = o.ref || ''; g.lastStatus = o.status || '';
      if (c.name) g.name = c.name;
      if (c.city) g.city = c.city;
      if (c.phone) g.phone = c.phone;
    }
  }
  let list = [...byPhone.values()].map(g => ({ ...g,
    paidSum: Math.round(g.paidSum * 100) / 100,
    topItems: Object.entries(g.items).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([name, qty]) => ({ name, qty })) }));
  const q = normalizeAr(cleanText(query, 80));
  if (q) list = list.filter(g => q.split(/\s+/).every(t =>
    normalizeAr(`${g.name} ${g.city} ${g.phone}`).includes(t)
    || g.phone.replace(/\D/g, '').includes(t.replace(/\D/g, '') || '\0')));
  const sorters = {
    recent: (a, b) => String(b.lastAt).localeCompare(String(a.lastAt)),
    orders: (a, b) => b.orders - a.orders || String(b.lastAt).localeCompare(String(a.lastAt)),
    paid: (a, b) => b.paidSum - a.paidSum || String(b.lastAt).localeCompare(String(a.lastAt)),
    name: (a, b) => String(a.name).localeCompare(String(b.name), 'ar'),
  };
  return list.sort(sorters[sort] || sorters.recent);
}

// ---------- مشاركة السلة برابط: منتجات وكميات فقط، الأسعار من الكتالوج الحي ----------
export function encodeSharedCart(items) {
  const compact = (items || []).slice(0, 30)
    .filter(i => i && typeof i.id === 'string')
    .map(i => [cleanText(i.id, 60), cleanText(i.color || '', 40),
      cleanText(i.size || '', 40), Math.max(1, Math.min(99, Math.floor(i.qty) || 1))]);
  if (!compact.length) return '';
  const json = JSON.stringify(compact);
  const b64 = (typeof Buffer !== 'undefined')
    ? Buffer.from(json, 'utf8').toString('base64')
    : btoa(String.fromCharCode(...new TextEncoder().encode(json)));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeSharedCart(code) {
  try {
    const s = String(code || '').trim();
    if (!s || s.length > 4000 || !/^[A-Za-z0-9\-_]+$/.test(s)) return [];
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/')
      + '='.repeat((4 - s.length % 4) % 4);
    const json = (typeof Buffer !== 'undefined')
      ? Buffer.from(b64, 'base64').toString('utf8')
      : new TextDecoder().decode(Uint8Array.from(atob(b64), ch => ch.charCodeAt(0)));
    const arr = JSON.parse(json);
    if (!Array.isArray(arr)) return [];
    return arr.slice(0, 30)
      .filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[0])
      .map(x => ({ id: cleanText(x[0], 60), color: cleanText(String(x[1] || ''), 40),
        size: cleanText(String(x[2] || ''), 40),
        qty: Math.max(1, Math.min(99, Math.floor(parseAmount(x[3]) || 1))) }));
  } catch { return []; }
}

// ---------- تنبيه سعر على جهاز الزبون: عند تحديد السعر أو انخفاضه ----------
// watch = {id, price} حيث price هو آخر سعر رآه الزبون (null = لم يُسعَّر بعد).
// التنبيه مرة واحدة لكل انخفاض، ثم يصبح السعر الجديد هو الأساس.
export function priceWatchCheck(watches, products) {
  const alerts = [], next = [];
  for (const w of watches || []) {
    if (!w || typeof w.id !== 'string') continue;
    const p = (products || []).find(x => x.id === w.id);
    if (!p || p.active === false) { next.push(w); continue; }
    const cur = effectivePrice(p);
    const base = (w.price === null || w.price === undefined) ? null : parseAmount(w.price);
    if (cur !== null && base === null)
      alerts.push({ id: p.id, name: p.name, kind: 'priced', oldPrice: null, newPrice: cur });
    else if (cur !== null && base !== null && cur < base)
      alerts.push({ id: p.id, name: p.name, kind: 'drop', oldPrice: base, newPrice: cur });
    next.push({ id: w.id, price: cur !== null ? (base === null ? cur : Math.min(base, cur)) : base,
      at: w.at || '' });
  }
  return { alerts, watches: next };
}

// ---------- قائمة تجهيز الطلب (للفريق/المندوب — بلا أسعار) ----------
export function buildPackingText({ ref, date, customer = {}, items = [],
  fulfillment = '', gift = null, code = '' }) {
  const lines = ['منزلية حور العين — قائمة تجهيز طلب', `رقم الطلب: ${ref || ''}`];
  if (date) lines.push(`التاريخ: ${date}`);
  if (customer.name) lines.push(`الزبون: ${customer.name}`);
  if (customer.phone) lines.push(`الهاتف: ${customer.phone}`);
  if (customer.secondContact) lines.push(`هاتف بديل: ${customer.secondContact}`);
  lines.push(fulfillment === 'pickup' ? 'الاستلام: من المجمع'
    : `المدينة: ${customer.city || ''}`);
  if (customer.address) lines.push(`العنوان: ${customer.address}`);
  if (customer.preferredTime) lines.push(`الوقت المفضّل: ${customer.preferredTime}`);
  if (customer.notes) lines.push(`ملاحظة الزبون: ${customer.notes}`);
  lines.push('————————————', 'القطع المطلوب تجهيزها:');
  let pieces = 0;
  (items || []).forEach((i, n) => { pieces += Number(i.qty) || 0; lines.push(
    `☐ ${n + 1}. ${i.name}${i.color ? ' — ' + i.color : ''}${i.size ? ' (' + i.size + ')' : ''}` +
    `${i.sku ? ' [' + i.sku + ']' : ''} × ${i.qty}`); });
  lines.push(`عدد القطع الكلي: ${pieces}`, '————————————');
  if (gift?.message) lines.push(`🎁 رسالة هدية تُرفق مع الطلب: ${gift.message}`);
  if (gift?.hidePrice) lines.push('🎁 هدية: لا تضع فاتورة بأسعار داخل الطلب');
  if (code) lines.push(`رمز استلام الزبون: ${code}`);
  return lines.join('\n');
}

// ---------- جرد المخزون: عدّ فعلي يصحّح مخزون المنتج/المتغير ----------
export function applyStocktake(products, counts) {
  const out = (products || []).map(p => normalizeProduct(JSON.parse(JSON.stringify(p))));
  const changes = [];
  for (const c of (counts || [])) {
    const p = out.find(x => x.id === c.id); if (!p) continue;
    const counted = parseAmount(c.counted);
    if (counted === null || !Number.isInteger(counted) || counted < 0 || counted > 1e6) continue;
    if (c.variantIndex === null || c.variantIndex === undefined) {
      if (p.stock !== counted) { changes.push({ id: p.id, name: p.name, from: p.stock, to: counted });
        p.stock = counted; }
    } else {
      const v = (p.variants || [])[c.variantIndex]; if (!v) continue;
      if (v.stock !== counted) { changes.push({ id: p.id,
        name: p.name + (v.color || v.size ? ' — ' + [v.color, v.size].filter(Boolean).join(' ') : ''),
        from: v.stock, to: counted }); v.stock = counted; }
    }
  }
  return { products: out, changes };
}
