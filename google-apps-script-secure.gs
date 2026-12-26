/**
 * أوردرات TALIN — Google Apps Script (نسخة آمنة)
 * يتلصق في Extensions > Apps Script جوه شيت «أوردرات TALIN».
 *
 * الأمان:
 * - السكريبت يستقبل الكتابة فقط من Cloudflare Function.
 * - مفيش doGet للطلبات، فبيانات العميلات مش بتتقرأ من لينك عام.
 * - كلمة السر في Script Properties باسم SHEET_WEBHOOK_SECRET،
 *   ونفس القيمة سرية في Cloudflare Pages environment variables.
 * - ما تحطش كلمة السر في كود الستور ولا في orders-config.js.
 *
 * الإعداد مرة واحدة:
 * 1. Project Settings > Script Properties > Add script property
 *    Property: SHEET_WEBHOOK_SECRET / Value: كلمة سر طويلة عشوائية.
 * 2. Deploy > New deployment > Web app
 *    Execute as: Me / Who has access: Anyone.
 * 3. لينك /exec يتحط في Cloudflare بس باسم SHEET_WEBHOOK_URL.
 */

var SHEET_NAME = "أوردرات TALIN";
var STATUS_NEW = "جديد — مستني تأكيد واتساب";
var HEADERS = [
  "رقم الطلب", "التاريخ والوقت", "الحالة", "الأصناف", "عدد القطع",
  "المجموع الفرعي", "الشحن", "الإجمالي", "الديبوزيت 20%",
  "الباقي عند الاستلام", "الاسم", "موبايل 1", "موبايل 2",
  "الوزن (كيلو)", "الطول (سم)", "المنطقة", "العنوان", "ملاحظات", "المصدر", "المسوق"
];

function secret_() {
  return PropertiesService.getScriptProperties()
    .getProperty("SHEET_WEBHOOK_SECRET") || "";
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  if (sheet.getLastRow() > 0 && !sheet.getRange(1, HEADERS.length).getValue()) {
    sheet.getRange(1, HEADERS.length).setValue(HEADERS[HEADERS.length - 1]).setFontWeight("bold");
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  }
  return sheet;
}

function findRow_(sheet, ref) {
  var last = sheet.getLastRow();
  if (last < 2) return -1;
  var refs = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < refs.length; i++) {
    if (String(refs[i][0]) === String(ref)) return i + 2;
  }
  return -1;
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (!secret_() || body.secret !== secret_()) {
      return json_({ ok: false, error: "unauthorized" });
    }
    var sheet = sheet_();

    if (body.action === "updateStatus") {
      var row = findRow_(sheet, body.orderRef);
      if (row < 0) return json_({ ok: false, error: "order not found" });
      sheet.getRange(row, 3).setValue(String(body.status || STATUS_NEW));
      return json_({ ok: true, orderRef: body.orderRef, status: body.status });
    }

    // إسناد/فك مسوق لأوردر موجود من داشبورد TALIN: المصدر (S) وعمود المسوق (T)
    if (body.action === "updateMarketer") {
      var mRow = findRow_(sheet, body.orderRef);
      if (mRow < 0) return json_({ ok: false, error: "order not found" });
      if (body.status) sheet.getRange(mRow, 3).setValue(String(body.status));
      sheet.getRange(mRow, 19).setValue(String(body.source || "cloudflare-store"));
      sheet.getRange(mRow, 20).setValue(String(body.marketer || ""));
      return json_({ ok: true, orderRef: body.orderRef, marketer: body.marketer || "" });
    }

    var order = body.order || {};
    if (!order.orderRef) return json_({ ok: false, error: "missing orderRef" });
    if (findRow_(sheet, order.orderRef) > 0) {
      return json_({ ok: true, duplicate: true, orderRef: order.orderRef });
    }
    sheet.appendRow([
      order.orderRef,
      order.createdAt || new Date().toISOString(),
      order.status || STATUS_NEW,
      order.itemsSummary || "",
      order.pieceCount == null ? "" : order.pieceCount,
      order.subtotal == null ? "" : order.subtotal,
      order.shipping == null ? "هيتأكد" : order.shipping,
      order.total == null ? "هيتأكد مع الشحن" : order.total,
      order.deposit == null ? "" : order.deposit,
      order.remainder == null ? "" : order.remainder,
      order.customerName || "",
      order.phone1 || "",
      order.phone2 || "",
      order.weightKg == null ? "" : order.weightKg,
      order.heightCm == null ? "" : order.heightCm,
      order.region || "",
      order.address || "",
      order.notes || "",
      order.source || "cloudflare-store",
      order.marketer || ""
    ]);
    return json_({ ok: true, orderRef: order.orderRef, status: STATUS_NEW });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
