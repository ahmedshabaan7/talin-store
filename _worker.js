/* TALIN store worker — لازم للرفع المباشر ZIP على Cloudflare Pages:
   رفع الداشبورد ما بيبنيش مجلد functions/، فالـAPI عايشة هنا في _worker.js
   (Advanced Mode) وباقي الطلبات بتتخدم من الأصول الثابتة. */
const STATUS_NEW = "جديد — مستني تأكيد واتساب";
const STATUSES = new Set([
  STATUS_NEW,
  "اتأكد",
  "اتشحن",
  "اتسلّم",
  "ملغي",
]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function cleanText(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

function cleanInt(value, { min = 0, max = 10000000, nullable = false } = {}) {
  if (value === null || value === undefined || value === "") {
    return nullable ? null : NaN;
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) return NaN;
  return n;
}

function cleanNumber(value, min, max) {
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : NaN;
}

function validPhone(value) {
  return /^01[0125][0-9]{8}$/.test(String(value || ""));
}

function validateOrder(input) {
  const order = input && typeof input === "object" ? input : {};
  const orderRef = cleanText(order.orderRef, 40);
  const items = Array.isArray(order.items) ? order.items.slice(0, 50) : [];
  const cleanItems = items.map((item) => ({
    code: cleanText(item?.code, 30),
    color: cleanText(item?.color, 80),
    sizeChoice: cleanText(item?.sizeChoice, 40),
    quantity: cleanInt(item?.quantity, { min: 1, max: 10 }),
    unitPrice: cleanInt(item?.unitPrice, { min: 1, max: 100000 }),
    lineTotal: cleanInt(item?.lineTotal, { min: 1, max: 1000000 }),
  }));

  const value = {
    orderRef,
    createdAt: cleanText(order.createdAt, 40) || new Date().toISOString(),
    status: STATUS_NEW,
    source: cleanText(order.source, 40) || "cloudflare-store",
    items: cleanItems,
    itemsSummary: cleanText(order.itemsSummary, 4000),
    pieceCount: cleanInt(order.pieceCount, { min: 1, max: 500 }),
    subtotal: cleanInt(order.subtotal, { min: 1 }),
    shipping: cleanInt(order.shipping, { nullable: true }),
    total: cleanInt(order.total, { nullable: true }),
    deposit: cleanInt(order.deposit, { nullable: true }),
    remainder: cleanInt(order.remainder, { nullable: true }),
    customerName: cleanText(order.customerName, 80),
    // من غير قص: رقم 12 رقم لازم يترفض مش يتقص لـ11 ويعدي (ثغرة تيست 100)
    phone1: cleanText(order.phone1, 20),
    phone2: cleanText(order.phone2, 20),
    weightKg: cleanNumber(order.weightKg, 10, 250),
    heightCm: cleanNumber(order.heightCm, 60, 220),
    region: cleanText(order.region, 80),
    street: cleanText(order.street, 120),
    building: cleanText(order.building, 20),
    floor: cleanText(order.floor, 20),
    apartment: cleanText(order.apartment, 20),
    landmark: cleanText(order.landmark, 120),
    address: cleanText(order.address, 500),
    notes: cleanText(order.notes, 300),
    marketer: cleanText(order.marketer, 80),
  };

  const errors = [];
  if (!/^TAL-[A-Z0-9-]{6,36}$/.test(orderRef)) errors.push("orderRef");
  if (!cleanItems.length || cleanItems.some((i) =>
    !i.code || [i.quantity, i.unitPrice, i.lineTotal].some(Number.isNaN) ||
    i.lineTotal !== i.quantity * i.unitPrice)) errors.push("items");
  if (Number.isNaN(value.pieceCount) ||
      value.pieceCount !== cleanItems.reduce((sum, i) => sum + (i.quantity || 0), 0)) {
    errors.push("pieceCount");
  }
  if (Number.isNaN(value.subtotal) ||
      value.subtotal !== cleanItems.reduce((sum, i) => sum + (i.lineTotal || 0), 0)) {
    errors.push("subtotal");
  }
  for (const key of ["shipping", "total", "deposit", "remainder"]) {
    if (Number.isNaN(value[key])) errors.push(key);
  }
  if (value.shipping !== null && value.total !== value.subtotal + value.shipping) {
    errors.push("total");
  }
  if (value.pieceCount >= 5 && value.total !== null) {
    const expectedDeposit = Math.round(value.total * 0.2);
    if (value.deposit !== expectedDeposit ||
        value.remainder !== value.total - expectedDeposit) errors.push("deposit");
  }
  if (value.customerName.length < 2) errors.push("customerName");
  if (!validPhone(value.phone1) || !validPhone(value.phone2) ||
      value.phone1 === value.phone2) errors.push("phones");
  if (Number.isNaN(value.weightKg)) errors.push("weightKg");
  if (Number.isNaN(value.heightCm)) errors.push("heightCm");
  if (!value.region) errors.push("region");
  // تحصين 26 ديسمبر 2026: مفيش legacy bypass بعنوان قديم وتاريخ متراجع،
  // خانات العنوان المفصل إجبارية دايمًا لأي طلب.
  if (value.street.length < 2) errors.push("street");
  if (!value.building) errors.push("building");
  if (!value.floor) errors.push("floor");
  if (!value.apartment) errors.push("apartment");
  if (value.landmark.length < 2) errors.push("landmark");
  // تاريخ الطلب لازم يكون حقيقي وقريب: لا متراجع ولا من المستقبل
  const createdMs = Date.parse(value.createdAt);
  if (!Number.isFinite(createdMs) || createdMs < Date.now() - 48 * 60 * 60 * 1000 ||
      createdMs > Date.now() + 10 * 60 * 1000) errors.push("createdAt");
  // مصدر الطلب من الستور بس، ممنوع انتحال مصدر مسوق من فورم الستور
  if (!["cloudflare-store", "cloudflare-store-cart"].includes(value.source)) errors.push("source");
  // منع حقن HTML/فورميولا شيت في النصوص الحرة
  const textFields = [value.customerName, value.region, value.street, value.building,
    value.floor, value.apartment, value.landmark, value.address, value.notes,
    ...cleanItems.flatMap((i) => [i.code, i.color, i.sizeChoice])];
  if (textFields.some((t) => /[<>]/.test(t))) errors.push("text");
  if ([value.customerName, value.region, value.street, value.landmark, value.notes]
      .some((t) => /^[=+\-@|%]/.test(t))) errors.push("text");
  // العنوان المحفوظ/المزامن للشيت وتيم دايمًا مفصّل من الخانات الإجبارية
  value.address = `شارع ${value.street}، عمارة ${value.building}، الدور ${value.floor}، شقة ${value.apartment}، علامة مميزة: ${value.landmark}`;
  if (!value.itemsSummary) {
    value.itemsSummary = cleanItems.map((i) =>
      `كود ${i.code}${i.color ? `، لون ${i.color}` : ""}` +
      `${i.sizeChoice ? `، مقاس ${i.sizeChoice}` : ""} × ${i.quantity} — ${i.lineTotal} جنيه`
    ).join("\n");
  }
  return { value, errors };
}

function rowToOrder(row) {
  return {
    orderRef: row.order_ref,
    createdAt: row.created_at,
    status: row.status,
    source: row.source,
    items: JSON.parse(row.items_json || "[]"),
    itemsSummary: row.items_summary,
    pieceCount: row.piece_count,
    subtotal: row.subtotal,
    shipping: row.shipping,
    total: row.total,
    deposit: row.deposit,
    remainder: row.remainder,
    customerName: row.customer_name,
    phone1: row.phone1,
    phone2: row.phone2,
    weightKg: row.weight_kg,
    heightCm: row.height_cm,
    region: row.region,
    address: row.address,
    notes: row.notes,
    marketer: row.marketer_name || "",
    spamFlag: row.spam_flag || "",
    suspicious: Boolean(row.spam_flag),
    sheetSyncedAt: row.sheet_synced_at,
    sheetSyncError: row.sheet_sync_error,
    updatedAt: row.updated_at,
  };
}

/* كود أدمن تيم: الكود نفسه مش موجود في الكود، هاشه بس بيتزرع في D1
   أول استخدام (جدول admin_auth) وبيتبلغ لأحمد مرة واحدة. TEAM_ADMIN_TOKEN
   لسه شغال كبديل لو اتاح. */
const ADMIN_CODE_HASH_SEED = ""; // يُضبط خارج المستودع — لا تضع أي كود دخول أو هاشه هنا

async function isAdmin(request, env) {
  const supplied = String(request.headers.get("authorization") || "")
    .replace(/^Bearer\s+/i, "") ||
    cleanText(request.headers.get("x-admin-code"), 40).toUpperCase();
  if (!supplied) return false;
  const expected = String(env.TEAM_ADMIN_TOKEN || "");
  if (expected && supplied.length === expected.length) {
    let diff = 0;
    for (let i = 0; i < expected.length; i++) {
      diff |= supplied.charCodeAt(i) ^ expected.charCodeAt(i);
    }
    if (diff === 0) return true;
  }
  if (!env.DB) return false;
  await ensureSchema(env);
  const row = await env.DB.prepare(
    "SELECT code_hash FROM admin_auth WHERE id = 1"
  ).first();
  return Boolean(row) && (await sha256Hex(supplied.toUpperCase())) === row.code_hash;
}

async function syncSheet(env, payload) {
  if (!env.SHEET_WEBHOOK_URL || !env.SHEET_WEBHOOK_SECRET) {
    return { ok: false, error: "sheet webhook not configured" };
  }
  try {
    const response = await fetch(env.SHEET_WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ secret: env.SHEET_WEBHOOK_SECRET, ...payload }),
    });
    const data = await response.json().catch(() => null);
    return data?.ok
      ? { ok: true }
      : { ok: false, error: data?.error || `sheet HTTP ${response.status}` };
  } catch (error) {
    return { ok: false, error: String(error?.message || error).slice(0, 300) };
  }
}

async function markSheetResult(env, orderRef, result) {
  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE orders
       SET sheet_synced_at = ?, sheet_sync_error = ?, updated_at = ?
     WHERE order_ref = ?`
  ).bind(result.ok ? now : null, result.ok ? null : result.error, now, orderRef).run();
}


/* ===== حماية السبام والأوردرات الفيك وقت الإعلانات (أمر أحمد) =====
   هاني بوت + حد أدنى لوقت ملء الفورم + rate limit حسب الموبايل والـIP
   + منع تكرار نفس الأوردر + تعليم المشبوه في داشبورد TALIN.
   قسم المسوقين مستثنى (دخوله بكود خاص) عشان شغلهم ما يتعطلش. */
const SPAM_MIN_FILL_MS = 3000;        // أقل من كده = بوت، يترفض
const SPAM_FAST_FILL_MS = 8000;       // أسرع من كده = مشبوه يتراجع
const SPAM_RATE_LIMIT = 3;            // أوردرات في الساعة لنفس الرقم أو الـIP
const SPAM_RATE_WINDOW_MS = 60 * 60 * 1000;
const SPAM_DUP_WINDOW_MS = 10 * 60 * 1000; // نفس الرقم والأصناف خلال 10 دقايق

function itemsFingerprint(items) {
  return (items || []).map((i) =>
    `${i.code}|${i.color || ""}|${i.sizeChoice || ""}|${i.quantity}`).sort().join(";");
}
function fakePhonePattern(phone) {
  const tail = String(phone || "").slice(2);
  return /(.)\1{6,}/.test(tail) || "0123456789".includes(tail) || "9876543210".includes(tail);
}
async function clientIpHash(request) {
  const ip = request.headers.get("cf-connecting-ip") ||
    (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  return ip ? sha256Hex("talin-ip:" + ip) : "";
}

/* يرجع {reject:{status,error,message}} أو {reasons:[...]} للمشبوه.
   الأوردرات القديمة العالقة في الأوت بوكس (من غير antiSpam) ما تترفضش
   عشان ما تضيعش، بس تتعلّم مشبوهة للمراجعة. */
async function spamCheck(request, env, order, antiSpam) {
  const reasons = [];
  // أي خانة هاني بوت فيها أي حاجة (حتى مسافات أو company لوحدها) = بوت
  const honeypotFilled = [antiSpam?.website, antiSpam?.company]
    .some((v) => v !== undefined && v !== null && String(v).length > 0);
  if (honeypotFilled) {
    return { reject: { status: 400, error: "spam rejected",
      message: "حصلت مشكلة في إرسال الطلب، جرّبي تاني أو كلمينا واتساب." } };
  }
  const elapsed = Number(antiSpam?.elapsedMs);
  if (!antiSpam || antiSpam.elapsedMs === undefined || antiSpam.elapsedMs === null ||
      antiSpam.elapsedMs === "" || !Number.isFinite(elapsed)) {
    return { reject: { status: 400, error: "spam rejected",
      message: "حصلت مشكلة في إرسال الطلب، جرّبي تاني أو كلمينا واتساب." } };
  } else if (elapsed < SPAM_MIN_FILL_MS) {
    return { reject: { status: 400, error: "spam rejected",
      message: "الطلب اتبعت بسرعة زيادة، استني ثواني وجرّبي تاني." } };
  } else if (elapsed > 6 * 60 * 60 * 1000) {
    return { reject: { status: 400, error: "spam rejected",
      message: "الصفحة فضلت مفتوحة كتير، حدّثي الصفحة وجرّبي تاني." } };
  } else if (elapsed < SPAM_FAST_FILL_MS) {
    reasons.push("الفورم اتملى بسرعة غير معتادة");
  }
  if (fakePhonePattern(order.phone1) || fakePhonePattern(order.phone2)) {
    return { reject: { status: 400, error: "spam rejected",
      message: "راجعي رقم الموبايل وجرّبي تاني، أو كلمينا واتساب." } };
  }
  const ipHash = await clientIpHash(request);
  const sinceRate = new Date(Date.now() - SPAM_RATE_WINDOW_MS).toISOString();
  const sinceDup = new Date(Date.now() - SPAM_DUP_WINDOW_MS).toISOString();
  const fingerprint = itemsFingerprint(order.items);
  const recent = await env.DB.prepare(
    `SELECT order_ref, phone1, phone2, client_ip, items_fingerprint, created_at
       FROM orders
      WHERE created_at >= ? AND order_ref != ?
        AND (phone1 IN (?, ?) OR phone2 IN (?, ?) OR (? != '' AND client_ip = ?))`
  ).bind(sinceRate, order.orderRef, order.phone1, order.phone2,
    order.phone1, order.phone2, ipHash, ipHash).all();
  const rows = recent?.results || [];
  const samePhone = rows.filter((r) =>
    [r.phone1, r.phone2].includes(order.phone1) ||
    [r.phone1, r.phone2].includes(order.phone2));
  const sameIp = ipHash ? rows.filter((r) => r.client_ip === ipHash) : [];
  if (samePhone.length >= SPAM_RATE_LIMIT || sameIp.length >= SPAM_RATE_LIMIT) {
    return { reject: { status: 429, error: "rate limited",
      message: "وصلنا منك طلبات كتير في وقت قصير، استني شوية وجرّبي تاني أو كلمينا واتساب." } };
  }
  // سقف فيضان عام: أكتر من 30 أوردر في 10 دقايق = هجوم سبام، وقّف مؤقتًا
  const flood = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM orders WHERE created_at >= ?"
  ).bind(sinceDup).first();
  if (Number(flood?.n || 0) >= 30) {
    return { reject: { status: 429, error: "rate limited",
      message: "عندنا ضغط طلبات دلوقتي، استني دقايق وجرّبي تاني أو كلمينا واتساب." } };
  }
  const dup = rows.find((r) =>
    r.created_at >= sinceDup && r.items_fingerprint &&
    r.items_fingerprint === fingerprint);
  if (dup) {
    return { reject: { status: 409, error: "duplicate order",
      message: "طلبك ده وصلنا خلاص، ما فيش داعي تبعتيه تاني." } };
  }
  if (samePhone.length >= 1) reasons.push("طلب تاني من نفس الرقم خلال ساعة");
  if (sameIp.length >= 2) reasons.push("طلبات متكررة من نفس الجهاز/الشبكة خلال ساعة");
  return { reasons, ipHash, fingerprint };
}

/* تحصين: طلب الستور يتحقق منه ضد الكتالوج في السيرفر زي طلب المسوق:
   الكود لازم يكون موجود، اللون والمقاس من الكتالوج، والسعر سعر الكتالوج
   بالظبط (ممنوع تلاعب سعر أو كود وهمي)، والشحن حسب منطقة الكتالوج. */
async function validateCatalogOrder(env, request, order) {
  const catalog = await loadCatalog(env, request);
  const byCode = new Map((catalog.models || []).map((m) => [String(m.code), m]));
  const errors = [];
  if (order.items.length > 20 || order.pieceCount > 100) errors.push("items");
  for (const item of order.items) {
    const model = byCode.get(String(item.code));
    if (!model) { errors.push("items"); break; }
    if (model.colors?.length && !model.colors.some((c) => c.name === item.color)) {
      errors.push("items"); break;
    }
    if (model.sizeOptions?.length && !model.sizeOptions.includes(item.sizeChoice)) {
      errors.push("items"); break;
    }
    if (item.unitPrice !== model.price) { errors.push("price"); break; }
  }
  let expectedShipping = null;
  for (const group of catalog.shippingGroups || []) {
    if (group.regions.includes(order.region)) { expectedShipping = group.price; break; }
  }
  if (expectedShipping !== null) {
    if (order.shipping !== expectedShipping ||
        order.total !== order.subtotal + expectedShipping) errors.push("shipping");
  } else if (order.shipping !== null || order.total !== null) {
    // منطقة بره القايمة: الشحن والإجمالي بيتأكدوا مع العميلة، مش من العميل
    errors.push("shipping");
  }
  return errors;
}

async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "invalid json" }, 400);
  }
  const { value: order, errors } = validateOrder(body?.order || body);
  if (errors.length) return json({ ok: false, error: "invalid order", fields: errors }, 400);
  const catalogErrors = await validateCatalogOrder(env, request, order);
  if (catalogErrors.length) {
    return json({ ok: false, error: "invalid order", fields: catalogErrors }, 400);
  }
  await ensureSchema(env);
  const spam = await spamCheck(request, env, order, (body?.order || body)?.antiSpam);
  if (spam.reject) return json({ ok: false, ...spam.reject }, spam.reject.status);
  order.spamFlag = spam.reasons.join(" · ");
  if (order.spamFlag) {
    order.notes = [order.notes, `⚠️ مشبوه — راجعه: ${order.spamFlag}`]
      .filter(Boolean).join(" | ");
  }

  const now = new Date().toISOString();
  const inserted = await env.DB.prepare(
    `INSERT OR IGNORE INTO orders (
       order_ref, created_at, status, source, items_json, items_summary,
       piece_count, subtotal, shipping, total, deposit, remainder,
       customer_name, phone1, phone2, weight_kg, height_cm, region,
       address, notes, spam_flag, client_ip, items_fingerprint, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    order.orderRef, order.createdAt, order.status, order.source,
    JSON.stringify(order.items), order.itemsSummary, order.pieceCount,
    order.subtotal, order.shipping, order.total, order.deposit,
    order.remainder, order.customerName, order.phone1, order.phone2,
    order.weightKg, order.heightCm, order.region, order.address,
    order.notes, order.spamFlag, spam.ipHash, spam.fingerprint, now
  ).run();

  const duplicate = Number(inserted?.meta?.changes || 0) === 0;
  let sheet = { ok: true, skipped: duplicate };
  if (!duplicate) {
    sheet = await syncSheet(env, { action: "create", order });
    await markSheetResult(env, order.orderRef, sheet);
  }
  return json({
    ok: true,
    orderRef: order.orderRef,
    status: STATUS_NEW,
    duplicate,
    suspicious: Boolean(order.spamFlag),
    sheetSynced: Boolean(sheet.ok && !sheet.skipped),
  }, duplicate ? 200 : 201);
}

async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
  if (!(await isAdmin(request, env))) return json({ ok: false, error: "unauthorized" }, 401);
  const url = new URL(request.url);
  const status = cleanText(url.searchParams.get("status"), 60);
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit")) || 100));
  const query = status && STATUSES.has(status)
    ? env.DB.prepare(
        "SELECT * FROM orders WHERE status = ? ORDER BY created_at DESC LIMIT ?"
      ).bind(status, limit)
    : env.DB.prepare(
        "SELECT * FROM orders ORDER BY created_at DESC LIMIT ?"
      ).bind(limit);
  const { results } = await query.all();
  return json({ ok: true, orders: (results || []).map(rowToOrder) });
}

/* تعديل الأوردر من داشبورد TALIN (أدمن بس): الحالة و/أو إسناد المسوق.
   PATCH /api/orders {orderRef, status?, marketer?} — marketer اسم مسوق
   موجود في جدول marketers، أو "" لفك الإسناد (من غير مسوق). الإسناد
   بيحدّث marketer_name والمصدر «مسوق: الاسم» في D1، فالأوردر يسمّع
   فورًا في أوردرات المسوق وعمولته (45/قطعة) وزرار «صفّرت العمولة»،
   وبيتزامن للشيت (المصدر وعمود «المسوق» لو Apps Script محدّث). */
async function onRequestPatch({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
  if (!(await isAdmin(request, env))) return json({ ok: false, error: "unauthorized" }, 401);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "invalid json" }, 400);
  }
  const orderRef = cleanText(body?.orderRef, 40);
  const hasStatus = body?.status !== undefined;
  const hasMarketer = body?.marketer !== undefined;
  const status = cleanText(body?.status, 60);
  const marketer = cleanText(body?.marketer, 80);
  if (!orderRef || (!hasStatus && !hasMarketer) ||
      (hasStatus && !STATUSES.has(status))) {
    return json({ ok: false, error: "invalid order update" }, 400);
  }
  await ensureSchema(env);
  const existing = await env.DB.prepare(
    "SELECT order_ref, status, source, marketer_name FROM orders WHERE order_ref = ?"
  ).bind(orderRef).first();
  if (!existing) return json({ ok: false, error: "order not found" }, 404);
  if (hasMarketer && marketer) {
    const found = await env.DB.prepare(
      "SELECT name FROM marketers WHERE name = ?"
    ).bind(marketer).first();
    if (!found) return json({ ok: false, error: "marketer not found" }, 404);
  }
  const nextStatus = hasStatus ? status : existing.status;
  const nextMarketer = hasMarketer ? marketer : (existing.marketer_name || "");
  const nextSource = hasMarketer
    ? (marketer ? `مسوق: ${marketer}` : "cloudflare-store")
    : existing.source;
  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE orders SET status = ?, marketer_name = ?, source = ?, updated_at = ?,
       spam_flag = CASE WHEN ? THEN '' ELSE spam_flag END
     WHERE order_ref = ?`
  ).bind(nextStatus, nextMarketer, nextSource, now,
    hasStatus && nextStatus !== STATUS_NEW ? 1 : 0, orderRef).run();
  const sheet = await syncSheet(env, hasMarketer
    ? { action: "updateMarketer", orderRef, marketer: nextMarketer, source: nextSource, status: nextStatus }
    : { action: "updateStatus", orderRef, status: nextStatus });
  await markSheetResult(env, orderRef, sheet);
  return json({
    ok: true, orderRef, status: nextStatus,
    marketer: nextMarketer, source: nextSource, sheetSynced: sheet.ok,
  });
}


/* تصفير الداشبورد بأمر أحمد (مرحلة التيست): مسح كل الأوردرات ودفعات
   العمولة من D1، أدمن بس وبكلمة تأكيد صريحة. المسوقون بيفضلوا. */
async function onRequestDelete({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
  if (!(await isAdmin(request, env))) return json({ ok: false, error: "unauthorized" }, 401);
  let body;
  try { body = await request.json(); } catch {
    return json({ ok: false, error: "invalid json" }, 400);
  }
  if (body?.confirm !== "ZERO-DASHBOARD") {
    return json({ ok: false, error: "confirm required" }, 400);
  }
  await ensureSchema(env);
  const before = await env.DB.prepare(
    `SELECT COUNT(*) AS orders, COALESCE(SUM(piece_count),0) AS pieces,
            COALESCE(SUM(CASE WHEN status='اتسلّم' THEN piece_count ELSE 0 END),0) AS delivered
       FROM orders`
  ).first();
  const delOrders = await env.DB.prepare("DELETE FROM orders").run();
  const delPayouts = await env.DB.prepare("DELETE FROM commission_payouts").run();
  const after = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders").first();
  return json({
    ok: true,
    deletedOrders: Number(delOrders?.meta?.changes || 0),
    deletedPayouts: Number(delPayouts?.meta?.changes || 0),
    before: { orders: Number(before?.orders || 0), pieces: Number(before?.pieces || 0),
              deliveredPieces: Number(before?.delivered || 0) },
    remainingOrders: Number(after?.n || 0),
  });
}

/* ===== قسم المسوقين المخفي =====
   صفحة /marketers.html مش مربوطة بواجهة الستور. الدخول بكود خاص لكل
   مسوق، الكود بيتحقق منه هنا في السيرفر بالهاش، وبأمر أحمد الكود نفسه
   بيتخزن في D1 (code_plain) ويفضل ظاهر دايمًا في داشبورد TALIN تحت اسم
   المسوق ورقمه — للأدمن بس بعد دخول كود الأدمن، وممنوع يظهر لأي مسوق
   تاني أو في الواجهة العامة. المسوق القديم اللي كوده هاش بس بيظهر
   «اعمل تجديد كود عشان يظهر» وبعد التجديد يفضل ظاهر.
   إضافة مسوق: POST /api/marketers بكود الأدمن واسم المسوق. */
let schemaReady = false;
async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS marketers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    code_hash TEXT NOT NULL UNIQUE,
    code_plain TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    payout_method TEXT NOT NULL DEFAULT '',
    payout_account TEXT NOT NULL DEFAULT ''
  )`).run();
  for (const col of [
    "ALTER TABLE marketers ADD COLUMN code_plain TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE marketers ADD COLUMN phone TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE marketers ADD COLUMN payout_method TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE marketers ADD COLUMN payout_account TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE orders ADD COLUMN marketer_name TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE orders ADD COLUMN spam_flag TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE orders ADD COLUMN client_ip TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE orders ADD COLUMN items_fingerprint TEXT NOT NULL DEFAULT ''",
  ]) {
    try { await env.DB.prepare(col).run(); } catch {}
  }
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS commission_payouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    marketer_id INTEGER NOT NULL,
    marketer_name TEXT NOT NULL,
    pieces INTEGER NOT NULL,
    amount INTEGER NOT NULL,
    payout_method TEXT NOT NULL DEFAULT '',
    payout_account TEXT NOT NULL DEFAULT '',
    paid_at TEXT NOT NULL
  )`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS admin_auth (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    code_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`).run();
  /* upsert: لو هاش الكود اتغير في الحزمة، الصف الموجود في D1 يتحدث
     والكود القديم يبطل فورًا بعد الرفع. */
  if (ADMIN_CODE_HASH_SEED) {
    await env.DB.prepare(
      `INSERT INTO admin_auth (id, code_hash, created_at) VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET code_hash = excluded.code_hash`
    ).bind(ADMIN_CODE_HASH_SEED, new Date().toISOString()).run();
  }
  schemaReady = true;
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function generateMarketerCode() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const body = [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
  return `TALM-${body.slice(0, 5)}-${body.slice(5)}`;
}

/* بيانات المسوق وعمولته: اسم كامل + موبايل/واتساب + طريقة الاستلام
   (فودافون كاش أو انستا باي) ورقمها، عشان أحمد يحوّل العمولة على طول
   من غير ما يرجع للمسوق. المسوق ما يقدرش يضيف أوردر قبل ما يكملها. */
const MARKETER_COMMISSION_PER_PIECE = 45;

/* سجل دفعات العمولة: زرار «صفّرت العمولة» في داشبورد TALIN بيسجل دفعة
   بقطع اللي اتسلمت وعمولتها، فالمستحق بعدها يبقى عمولة اللي لسه بس،
   واللي اتدفع يفضل في السجل منفصل من غير ما يمسح أوردرات ولا حالات. */
function payoutRow(row) {
  return {
    id: row.id, pieces: row.pieces, amount: row.amount,
    payoutMethod: row.payout_method || "", payoutAccount: row.payout_account || "",
    paidAt: row.paid_at,
  };
}
async function marketerPayouts(env, marketerId) {
  const { results } = await env.DB.prepare(
    "SELECT * FROM commission_payouts WHERE marketer_id = ? ORDER BY paid_at DESC, id DESC"
  ).bind(marketerId).all();
  return (results || []).map(payoutRow);
}
function commissionTotals({ deliveredPieces, pendingPieces, payouts }) {
  const paidPieces = payouts.reduce((sum, x) => sum + x.pieces, 0);
  const paidCommission = payouts.reduce((sum, x) => sum + x.amount, 0);
  const unpaidDeliveredPieces = Math.max(0, deliveredPieces - paidPieces);
  const deliveredCommission = unpaidDeliveredPieces * MARKETER_COMMISSION_PER_PIECE;
  const pendingCommission = pendingPieces * MARKETER_COMMISSION_PER_PIECE;
  return {
    paidPieces, paidCommission, unpaidDeliveredPieces,
    deliveredCommission, pendingCommission,
    dueCommission: deliveredCommission + pendingCommission,
    totalCommission: deliveredCommission + pendingCommission,
    duePieces: unpaidDeliveredPieces + pendingPieces,
  };
}
function normalizeEgPhone(value) {
  let digits = String(value ?? "")
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[\s()-]/g, "");
  if (digits.startsWith("+20")) digits = "0" + digits.slice(3);
  else if (digits.startsWith("0020")) digits = "0" + digits.slice(4);
  else if (/^20\d{10}$/.test(digits)) digits = "0" + digits.slice(2);
  return digits;
}
const validMarketerPhone = (v) => /^01\d{9}$/.test(v || "");
const validInstapayAccount = (v) =>
  validMarketerPhone(normalizeEgPhone(v)) || /^@?[A-Za-z0-9][A-Za-z0-9._-]{2,49}$/.test(v || "");

function marketerProfile(row) {
  const profile = {
    name: row?.name || "",
    fullName: row?.name || "",
    phone: row?.phone || "",
    payoutMethod: row?.payout_method || "",
    payoutAccount: row?.payout_account || "",
  };
  const missing = [];
  if (profile.fullName.trim().split(/\s+/).filter(Boolean).length < 2) missing.push("fullName");
  if (!validMarketerPhone(profile.phone)) missing.push("phone");
  if (!["vodafone_cash", "instapay"].includes(profile.payoutMethod)) missing.push("payoutMethod");
  else if (profile.payoutMethod === "vodafone_cash"
    ? !validMarketerPhone(profile.payoutAccount)
    : !validInstapayAccount(profile.payoutAccount)) missing.push("payoutAccount");
  return { ...profile, profileComplete: missing.length === 0, missingFields: missing };
}

/* partial=true عند إضافة المسوق من تيم (يقدر يكمل بعدين أول دخول)،
   وpartial=false لما المسوق نفسه يحفظ بياناته: لازم تبقى كاملة وصح. */
function parseMarketerProfile(input, { partial = false, existing = null } = {}) {
  const body = input && typeof input === "object" ? input : {};
  const has = (...keys) => keys.some((k) => body[k] !== undefined && body[k] !== null && String(body[k]).trim() !== "");
  const base = existing ? marketerProfile(existing) : { fullName: "", phone: "", payoutMethod: "", payoutAccount: "" };
  const methodAliases = {
    vodafone_cash: "vodafone_cash", vodafone: "vodafone_cash", cash: "vodafone_cash",
    "فودافون كاش": "vodafone_cash", instapay: "instapay", insta_pay: "instapay",
    "انستا باي": "instapay", "إنستا باي": "instapay",
  };
  const rawMethod = cleanText(body.payoutMethod ?? body.payout_method, 40).toLowerCase();
  const value = {
    fullName: has("fullName", "full_name")
      ? cleanText(body.fullName ?? body.full_name, 80) : base.fullName,
    phone: has("phone", "whatsapp")
      ? normalizeEgPhone(body.phone ?? body.whatsapp) : base.phone,
    payoutMethod: rawMethod ? (methodAliases[rawMethod] || rawMethod) : base.payoutMethod,
    payoutAccount: has("payoutAccount", "payout_account")
      ? cleanText(body.payoutAccount ?? body.payout_account, 80) : base.payoutAccount,
  };
  if (value.payoutMethod === "vodafone_cash" && value.payoutAccount) {
    value.payoutAccount = normalizeEgPhone(value.payoutAccount);
  }
  const errors = [];
  const check = (field, provided, valid) => {
    if ((!partial || provided) && !valid) errors.push(field);
  };
  check("fullName", has("fullName", "full_name"),
    value.fullName.trim().split(/\s+/).filter(Boolean).length >= 2);
  check("phone", has("phone", "whatsapp"), validMarketerPhone(value.phone));
  const payoutProvided = Boolean(rawMethod) || has("payoutAccount", "payout_account");
  check("payoutMethod", payoutProvided,
    ["vodafone_cash", "instapay"].includes(value.payoutMethod));
  check("payoutAccount", payoutProvided,
    value.payoutMethod === "vodafone_cash"
      ? validMarketerPhone(value.payoutAccount)
      : value.payoutMethod === "instapay" && validInstapayAccount(value.payoutAccount));
  return { value, errors };
}

async function marketerFromRequest(request, env) {
  const code = cleanText(request.headers.get("x-marketer-code"), 40).toUpperCase();
  if (!code) return null;
  const hash = await sha256Hex(code);
  return env.DB.prepare(
    "SELECT id, name, phone, payout_method, payout_account FROM marketers WHERE code_hash = ? AND active = 1"
  ).bind(hash).first();
}

async function loadCatalog(env, request) {
  const res = await env.ASSETS.fetch(new URL("/catalog.js", request.url));
  const text = await res.text();
  return JSON.parse(text.slice(text.indexOf("=") + 1).trim().replace(/;$/, ""));
}

/* أوردر المسوق: الأسعار والشحن والديبوزيت بيتحسبوا في السيرفر من الكتالوج،
   والأصناف المكررة بنفس الكود بألوان مختلفة بتفضل منفصلة زي ما هي. */
async function buildMarketerOrder(env, request, marketer, input) {
  const catalog = await loadCatalog(env, request);
  const byCode = new Map(catalog.models.map((m) => [String(m.code), m]));
  const rawItems = Array.isArray(input?.items) ? input.items.slice(0, 50) : [];
  const items = [];
  for (const raw of rawItems) {
    const model = byCode.get(cleanText(raw?.code, 30));
    if (!model) return { errors: ["items"] };
    const color = cleanText(raw?.color, 80);
    if (model.colors?.length && !model.colors.some((c) => c.name === color)) {
      return { errors: ["items"] };
    }
    const sizeChoice = cleanText(raw?.sizeChoice, 40);
    if (model.sizeOptions?.length && !model.sizeOptions.includes(sizeChoice)) {
      return { errors: ["items"] };
    }
    const quantity = cleanInt(raw?.quantity, { min: 1, max: 10 });
    if (Number.isNaN(quantity)) return { errors: ["items"] };
    items.push({
      code: String(model.code), color, sizeChoice, quantity,
      unitPrice: model.price, lineTotal: model.price * quantity,
    });
  }
  if (!items.length) return { errors: ["items"] };
  const pieceCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const region = cleanText(input?.region, 80);
  let shipping = null;
  for (const group of catalog.shippingGroups || []) {
    if (group.regions.includes(region)) { shipping = group.price; break; }
  }
  const total = shipping === null ? null : subtotal + shipping;
  const deposit = pieceCount >= 5 && total !== null ? Math.round(total * 0.2) : null;
  const refBytes = crypto.getRandomValues(new Uint8Array(6));
  const orderRef = "TAL-M" + [...refBytes].map((b) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join("") +
    "-" + Date.now().toString(36).toUpperCase().slice(-4);
  const { value, errors } = validateOrder({
    ...input, orderRef, items, pieceCount, subtotal, shipping, total,
    deposit, remainder: deposit === null ? null : total - deposit,
    source: "cloudflare-store", marketer: marketer.name,
    createdAt: new Date().toISOString(),
  });
  // المصدر الحقيقي للمسوق بيتحط في السيرفر بعد التحقق، مش من العميل
  if (value) { value.source = `مسوق: ${marketer.name}`; value.marketer = marketer.name; }
  return { value, errors };
}

async function insertOrder(env, order) {
  const now = new Date().toISOString();
  const inserted = await env.DB.prepare(
    `INSERT OR IGNORE INTO orders (
       order_ref, created_at, status, source, items_json, items_summary,
       piece_count, subtotal, shipping, total, deposit, remainder,
       customer_name, phone1, phone2, weight_kg, height_cm, region,
       address, notes, marketer_name, items_fingerprint, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    order.orderRef, order.createdAt, order.status, order.source,
    JSON.stringify(order.items), order.itemsSummary, order.pieceCount,
    order.subtotal, order.shipping, order.total, order.deposit,
    order.remainder, order.customerName, order.phone1, order.phone2,
    order.weightKg, order.heightCm, order.region, order.address,
    order.notes, order.marketer || "", itemsFingerprint(order.items), now
  ).run();
  const duplicate = Number(inserted?.meta?.changes || 0) === 0;
  let sheet = { ok: true, skipped: duplicate };
  if (!duplicate) {
    sheet = await syncSheet(env, { action: "create", order });
    await markSheetResult(env, order.orderRef, sheet);
  }
  return { duplicate, sheet };
}

async function onMarketerLogin({ request, env }) {
  await ensureSchema(env);
  const marketer = await marketerFromRequest(request, env);
  if (!marketer) return json({ ok: false, error: "invalid code" }, 401);
  return json({ ok: true, marketer: marketerProfile(marketer) });
}

/* المسوق يعدّل بياناته وبيانات عمولته من صفحته، والتعديل يسمّع في تيم.
   تغيير الاسم الكامل بينقل أوردراته القديمة للاسم الجديد. */
async function onMarketerProfilePatch({ request, env }) {
  await ensureSchema(env);
  const marketer = await marketerFromRequest(request, env);
  if (!marketer) return json({ ok: false, error: "invalid code" }, 401);
  let body;
  try { body = await request.json(); } catch {
    return json({ ok: false, error: "invalid json" }, 400);
  }
  const { value, errors } = parseMarketerProfile(body, { existing: marketer });
  if (errors.length) return json({ ok: false, error: "invalid profile", fields: errors }, 400);
  try {
    await env.DB.prepare(
      "UPDATE marketers SET name = ?, phone = ?, payout_method = ?, payout_account = ? WHERE id = ?"
    ).bind(value.fullName, value.phone, value.payoutMethod, value.payoutAccount, marketer.id).run();
  } catch {
    return json({ ok: false, error: "marketer exists" }, 409);
  }
  if (value.fullName !== marketer.name) {
    await env.DB.prepare(
      "UPDATE orders SET marketer_name = ?, source = ? WHERE marketer_name = ?"
    ).bind(value.fullName, `مسوق: ${value.fullName}`, marketer.name).run();
    await env.DB.prepare(
      "UPDATE commission_payouts SET marketer_name = ? WHERE marketer_id = ?"
    ).bind(value.fullName, marketer.id).run();
  }
  const updated = await env.DB.prepare(
    "SELECT id, name, phone, payout_method, payout_account FROM marketers WHERE id = ?"
  ).bind(marketer.id).first();
  return json({ ok: true, marketer: marketerProfile(updated) });
}

async function onMarketerOrdersGet({ request, env }) {
  await ensureSchema(env);
  const marketer = await marketerFromRequest(request, env);
  if (!marketer) return json({ ok: false, error: "invalid code" }, 401);
  const { results } = await env.DB.prepare(
    "SELECT * FROM orders WHERE marketer_name = ? ORDER BY created_at DESC LIMIT 200"
  ).bind(marketer.name).all();
  const orders = (results || []).map(rowToOrder);
  const deliveredPieces = orders.filter((o) => o.status === "اتسلّم")
    .reduce((sum, o) => sum + o.pieceCount, 0);
  const pendingPieces = orders.filter((o) => o.status !== "اتسلّم" && o.status !== "ملغي")
    .reduce((sum, o) => sum + o.pieceCount, 0);
  const payouts = await marketerPayouts(env, marketer.id);
  const commission = commissionTotals({ deliveredPieces, pendingPieces, payouts });
  return json({
    ok: true,
    marketer: marketerProfile(marketer),
    orders,
    payouts,
    totals: {
      orders: orders.length,
      deliveredOrders: orders.filter((o) => o.status === "اتسلّم").length,
      pendingOrders: orders.filter((o) => o.status !== "اتسلّم" && o.status !== "ملغي").length,
      pieces: commission.duePieces,
      deliveredPieces: commission.unpaidDeliveredPieces,
      pendingPieces,
      commissionPerPiece: MARKETER_COMMISSION_PER_PIECE,
      ...commission,
    },
  });
}

async function onMarketerOrdersPost({ request, env }) {
  await ensureSchema(env);
  const marketer = await marketerFromRequest(request, env);
  if (!marketer) return json({ ok: false, error: "invalid code" }, 401);
  const profile = marketerProfile(marketer);
  if (!profile.profileComplete) {
    return json({ ok: false, error: "profile incomplete", fields: profile.missingFields }, 403);
  }
  let body;
  try { body = await request.json(); } catch {
    return json({ ok: false, error: "invalid json" }, 400);
  }
  const { value: order, errors } = await buildMarketerOrder(env, request, marketer, body);
  if (errors.length) return json({ ok: false, error: "invalid order", fields: errors }, 400);
  const { sheet } = await insertOrder(env, order);
  return json({
    ok: true, orderRef: order.orderRef, status: order.status,
    pieceCount: order.pieceCount, subtotal: order.subtotal,
    shipping: order.shipping, total: order.total, deposit: order.deposit,
    remainder: order.remainder, marketer: marketer.name,
    sheetSynced: Boolean(sheet.ok && !sheet.skipped),
  }, 201);
}

async function onMarketersAdmin({ request, env }) {
  await ensureSchema(env);
  if (!(await isAdmin(request, env))) return json({ ok: false, error: "unauthorized" }, 401);
  if (request.method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT m.id, m.name, m.active, m.created_at, m.phone, m.payout_method, m.payout_account, m.code_plain,
              COUNT(o.order_ref) AS orders,
              COALESCE(SUM(o.piece_count), 0) AS pieces,
              COALESCE(SUM(CASE WHEN o.status = 'اتسلّم' THEN o.piece_count ELSE 0 END), 0) AS delivered_pieces,
              COALESCE(SUM(CASE WHEN o.status NOT IN ('اتسلّم', 'ملغي') THEN o.piece_count ELSE 0 END), 0) AS pending_pieces,
              COALESCE(SUM(CASE WHEN o.status = 'اتسلّم' THEN 1 ELSE 0 END), 0) AS delivered_orders,
              COALESCE(SUM(CASE WHEN o.status NOT IN ('اتسلّم', 'ملغي') THEN 1 ELSE 0 END), 0) AS pending_orders
         FROM marketers m LEFT JOIN orders o ON o.marketer_name = m.name
        GROUP BY m.id ORDER BY m.created_at`
    ).all();
    const marketers = await Promise.all((results || []).map(async (m) => {
      const profile = marketerProfile(m);
      const { code_plain, id, ...rest } = m;
      const payouts = await marketerPayouts(env, id);
      const commission = commissionTotals({
        deliveredPieces: Number(m.delivered_pieces || 0),
        pendingPieces: Number(m.pending_pieces || 0),
        payouts,
      });
      return {
        ...rest,
        pieces: commission.duePieces,
        delivered_pieces: commission.unpaidDeliveredPieces,
        code: code_plain || "",
        codeVisible: Boolean(code_plain),
        fullName: profile.fullName, phone: profile.phone,
        payoutMethod: profile.payoutMethod, payoutAccount: profile.payoutAccount,
        profileComplete: profile.profileComplete, missingFields: profile.missingFields,
        commissionPerPiece: MARKETER_COMMISSION_PER_PIECE,
        payouts,
        ...commission,
      };
    }));
    return json({ ok: true, marketers });
  }
  if (request.method === "POST") {
    let body;
    try { body = await request.json(); } catch {
      return json({ ok: false, error: "invalid json" }, 400);
    }
    const name = cleanText(body?.fullName ?? body?.full_name ?? body?.name, 80);
    if (name.length < 2) return json({ ok: false, error: "invalid name" }, 400);
    const { value: profile, errors } = parseMarketerProfile(
      { ...body, fullName: name }, { partial: true });
    if (errors.length) return json({ ok: false, error: "invalid profile", fields: errors }, 400);
    const code = generateMarketerCode();
    try {
      await env.DB.prepare(
        `INSERT INTO marketers (name, code_hash, code_plain, active, created_at, phone, payout_method, payout_account)
         VALUES (?, ?, ?, 1, ?, ?, ?, ?)`
      ).bind(name, await sha256Hex(code), code, new Date().toISOString(),
        profile.phone, profile.payoutMethod, profile.payoutAccount).run();
    } catch {
      return json({ ok: false, error: "marketer exists" }, 409);
    }
    const saved = marketerProfile({
      name, phone: profile.phone,
      payout_method: profile.payoutMethod, payout_account: profile.payoutAccount,
    });
    return json({
      ok: true, name, code, marketer: saved,
      note: "الكود هيفضل ظاهر في داشبورد TALIN تحت اسم المسوق، ابعته للمسوق",
    }, 201);
  }
  if (request.method === "PATCH") {
    let body;
    try { body = await request.json(); } catch {
      return json({ ok: false, error: "invalid json" }, 400);
    }
    const name = cleanText(body?.name, 80);
    if (body?.settleCommission) {
      const marketer = await env.DB.prepare(
        "SELECT id, name, phone, payout_method, payout_account FROM marketers WHERE name = ?"
      ).bind(name).first();
      if (!marketer) return json({ ok: false, error: "not found" }, 404);
      const agg = await env.DB.prepare(
        `SELECT COALESCE(SUM(CASE WHEN status = 'اتسلّم' THEN piece_count ELSE 0 END), 0) AS delivered_pieces,
                COALESCE(SUM(CASE WHEN status NOT IN ('اتسلّم', 'ملغي') THEN piece_count ELSE 0 END), 0) AS pending_pieces
           FROM orders WHERE marketer_name = ?`
      ).bind(name).first();
      const before = await marketerPayouts(env, marketer.id);
      const totals = commissionTotals({
        deliveredPieces: Number(agg?.delivered_pieces || 0),
        pendingPieces: Number(agg?.pending_pieces || 0),
        payouts: before,
      });
      if (totals.unpaidDeliveredPieces <= 0) {
        return json({ ok: false, error: "no due delivered commission" }, 400);
      }
      const payout = {
        pieces: totals.unpaidDeliveredPieces,
        amount: totals.deliveredCommission,
        payoutMethod: marketer.payout_method || "",
        payoutAccount: marketer.payout_account || "",
        paidAt: new Date().toISOString(),
      };
      const inserted = await env.DB.prepare(
        `INSERT INTO commission_payouts
           (marketer_id, marketer_name, pieces, amount, payout_method, payout_account, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(marketer.id, name, payout.pieces, payout.amount,
        payout.payoutMethod, payout.payoutAccount, payout.paidAt).run();
      payout.id = inserted?.meta?.last_row_id || null;
      const payouts = await marketerPayouts(env, marketer.id);
      return json({
        ok: true, name, payout, payouts,
        totals: commissionTotals({
          deliveredPieces: Number(agg?.delivered_pieces || 0),
          pendingPieces: Number(agg?.pending_pieces || 0),
          payouts,
        }),
      });
    }
    const profileKeys = ["fullName", "full_name", "phone", "whatsapp",
      "payoutMethod", "payout_method", "payoutAccount", "payout_account"];
    if (profileKeys.some((k) => body?.[k] !== undefined)) {
      const existing = await env.DB.prepare(
        "SELECT id, name, phone, payout_method, payout_account FROM marketers WHERE name = ?"
      ).bind(name).first();
      if (!existing) return json({ ok: false, error: "not found" }, 404);
      const { value, errors } = parseMarketerProfile(body, { partial: true, existing });
      if (errors.length) return json({ ok: false, error: "invalid profile", fields: errors }, 400);
      try {
        await env.DB.prepare(
          "UPDATE marketers SET name = ?, phone = ?, payout_method = ?, payout_account = ? WHERE id = ?"
        ).bind(value.fullName, value.phone, value.payoutMethod, value.payoutAccount, existing.id).run();
      } catch {
        return json({ ok: false, error: "marketer exists" }, 409);
      }
      if (value.fullName !== existing.name) {
        await env.DB.prepare(
          "UPDATE orders SET marketer_name = ?, source = ? WHERE marketer_name = ?"
        ).bind(value.fullName, `مسوق: ${value.fullName}`, existing.name).run();
        await env.DB.prepare(
          "UPDATE commission_payouts SET marketer_name = ? WHERE marketer_id = ?"
        ).bind(value.fullName, existing.id).run();
      }
      return json({ ok: true, name: value.fullName, marketer: marketerProfile({
        name: value.fullName, phone: value.phone,
        payout_method: value.payoutMethod, payout_account: value.payoutAccount,
      }) });
    }
    if (body?.regenerate) {
      const code = generateMarketerCode();
      const updated = await env.DB.prepare(
        "UPDATE marketers SET code_hash = ?, code_plain = ?, active = 1 WHERE name = ?"
      ).bind(await sha256Hex(code), code, name).run();
      if (!Number(updated?.meta?.changes || 0)) return json({ ok: false, error: "not found" }, 404);
      return json({ ok: true, name, code });
    }
    const updated = await env.DB.prepare(
      "UPDATE marketers SET active = ? WHERE name = ?"
    ).bind(body?.active ? 1 : 0, name).run();
    if (!Number(updated?.meta?.changes || 0)) return json({ ok: false, error: "not found" }, 404);
    return json({ ok: true, name, active: Boolean(body?.active) });
  }
  return json({ ok: false, error: "method not allowed" }, 405);
}


export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/orders") {
      if (request.method === "POST") return onRequestPost({ request, env });
      if (request.method === "GET") return onRequestGet({ request, env });
      if (request.method === "PATCH") return onRequestPatch({ request, env });
      if (request.method === "DELETE") return onRequestDelete({ request, env });
      return json({ ok: false, error: "method not allowed" }, 405);
    }
    if (url.pathname === "/api/marketer/login" && request.method === "POST") {
      if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
      return onMarketerLogin({ request, env });
    }
    if (url.pathname === "/api/marketer/profile" && request.method === "PATCH") {
      if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
      return onMarketerProfilePatch({ request, env });
    }
    if (url.pathname === "/api/marketer/orders") {
      if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
      if (request.method === "GET") return onMarketerOrdersGet({ request, env });
      if (request.method === "POST") return onMarketerOrdersPost({ request, env });
      return json({ ok: false, error: "method not allowed" }, 405);
    }
    if (url.pathname === "/api/team/login" && request.method === "POST") {
      if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
      return (await isAdmin(request, env))
        ? json({ ok: true })
        : json({ ok: false, error: "invalid code" }, 401);
    }
    if (url.pathname === "/api/marketers") {
      if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
      return onMarketersAdmin({ request, env });
    }
    if (url.pathname.startsWith("/api/")) return json({ ok: false, error: "not found" }, 404);
    return env.ASSETS.fetch(request);
  },
};
