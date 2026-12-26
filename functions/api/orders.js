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

export function validateOrder(input) {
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
    phone1: cleanText(order.phone1, 11),
    phone2: cleanText(order.phone2, 11),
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
  // طلبات عالقة في أوت بوكس العميلات قبل خانات العنوان المفصل (قبل 26 ديسمبر 2026 03:00 القاهرة) تتقبل بعنوانها القديم عشان ما تضيعش؛ أي طلب جديد لازم الخانات كلها.
  const legacy = !value.street && !value.building && !value.floor && !value.apartment && !value.landmark &&
    value.address.length >= 5 && Date.parse(value.createdAt) < Date.parse("2026-12-26T01:00:00Z");
  if (!legacy && value.street.length < 2) errors.push("street");
  if (!legacy && !value.building) errors.push("building");
  if (!legacy && !value.floor) errors.push("floor");
  if (!legacy && !value.apartment) errors.push("apartment");
  if (!legacy && value.landmark.length < 2) errors.push("landmark");
  // العنوان المحفوظ/المزامن للشيت وتيم دايمًا مفصّل من الخانات الإجبارية
  if (!legacy) value.address = `شارع ${value.street}، عمارة ${value.building}، الدور ${value.floor}، شقة ${value.apartment}، علامة مميزة: ${value.landmark}` +
    (value.address && !value.address.includes(value.landmark) ? ` — ${value.address}` : "");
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
    sheetSyncedAt: row.sheet_synced_at,
    sheetSyncError: row.sheet_sync_error,
    updatedAt: row.updated_at,
  };
}

function isAdmin(request, env) {
  const expected = String(env.TEAM_ADMIN_TOKEN || "");
  const supplied = String(request.headers.get("authorization") || "")
    .replace(/^Bearer\s+/i, "");
  if (!expected || supplied.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= supplied.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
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

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "invalid json" }, 400);
  }
  const { value: order, errors } = validateOrder(body?.order || body);
  if (errors.length) return json({ ok: false, error: "invalid order", fields: errors }, 400);

  const now = new Date().toISOString();
  const inserted = await env.DB.prepare(
    `INSERT OR IGNORE INTO orders (
       order_ref, created_at, status, source, items_json, items_summary,
       piece_count, subtotal, shipping, total, deposit, remainder,
       customer_name, phone1, phone2, weight_kg, height_cm, region,
       address, notes, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    order.orderRef, order.createdAt, order.status, order.source,
    JSON.stringify(order.items), order.itemsSummary, order.pieceCount,
    order.subtotal, order.shipping, order.total, order.deposit,
    order.remainder, order.customerName, order.phone1, order.phone2,
    order.weightKg, order.heightCm, order.region, order.address,
    order.notes, now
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
    sheetSynced: Boolean(sheet.ok && !sheet.skipped),
  }, duplicate ? 200 : 201);
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
  if (!isAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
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

export async function onRequestPatch({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "orders database not configured" }, 503);
  if (!isAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "invalid json" }, 400);
  }
  const orderRef = cleanText(body?.orderRef, 40);
  const status = cleanText(body?.status, 60);
  if (!orderRef || !STATUSES.has(status)) {
    return json({ ok: false, error: "invalid status update" }, 400);
  }
  const now = new Date().toISOString();
  const updated = await env.DB.prepare(
    "UPDATE orders SET status = ?, updated_at = ? WHERE order_ref = ?"
  ).bind(status, now, orderRef).run();
  if (!Number(updated?.meta?.changes || 0)) {
    return json({ ok: false, error: "order not found" }, 404);
  }
  const sheet = await syncSheet(env, { action: "updateStatus", orderRef, status });
  await markSheetResult(env, orderRef, sheet);
  return json({ ok: true, orderRef, status, sheetSynced: sheet.ok });
}

export { STATUS_NEW, STATUSES };
