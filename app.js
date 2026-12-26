"use strict";
/* تالين ستور — نسخة Cloudflare Pages.
   تسجيل الطلب أولًا (أحمد، 26 ديسمبر 2026): دوسة «أكدي الطلب واتساب»
   بتولّد رقم طلب، وبتحفظ الطلب كامل في أوت بوكس محلي وبتبعته لويب هوك
   شيت «أوردرات TALIN» بحالة «جديد — مستني تأكيد واتساب»، وبعدين واتساب
   بيفتح على 01020540181 برسالة فيها رقم الطلب. لو الإرسال فشل أو
   الويب هوك لسه مش مربوط (orders-config.js)، الطلب بيفضل محفوظ في
   متصفح العميلة وبيتعاد إرساله في الزيارة الجاية أو لما النت يرجع،
   وواتساب بيفتح في كل الحالات عشان الطلب ما يضيعش. */
const DATA = window.TALIN_CATALOG;
const MODELS = DATA.models;
const SHIPPING_GROUPS = DATA.shippingGroups;
const OTHER_REGION = DATA.otherRegion;
const SIZE_GROUP_LABELS = DATA.sizeGroupLabels;
const CATEGORY_LABELS = DATA.categoryLabels;
const WHATSAPP_ORDERS = DATA.whatsappOrders;
const WHATSAPP_LINK = DATA.whatsappLink;

const COLOR_DOTS = {
  "أزرق": "#2563eb", "أحمر": "#dc2626", "كحلي": "#1e3a5f", "أسود": "#171717",
  "أبيض": "#f5f5f4", "وردي": "#ec4899", "بيج": "#d6c3a3", "أخضر": "#16a34a",
  "موف": "#9333ea", "رمادي": "#6b7280", "بني": "#92400e", "أصفر": "#eab308",
  "ذهبي": "#b8860b", "لافندر": "#a78bca", "عنابي": "#7f1d2d", "زيتي": "#5b6236",
  "كشمير": "#c08552", "تركوازي": "#14b8a6", "فوشيا": "#d6336c", "سيمون": "#f2a18c",
  "منت": "#9fd8c0", "ليلكي": "#b19cd9", "بينك": "#f9a8d4", "أوف": "#f5f0e6",
  "تايجر": "#b07d4f", "ليوبارد": "#b07d4f", "برتقالي": "#ea580c", "لبني": "#7dd3fc", "فيروزي": "#14b8a6",
  "زيبرا": "#44403c", "كريمي": "#f3ead8", "زمردي": "#047857", "أزرق ملكي": "#1d4ed8",
  "جملي": "#c19a6b", "خوخي": "#f5c6a5", "بترولي": "#0f5e68", "كاكي": "#8a7d5a",
};

const state = { sizeGroup: "all", category: "all", sort: "default", search: "" };

/* ---------- ريفيوز العميلات (أحمد، 26 ديسمبر 2026) ----------
   القسم جاهز لصور الريفيوز في assets/reviews/ بأسماء متسلسلة:
   review-1.jpg, review-2.png, review-3.webp ... (امتدادات مدعومة:
   webp/jpg/jpeg/png). لو مفيش صور، القسم ما بيظهرش خالص للعملاء.
   ممنوع أي ريفيو مخترع: اللي يظهر صور حقيقية بس. */
const REVIEW_EXTS = ["webp", "jpg", "jpeg", "png"];
const REVIEWS = { list: [], loaded: false };
function probeReview(n) {
  return new Promise((resolve) => {
    let i = 0;
    const tryNext = () => {
      if (i >= REVIEW_EXTS.length) return resolve(null);
      const src = `assets/reviews/review-${n}.${REVIEW_EXTS[i++]}`;
      const im = new Image();
      im.onload = () => resolve(src);
      im.onerror = tryNext;
      im.src = src;
    };
    tryNext();
  });
}
async function loadReviews() {
  for (let n = 1; n <= 30; n++) {
    const src = await probeReview(n);
    if (!src) break;
    REVIEWS.list.push(src);
  }
  REVIEWS.loaded = true;
  document.querySelectorAll("[data-reviews-slot]").forEach((slot) => {
    slot.innerHTML = reviewsHTML();
    wireReviews(slot);
  });
}
function reviewsHTML() {
  if (!REVIEWS.list.length) return "";
  return `<div class="reviews" aria-label="آراء عميلات TALIN">
    <h3>آراء عميلاتنا <span aria-hidden="true">★★★★★</span></h3>
    <div class="reviewtrack" data-review-track>
      ${REVIEWS.list.map((src, i) => `<figure class="reviewcard"><img src="${esc(src)}" alt="رأي عميلة TALIN ${i + 1}" loading="lazy" /></figure>`).join("")}
    </div>
    ${REVIEWS.list.length > 1 ? `<div class="reviewnav">
      <button type="button" class="pillbtn" data-review-prev aria-label="الريفيو اللي قبل">السابق</button>
      <span class="reviewdots">${REVIEWS.list.map((_, i) => `<button type="button" data-review-dot="${i}" aria-label="ريفيو ${i + 1}"></button>`).join("")}</span>
      <button type="button" class="pillbtn" data-review-next aria-label="الريفيو اللي بعد">التالي</button>
    </div>` : ""}
  </div>`;
}
function wireReviews(root) {
  const track = root.querySelector("[data-review-track]");
  if (!track || REVIEWS.list.length < 2) return;
  const cards = track.children.length;
  let idx = 0, timer = null;
  const dots = root.querySelectorAll("[data-review-dot]");
  const go = (i) => {
    idx = (i + cards) % cards;
    track.scrollTo({ left: track.children[idx].offsetLeft - track.offsetLeft, behavior: "smooth" });
    dots.forEach((d, j) => d.classList.toggle("on", j === idx));
  };
  const play = () => { stop(); timer = setInterval(() => go(idx + 1), 3500); };
  const stop = () => { if (timer) clearInterval(timer); timer = null; };
  root.querySelector("[data-review-next]")?.addEventListener("click", () => { go(idx + 1); play(); });
  root.querySelector("[data-review-prev]")?.addEventListener("click", () => { go(idx - 1); play(); });
  dots.forEach((d) => d.addEventListener("click", () => { go(Number(d.dataset.reviewDot)); play(); }));
  track.addEventListener("pointerdown", stop);
  track.addEventListener("pointerup", play);
  track.addEventListener("mouseenter", stop);
  track.addEventListener("mouseleave", play);
  go(0); play();
}
loadReviews();

/* قاعدة الديبوزيت (أحمد، 26 ديسمبر 2026): الطلب 5 قطع أو أكتر يحتاج
   ديبوزيت 20% من الإجمالي شامل الشحن، انستا باي أو فودافون كاش على
   01015484013، والباقي عند الاستلام. 4 قطع أو أقل دفع عند الاستلام بس. */
const DEPOSIT_NUMBER = "01015484013";
const depositFor = (pieces, total) => (pieces >= 5 && total !== null ? Math.round(total * 0.2) : null);
function depositNoticeHTML(pieces, total) {
  if (pieces < 5) return "";
  const deposit = depositFor(pieces, total);
  const text = deposit !== null && total !== null
    ? `طلبك ${pieces} قطع، 5 قطع أو أكتر: مطلوب ديبوزيت 20% من الإجمالي شامل الشحن = ${egp(deposit)}، يتدفع انستا باي أو فودافون كاش على ${DEPOSIT_NUMBER}، والباقي ${egp(total - deposit)} عند الاستلام. وشرط تأكيد الطلب إرفاق سكرين شوت التحويل على واتساب بعد الدفع، والطلب ما يتأكدش من غير سكرين التحويل.`
    : `طلبك ${pieces} قطع، 5 قطع أو أكتر: مطلوب ديبوزيت 20% من الإجمالي شامل الشحن، هيتأكد مبلغه بعد تأكيد سعر الشحن، ويتدفع انستا باي أو فودافون كاش على ${DEPOSIT_NUMBER}، والباقي عند الاستلام. وشرط تأكيد الطلب إرفاق سكرين شوت التحويل على واتساب بعد الدفع، والطلب ما يتأكدش من غير سكرين التحويل.`;
  return `<p class="deposit" role="note">${text}</p>`;
}
function depositMessageLines(pieces, total) {
  if (pieces < 5) return [];
  const deposit = depositFor(pieces, total);
  if (deposit !== null && total !== null)
    return [
      `ديبوزيت 20% (طلب 5 قطع أو أكتر): ${egp(deposit)} انستا باي أو فودافون كاش على ${DEPOSIT_NUMBER}`,
      `الباقي عند الاستلام: ${egp(total - deposit)}`,
      "شرط تأكيد الطلب: إرفاق سكرين شوت التحويل على واتساب بعد دفع الديبوزيت، والطلب ما يتأكدش من غير سكرين التحويل",
    ];
  return [
    `ديبوزيت 20% (طلب 5 قطع أو أكتر) من الإجمالي شامل الشحن: هيتأكد مبلغه بعد تأكيد الشحن، الدفع انستا باي أو فودافون كاش على ${DEPOSIT_NUMBER} والباقي عند الاستلام`,
    "شرط تأكيد الطلب: إرفاق سكرين شوت التحويل على واتساب بعد دفع الديبوزيت، والطلب ما يتأكدش من غير سكرين التحويل",
  ];
}

/* ---------- طبقة تسجيل الطلبات (شيت + داشبورد تيم) ---------- */
const OUTBOX_KEY = "talin-order-outbox-v1";
const STATUS_NEW = "جديد — مستني تأكيد واتساب";
function makeOrderRef() {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `TAL-${stamp}-${rand}`;
}
function loadOutbox() {
  try {
    const parsed = JSON.parse(localStorage.getItem(OUTBOX_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((e) => e && e.orderRef) : [];
  } catch { return []; }
}
function saveOutbox(entries) {
  try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(entries.slice(-20))); } catch {}
}
async function sendOrderToBackend(order) {
  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order }),
      keepalive: true,
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data && data.ok && data.orderRef === order.orderRef) return true;
    /* رفض نهائي من حماية السبام (تكرار/كتر طلبات/هاني بوت): ما نعيدش
       المحاولة من الأوت بوكس عشان ما نلفش على الفاضي. */
    if ([400, 409, 429].includes(res.status)) return true;
    return false;
  } catch { return false; }
}
/* حماية السبام: هاني بوت مخفي + وقت ملء الفورم بيتبعتوا مع الأوردر
   والسيرفر بيتحقق منهم. البشر ما يشوفوش الحقل ولا يملوه. */
const honeypotHTML = (id) => `<div aria-hidden="true" style="position:absolute;left:-9999px;top:-9999px;width:1px;height:1px;overflow:hidden"><label>سيبي الخانة دي فاضية<input id="${id}" name="website" tabindex="-1" autocomplete="off" /></label></div>`;
const antiSpamFor = (startedAt, honeypotId) => ({
  website: $(honeypotId)?.value || "",
  elapsedMs: startedAt ? Date.now() - startedAt : 0,
});
/* احفظ محليًا الأول (مزامنة، عشان ما يضيعش)، وبعدين ابعت للشيت.
   النجاح بيشيله من الأوت بوكس؛ الفشل بيسيبه لإعادة المحاولة. */
function recordOrderFirst(order) {
  const entries = loadOutbox().filter((e) => e.orderRef !== order.orderRef);
  entries.push(order);
  saveOutbox(entries);
  sendOrderToBackend(order).then((ok) => {
    if (ok) saveOutbox(loadOutbox().filter((e) => e.orderRef !== order.orderRef));
  });
  return order.orderRef;
}
async function flushOutbox() {
  const entries = loadOutbox();
  if (!entries.length) return;
  const remaining = [];
  for (const order of entries) {
    if (!(await sendOrderToBackend(order))) remaining.push(order);
  }
  saveOutbox(remaining);
}
window.addEventListener("online", () => { flushOutbox(); });

const $ = (id) => document.getElementById(id);
const egp = (n) => n.toLocaleString("ar-EG") + " جنيه";
/* Sale زي Duo Kids (أمر أحمد): السعر الرسمي هو سعر تيليجرام الحالي وهو
   اللي بيتحاسب عليه في العربة والأوردر، وفوقه سعر أعلى زيادة 50%
   مشطوب عليه مع شارة خصم 33% — عرض بس، ما بيغيّرش أي حساب. */
const saleHTML = (price, cls = "price") => {
  const old = Math.round(price * 1.5);
  const off = Math.round((1 - price / old) * 100);
  return `<span class="saleprice"><s class="oldprice">${egp(old)}</s>` +
    `<span class="salebadge">خصم ${off}%</span>` +
    `<span class="${cls}">${egp(price)}</span></span>`;
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function shippingFor(region) {
  for (const g of SHIPPING_GROUPS) if (g.regions.includes(region)) return g.price;
  return null;
}
function countFor(sg, cat) {
  return MODELS.filter((m) => (sg === "all" || m.sizeGroup === sg) && (cat === "all" || m.category === cat)).length;
}
function visibleModels() {
  const q = state.search.trim();
  let list = q
    ? MODELS.filter((m) => m.code.includes(q))
    : MODELS.filter((m) =>
        (state.sizeGroup === "all" || m.sizeGroup === state.sizeGroup) &&
        (state.category === "all" || m.category === state.category));
  if (state.sort === "priceAsc") list = [...list].sort((a, b) => a.price - b.price);
  if (state.sort === "priceDesc") list = [...list].sort((a, b) => b.price - a.price);
  return list;
}
function swatchesHTML(model, selected) {
  if (!model.colors.length) return "";
  return `<div class="swatches" role="group" aria-label="ألوان موديل كود ${esc(model.code)}">` +
    model.colors.map((c) => {
      const dot = COLOR_DOTS[c.name] || COLOR_DOTS[c.name.split(" ")[0]] || "#a8a29e";
      return `<button type="button" data-color="${esc(c.name)}" aria-pressed="${selected === c.name}" aria-label="لون ${esc(c.name)}، شوفي صورة اللون"><span class="dot" aria-hidden="true" style="background:${dot}"></span>${esc(c.name)}</button>`;
    }).join("") + `</div>`;
}
function cardHTML(m) {
  return `<article class="modelcard" data-code="${esc(m.code)}">
    <button type="button" class="imgbtn" data-open aria-label="افتحي موديل كود ${esc(m.code)}">
      <img src="${esc(m.image)}" alt="${esc(m.title)} كود ${esc(m.code)}${m.sizeLabel ? "، " + esc(m.sizeLabel) : ""}" loading="lazy" />
    </button>
    <div class="cardbody">
      <div class="cardhead"><h3>${esc(m.title || "موديل TALIN")}</h3>${saleHTML(m.price)}</div>
      <p class="codeline">كود ${esc(m.code)}</p>
      <p class="catline">${m.sizeGroup ? esc(SIZE_GROUP_LABELS[m.sizeGroup]) + " · " : ""}${esc(CATEGORY_LABELS[m.category])}</p>
      ${m.sizeLabel ? `<p class="dim">${esc(m.title)} · ${esc(m.sizeLabel)}</p>` : ""}
      ${m.fabric ? `<p class="dim">${esc(m.fabric)}</p>` : ""}
      ${swatchesHTML(m, "")}
    </div>
    <div class="cardfoot">
      <button type="button" class="addbtn" data-add aria-label="أضف للعربة موديل كود ${esc(m.code)}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg><span data-addlabel>أضف للعربة</span></button>
      <button type="button" class="primarybtn" data-open aria-label="اطلبي موديل كود ${esc(m.code)}">اطلبي دلوقتي</button>
    </div>
  </article>`;
}
function renderGrid() {
  const list = visibleModels();
  $("grid").innerHTML = list.map(cardHTML).join("");
  const empty = $("empty");
  if (list.length === 0) {
    empty.hidden = false;
    $("emptyText").textContent = state.search.trim()
      ? "مفيش موديل بالكود ده. اتأكدي من الكود أو شوفي كل الموديلات."
      : state.category === "lingerie"
        ? `موديلات اللانجيري ${state.sizeGroup === "bigsize" ? "البيج سايز " : state.sizeGroup === "onesize" ? "الوان سايز " : ""}لسه بتنزل، الجديد بيظهر هنا أول بأول.`
        : state.category === "kids"
          ? "موديلات الأطفال لسه بتنزل، الجديد بيظهر هنا أول بأول."
          : state.category === "men"
            ? "الموديلات الرجالي لسه بتنزل، الجديد بيظهر هنا أول بأول."
            : "لسه مفيش موديلات في القسم ده، الجديد بينزل هنا أول بأول.";
    const toHomewear = state.category !== "all" && state.category !== "homewear" && !state.search.trim();
    $("emptyBtn").textContent = toHomewear ? "شوفي الهوم وير" : "شوفي كل الموديلات";
    $("emptyBtn").onclick = () => {
      state.search = ""; $("search").value = "";
      if (toHomewear) state.category = "homewear";
      else { state.category = "all"; state.sizeGroup = "all"; }
      renderAll();
    };
  } else empty.hidden = true;
  const sizeTxt = state.sizeGroup === "all" ? "كل المقاسات" : state.sizeGroup === "onesize" ? "One Size" : "Big Size";
  const catTxt = state.category === "all" ? "كل الأقسام" : CATEGORY_LABELS[state.category].split(" · ")[0];
  $("filterSummary").textContent = `${sizeTxt} · ${catTxt} · ${list.length} موديل`;
  const chips = [];
  if (state.sizeGroup !== "all")
    chips.push(`<button type="button" data-clear="size" aria-label="شيلي فلتر المقاس ${esc(SIZE_GROUP_LABELS[state.sizeGroup])}">${esc(SIZE_GROUP_LABELS[state.sizeGroup])} <span aria-hidden="true">✕</span></button>`);
  if (state.category !== "all")
    chips.push(`<button type="button" data-clear="cat" aria-label="شيلي فلتر القسم ${esc(CATEGORY_LABELS[state.category])}">${esc(CATEGORY_LABELS[state.category])} <span aria-hidden="true">✕</span></button>`);
  $("activeFilters").innerHTML = chips.join("");
  $("sectionTitle").textContent = state.search.trim()
    ? `نتائج البحث عن كود ${state.search.trim()}`
    : state.category === "all" ? "كل الموديلات" : CATEGORY_LABELS[state.category];
  $("sectionCount").textContent = `${list.length} موديل`;
  renderCatNav();
}
function renderDrawer() {
  const sizeOpts = [["all", "الكل"], ["onesize", SIZE_GROUP_LABELS.onesize], ["bigsize", SIZE_GROUP_LABELS.bigsize]];
  $("sizeOptions").innerHTML = sizeOpts.map(([k, label]) =>
    `<button type="button" data-size="${k}" aria-pressed="${state.sizeGroup === k}"><span>${esc(label)}</span><span class="count">${countFor(k, state.category)} موديل</span></button>`).join("");
  const catOpts = [["all", "الكل"], ["lingerie", CATEGORY_LABELS.lingerie], ["homewear", CATEGORY_LABELS.homewear], ["kids", CATEGORY_LABELS.kids], ["men", CATEGORY_LABELS.men]];
  $("catOptions").innerHTML = catOpts.map(([k, label]) =>
    `<button type="button" data-cat="${k}" aria-pressed="${state.category === k}"><span>${esc(label)}</span><span class="count">${countFor(state.sizeGroup, k)} موديل</span></button>`).join("");
  $("showResults").textContent = `عرض النتائج (${countFor(state.sizeGroup, state.category)} موديل)`;
}
function renderCatNav() {
  const cats = [["all", "كل الموديلات"], ["lingerie", CATEGORY_LABELS.lingerie],
    ["homewear", CATEGORY_LABELS.homewear], ["kids", CATEGORY_LABELS.kids], ["men", CATEGORY_LABELS.men]];
  $("catNav").innerHTML = cats.map(([k, label]) =>
    `<button type="button" data-navcat="${k}" aria-pressed="${state.category === k}">${esc(label)} <span class="count">${countFor(state.sizeGroup, k)}</span></button>`).join("");
}
function renderAll() { renderGrid(); renderDrawer(); renderCatNav(); }

/* ---------- model sheet + order form ---------- */
let sheet = null; // {model, color, shot, sizeChoice, quantity, submitted, waOpened, copied}
function openSheet(model) {
  sheet = {
    model,
    color: model.colors[0]?.name || "",
    shot: 0,
    sizeChoice: model.sizeOptions?.[0] || "",
    quantity: 1,
    submitted: false,
    waOpened: false,
    copied: false,
    formStartedAt: Date.now(),
  };
  renderSheet();
  $("sheetOverlay").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeSheet() {
  $("sheetOverlay").hidden = true;
  document.body.style.overflow = "";
  sheet = null;
}
function pickedColor() { return sheet.model.colors.find((c) => c.name === sheet.color) || null; }
function shotsOf() {
  const pc = pickedColor();
  return pc ? [pc.image, ...(pc.extraImages || [])].filter(Boolean) : (sheet.model.images?.length ? sheet.model.images : [sheet.model.image]);
}
function formValues() {
  const v = (id) => ($(id)?.value || "");
  return {
    name: v("f-name"), phone1: v("f-phone1"), phone2: v("f-phone2"),
    weight: v("f-weight"), height: v("f-height"), region: v("f-region"),
    otherRegion: v("f-otherRegion"), street: v("f-street"), building: v("f-building"), floor: v("f-floor"), apartment: v("f-apartment"), landmark: v("f-landmark"), address: v("f-address"), notes: v("f-notes"),
  };
}
const normPhone = (p) => p.replace(/[\s-]/g, "").replace(/^\+20/, "0").replace(/^0020/, "0");
function detailedAddress(f){return `شارع ${f.street.trim()}، عمارة ${f.building.trim()}، الدور ${f.floor.trim()}، شقة ${f.apartment.trim()}، علامة مميزة: ${f.landmark.trim()}${f.address.trim()?` — ${f.address.trim()}`:""}`;}
function addressErrors(f,e){
  if(f.street.trim().length<2)e.street="اكتبي اسم الشارع";
  if(!f.building.trim())e.building="اكتبي رقم العمارة";
  if(!f.floor.trim())e.floor="اكتبي الدور";
  if(!f.apartment.trim())e.apartment="اكتبي رقم الشقة";
  if(f.landmark.trim().length<2)e.landmark="اكتبي علامة مميزة قريبة";
}
function fieldErrors(f) {
  const e = {};
  if (sheet.model.colors.length && !sheet.color) e.color = "اختاري اللون";
  if (f.name.trim().length < 2) e.name = "اكتبي الاسم";
  if (!/^01[0125][0-9]{8}$/.test(normPhone(f.phone1))) e.phone1 = "رقم الموبايل الأول لازم يكون 11 رقم ويبدأ بـ 01";
  if (!/^01[0125][0-9]{8}$/.test(normPhone(f.phone2))) e.phone2 = "رقم الموبايل التاني لازم يكون 11 رقم ويبدأ بـ 01";
  else if (normPhone(f.phone1) === normPhone(f.phone2)) e.phone2 = "لازم رقمين موبايل مختلفين، الرقم التاني ما ينفعش يكون نفس الأول";
  if (!f.weight || Number(f.weight) < 10 || Number(f.weight) > 250) e.weight = "اكتبي الوزن بالكيلو";
  if (!f.height || Number(f.height) < 60 || Number(f.height) > 220) e.height = "اكتبي الطول بالسنتيمتر";
  if (!f.region) e.region = "اختاري المنطقة";
  if (f.region === OTHER_REGION && f.otherRegion.trim().length < 2) e.otherRegion = "اكتبي اسم منطقتك";
  addressErrors(f, e);
  return e;
}
function totals(f) {
  const shipping = f.region && f.region !== OTHER_REGION ? shippingFor(f.region) : null;
  const total = shipping === null ? null : sheet.model.price * sheet.quantity + shipping;
  return { shipping, total };
}
function orderMessage(f, ref) {
  const m = sheet.model;
  const { shipping, total } = totals(f);
  const region = f.region === OTHER_REGION ? f.otherRegion.trim() : f.region;
  const shownRef = ref || sheet.orderRef || "";
  const lines = [
    shownRef ? `طلب جديد من تالين ستور، رقم الطلب ${shownRef}` : "طلب جديد من تالين ستور",
    `الموديل كود ${m.code}${sheet.color ? `، لون ${sheet.color}` : ""}${sheet.sizeChoice ? `، مقاس ${sheet.sizeChoice}` : ""} × ${sheet.quantity}`,
    `سعر الموديل: ${egp(m.price * sheet.quantity)}`,
    `الشحن: ${shipping === null ? "هيتأكد قبل تأكيد الطلب" : egp(shipping)}`,
    `الإجمالي عند الاستلام: ${total === null ? "هيتأكد مع الشحن" : egp(total)}`,
    ...depositMessageLines(sheet.quantity, total),
    `الاسم: ${f.name.trim()}`,
    `الموبايل: ${normPhone(f.phone1)} / ${normPhone(f.phone2)}`,
    `الوزن: ${f.weight} كيلو، الطول: ${f.height} سم`,
    `المنطقة: ${region}`,
    `العنوان بالتفصيل: ${detailedAddress(f)}`,
  ];
  if (f.notes.trim()) lines.push(`ملاحظات: ${f.notes.trim()}`);
  return lines.join("\n");
}
function waHref(f, ref) { return `${WHATSAPP_LINK}&text=${encodeURIComponent(orderMessage(f, ref))}`; }
function singleOrderPayload(f, ref) {
  const m = sheet.model;
  const { shipping, total } = totals(f);
  const deposit = depositFor(sheet.quantity, total);
  return {
    orderRef: ref,
    createdAt: new Date().toISOString(),
    status: STATUS_NEW,
    source: "cloudflare-store",
    items: [{ code: m.code, color: sheet.color || "", sizeChoice: sheet.sizeChoice || "", quantity: sheet.quantity, unitPrice: m.price, lineTotal: m.price * sheet.quantity }],
    itemsSummary: `كود ${m.code}${sheet.color ? `، لون ${sheet.color}` : ""}${sheet.sizeChoice ? `، مقاس ${sheet.sizeChoice}` : ""} × ${sheet.quantity} — ${m.price * sheet.quantity} جنيه`,
    pieceCount: sheet.quantity,
    subtotal: m.price * sheet.quantity,
    shipping,
    total,
    deposit,
    remainder: deposit !== null && total !== null ? total - deposit : null,
    customerName: f.name.trim(),
    phone1: normPhone(f.phone1),
    phone2: normPhone(f.phone2),
    weightKg: Number(f.weight),
    heightCm: Number(f.height),
    region: f.region === OTHER_REGION ? f.otherRegion.trim() : f.region,
    street: f.street.trim(), building: f.building.trim(), floor: f.floor.trim(),
    apartment: f.apartment.trim(), landmark: f.landmark.trim(),
    address: detailedAddress(f),
    notes: f.notes.trim(),
    antiSpam: antiSpamFor(sheet.formStartedAt, "f-website"),
  };
}

function renderSheet(keepForm) {
  const m = sheet.model;
  const prev = keepForm ? formValues() : null;
  const pc = pickedColor();
  const shots = shotsOf();
  const img = shots[Math.min(sheet.shot, shots.length - 1)];
  const regionOpts = SHIPPING_GROUPS.map((g) =>
    `<optgroup label="شحن ${egp(g.price)}">${g.regions.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("")}</optgroup>`).join("");
  $("sheet").setAttribute("aria-label", `موديل كود ${m.code}`);
  const similar = MODELS.filter((x) => x.category === m.category && x.code !== m.code).slice(0, 4);
  const shippingFrom = Math.min(...SHIPPING_GROUPS.map((g) => g.price));
  $("sheet").innerHTML = `
    <div class="sheethead">
      <p class="breadcrumb">${esc(CATEGORY_LABELS[m.category])} <span aria-hidden="true">‹</span> كود ${esc(m.code)}</p>
      <button type="button" class="pillbtn" id="closeSheet" aria-label="اقفلي الموديل">قفل</button>
    </div>
    <div class="productgrid">
    <div class="productmedia">
    <button type="button" class="imgbtn sheetimg" id="zoomBtn" aria-label="كبري صورة الموديل">
      <img src="${esc(img)}" alt="${esc(m.title)} كود ${esc(m.code)}${pc ? " لون " + esc(pc.name) : ""}${m.sizeLabel ? "، " + esc(m.sizeLabel) : ""}" />
      <span class="zoomhint">دوسي على الصورة للتكبير</span>
    </button>
    ${shots.length > 1 ? `<div class="thumbs" role="group" aria-label="صور اللون المختار">${shots.map((s, i) =>
      `<button type="button" data-shot="${i}" aria-pressed="${sheet.shot === i}" aria-label="صورة ${i + 1} من صور لون ${esc(pc?.name || "")}"><img src="${esc(s)}" alt="" loading="lazy" /></button>`).join("")}</div>` : ""}
    </div>
    <div class="productinfo">
    <div class="sheetbody">
      <h2 class="producttitle">${esc(m.title || "موديل TALIN")}</h2>
      <p class="variantline">${sheet.color ? esc(sheet.color) : ""}${sheet.sizeChoice ? " / " + esc(sheet.sizeChoice) : ""}${m.sizeLabel && !sheet.sizeChoice ? esc(m.sizeLabel) : ""}</p>
      <p class="productprice">${saleHTML(m.price, "productpricevalue")}</p>
      <p class="shipline">الشحن من ${egp(shippingFrom)} حسب المنطقة · <strong>الدفع عند الاستلام</strong></p>
      <p class="codeline">كود الموديل: ${esc(m.code)}</p>
      <ul class="trustlist">
        <li>معاينة عند الاستلام قبل ما تدفعي</li>
        <li>استبدال خلال أول 24 ساعة من الاستلام</li>
        <li>طلبات 5 قطع أو أكتر: ديبوزيت 20% والباقي عند الاستلام</li>
      </ul>
      ${m.colors.length ? `<div class="colorbox" id="order-color" tabindex="-1">
        <p>اختاري اللون، والصورة هتتغير للون اللي اخترتيه</p>
        <span class="err" data-err="color" role="alert" hidden></span>
        ${swatchesHTML(m, sheet.color)}
      </div>` : ""}
      <div class="specs">
        <h3>تفاصيل المنتج</h3>
        <ul>
          ${m.fabric ? `<li><strong>الخامة:</strong> ${esc(m.fabric)}</li>` : ""}
          ${m.colors.length ? `<li><strong>الألوان:</strong> ${m.colors.map((c) => esc(c.name)).join("، ")}</li>` : ""}
          ${m.sizeOptions?.length ? `<li><strong>المقاسات:</strong> ${m.sizeOptions.map(esc).join("، ")}</li>` : ""}
          ${m.sizeLabel ? `<li><strong>المقاس:</strong> ${esc(m.sizeLabel)}</li>` : ""}
          ${m.sizeGroup ? `<li><strong>قسم المقاس:</strong> ${esc(SIZE_GROUP_LABELS[m.sizeGroup])}</li>` : ""}
          <li><strong>القسم:</strong> ${esc(CATEGORY_LABELS[m.category])}</li>
          <li><strong>كود الموديل:</strong> ${esc(m.code)}</li>
        </ul>
        ${m.colorsNote ? `<p><strong>${esc(m.colorsNote)}</strong></p>` : ""}
        <details class="policydetails">
          <summary>الشحن والاستبدال</summary>
          <ul>
            <li>الدفع عند الاستلام، والمعاينة متاحة عند الاستلام.</li>
            <li>الطلبات 5 قطع أو أكتر: ديبوزيت 20% من الإجمالي شامل الشحن، انستا باي أو فودافون كاش على 01015484013 بشرط سكرين شوت التحويل على واتساب، والباقي عند الاستلام.</li>
            <li>الاستبدال خلال أول 24 ساعة من الاستلام.</li>
            <li>لا يوجد استرجاع، وفي حالة الاسترجاع تشرفينا في المكتب.</li>
          </ul>
        </details>
      </div>
      <div data-reviews-slot></div>
      <form id="orderForm" novalidate>
        ${m.sizeOptions?.length ? `<fieldset><legend>اختاري المقاس</legend><div class="sizeopts">${m.sizeOptions.map((s) =>
          `<button type="button" data-sizechoice="${esc(s)}" aria-pressed="${sheet.sizeChoice === s}">${esc(s)}</button>`).join("")}</div></fieldset>` : ""}
        <div class="qtyrow"><span><strong>الكمية</strong></span>
          <span class="controls">
            <button type="button" id="qtyMinus" aria-label="قللي الكمية">−</button>
            <strong aria-label="الكمية ${sheet.quantity}">${sheet.quantity}</strong>
            <button type="button" id="qtyPlus" aria-label="زودي الكمية">+</button>
          </span>
        </div>
        <button type="button" class="addbtn big" id="addToCartBtn" aria-label="أضف للعربة موديل كود ${esc(m.code)}">أضف للعربة</button>
        <div class="addedbox" id="addedBox" role="status" hidden>
          <p id="addedText"></p>
          <button type="button" class="darkbtn" id="openCartFromSheet">شوفي العربة وكملي الطلب</button>
          <p class="hint">أو كملي تسوق وضيفي موديلات تانية، العربة محفوظة.</p>
        </div>
        <p class="orline">أو اطلبي الموديل ده لوحده دلوقتي:</p>
        <label><span>الاسم</span><input class="field" id="f-name" aria-label="الاسم" maxlength="80" autocomplete="name" /><span class="err" data-err="name" role="alert" hidden></span></label>
        <label><span>رقم الموبايل الأول</span><input class="field ltr" id="f-phone1" aria-label="رقم الموبايل الأول" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx" maxlength="16" autocomplete="tel" /><span class="err" data-err="phone1" role="alert" hidden></span></label>
        <label><span>رقم موبايل تاني مختلف</span><input class="field ltr" id="f-phone2" aria-label="رقم موبايل تاني مختلف" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx" maxlength="16" /><span class="err" data-err="phone2" role="alert" hidden></span></label>
        <div class="twocol">
          <label><span>الوزن (كيلو)</span><input class="field" id="f-weight" aria-label="الوزن بالكيلو" inputmode="numeric" min="10" max="250" /><span class="err" data-err="weight" role="alert" hidden></span></label>
          <label><span>الطول (سم)</span><input class="field" id="f-height" aria-label="الطول بالسنتيمتر" inputmode="numeric" min="60" max="220" /><span class="err" data-err="height" role="alert" hidden></span></label>
        </div>
        <label><span>المنطقة</span>
          <select class="field" id="f-region" aria-label="المنطقة">
            <option value="">اختاري منطقتك</option>${regionOpts}
            <option value="${esc(OTHER_REGION)}">منطقة تانية مش في القايمة</option>
          </select><span class="err" data-err="region" role="alert" hidden></span></label>
        <label id="otherRegionWrap" hidden><span>اسم منطقتك</span>
          <input class="field" id="f-otherRegion" aria-label="اسم منطقتك" maxlength="80" />
          <span class="err" data-err="otherRegion" role="alert" hidden></span>
          <span class="hint">هنأكد سعر شحن منطقتك معاكي قبل تأكيد الطلب.</span></label>
        <p style="font-weight:700;margin:0">العنوان بالتفصيل (إجباري)</p>
        <label><span>الشارع</span><input class="field" id="f-street" aria-label="الشارع" maxlength="120" /><span class="err" data-err="street" role="alert" hidden></span></label>
        <div class="twocol">
          <label><span>رقم العمارة</span><input class="field" id="f-building" aria-label="رقم العمارة" maxlength="20" /><span class="err" data-err="building" role="alert" hidden></span></label>
          <label><span>الدور</span><input class="field" id="f-floor" aria-label="الدور" maxlength="20" /><span class="err" data-err="floor" role="alert" hidden></span></label>
        </div>
        <div class="twocol">
          <label><span>رقم الشقة</span><input class="field" id="f-apartment" aria-label="رقم الشقة" maxlength="20" /><span class="err" data-err="apartment" role="alert" hidden></span></label>
          <label><span>علامة مميزة</span><input class="field" id="f-landmark" aria-label="علامة مميزة" maxlength="120" placeholder="جنب/أمام إيه؟" /><span class="err" data-err="landmark" role="alert" hidden></span></label>
        </div>
        <label><span>تفاصيل إضافية للعنوان (اختياري)</span><textarea class="field" id="f-address" aria-label="تفاصيل إضافية للعنوان" rows="2" maxlength="300"></textarea></label>
        <label><span>ملاحظات (اختياري)</span><input class="field" id="f-notes" aria-label="ملاحظات" maxlength="300" /></label>
        ${honeypotHTML("f-website")}
        <div class="summary" id="summary"></div>
        <div class="errbox" id="errBox" role="alert" hidden></div>
        <a class="primarybtn wabtn" id="waBtn" href="#" target="_blank" rel="noreferrer" aria-label="أكدي الطلب واتساب على رقم ${WHATSAPP_ORDERS}">أكدي الطلب واتساب ${WHATSAPP_ORDERS}</a>
        <p class="status" id="waStatus" role="status" hidden>فتحنا واتساب برسالة الطلب يا قمر، دوسي إرسال هناك وبس. لو ما فتحش، انسخي الرسالة وابعتها على ${WHATSAPP_ORDERS}.</p>
        <button type="button" class="pillbtn wide" id="copyBtn">${sheet.copied ? "اتنسخت الرسالة ✅" : "انسخي رسالة الطلب"}</button>
        <p class="fine">الدفع عند الاستلام. دوسي الزرار الأخضر هيفتح واتساب على ${WHATSAPP_ORDERS} برسالة طلبك جاهزة، دوسي إرسال وبس.</p>
        <p class="fine plain">معاينة عند الاستلام · استبدال أول 24 ساعة · لا يوجد استرجاع، وفي حالة الاسترجاع تشرفينا في المكتب</p>
      </form>
    </div>
    </div>
    </div>
    ${similar.length ? `<div class="similar">
      <h3>موديلات مشابهة من نفس القسم</h3>
      <div class="similargird">${similar.map((x) => `
        <button type="button" class="similarcard" data-similar="${esc(x.code)}" aria-label="افتحي موديل كود ${esc(x.code)}">
          <img src="${esc(x.image)}" alt="${esc(x.title)} كود ${esc(x.code)}" loading="lazy" />
          <span class="similartitle">${esc(x.title || "موديل TALIN")}</span>
          <span class="codeline">كود ${esc(x.code)}</span>
          ${saleHTML(x.price)}
        </button>`).join("")}</div>
    </div>` : ""}`;
  if (prev) for (const [k, val] of Object.entries(prev)) { const el = $("f-" + k); if (el) el.value = val; }
  wireSheet();
  refreshSheetState();
}
function refreshSheetState() {
  const f = formValues();
  const { shipping, total } = totals(f);
  $("summary").innerHTML =
    `<p>سعر الموديل: ${egp(sheet.model.price * sheet.quantity)}</p>` +
    `<p>الشحن: ${f.region === "" ? "هيظهر بعد اختيار المنطقة" : shipping === null ? "هيتأكد معاكي قبل تأكيد الطلب" : egp(shipping)}</p>` +
    (total !== null ? `<p class="total">الإجمالي عند الاستلام: ${egp(total)}</p>` : "") +
    depositNoticeHTML(sheet.quantity, total);
  $("otherRegionWrap").hidden = f.region !== OTHER_REGION;
  $("waBtn").href = waHref(f);
  const errs = sheet.submitted ? fieldErrors(f) : {};
  document.querySelectorAll("[data-err]").forEach((el) => {
    const msg = errs[el.dataset.err];
    el.hidden = !msg;
    el.textContent = msg || "";
  });
  for (const key of ["name", "phone1", "phone2", "weight", "height", "region", "otherRegion", "street", "building", "floor", "apartment", "landmark"]) {
    const el = $("f-" + key);
    if (el) { el.classList.toggle("bad", Boolean(errs[key])); el.setAttribute("aria-invalid", String(Boolean(errs[key]))); }
  }
  $("order-color")?.classList.toggle("bad", Boolean(errs.color));
  const list = Object.values(errs);
  const box = $("errBox");
  box.hidden = list.length === 0;
  box.innerHTML = list.length
    ? `<p>لسه في خانات ناقصة، كمليها ودوسي تاني:</p><ul>${list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`
    : "";
  $("waStatus").hidden = !sheet.waOpened;
  if (sheet.waOpened) {
    $("waStatus").textContent = `فتحنا واتساب برسالة الطلب يا قمر${sheet.orderRef ? `، رقم طلبك ${sheet.orderRef}` : ""}، دوسي إرسال هناك وبس. لو ما فتحش، انسخي الرسالة وابعتها على ${WHATSAPP_ORDERS}.`;
  }
}
function wireSheet() {
  document.querySelectorAll("#sheet [data-reviews-slot]").forEach((slot) => { slot.innerHTML = reviewsHTML(); wireReviews(slot); });
  $("closeSheet").onclick = closeSheet;
  $("zoomBtn").onclick = () => {
    const shots = shotsOf();
    $("zoomImg").src = shots[Math.min(sheet.shot, shots.length - 1)];
    $("zoomImg").alt = `${sheet.model.title} كود ${sheet.model.code}${sheet.color ? " لون " + sheet.color : ""}`;
    $("zoom").hidden = false;
  };
  document.querySelectorAll("#sheet [data-shot]").forEach((b) => b.onclick = () => { sheet.shot = Number(b.dataset.shot); renderSheet(true); });
  document.querySelectorAll("#sheet .swatches [data-color]").forEach((b) => b.onclick = () => { sheet.color = b.dataset.color; sheet.shot = 0; renderSheet(true); });
  document.querySelectorAll("#sheet [data-sizechoice]").forEach((b) => b.onclick = () => { sheet.sizeChoice = b.dataset.sizechoice; renderSheet(true); });
  $("qtyMinus").onclick = () => { sheet.quantity = Math.max(1, sheet.quantity - 1); renderSheet(true); };
  $("qtyPlus").onclick = () => { sheet.quantity = Math.min(10, sheet.quantity + 1); renderSheet(true); };
  $("addToCartBtn").onclick = () => {
    addToCart(sheet.model, sheet.color, sheet.sizeChoice, sheet.quantity);
    $("addedText").textContent = `اتضاف للعربة: كود ${sheet.model.code}${sheet.color ? " لون " + sheet.color : ""}${sheet.sizeChoice ? " مقاس " + sheet.sizeChoice : ""} × ${sheet.quantity}`;
    $("addedBox").hidden = false;
    $("addedBox").scrollIntoView({ behavior: "smooth", block: "center" });
  };
  $("openCartFromSheet").onclick = () => { closeSheet(); openCart(); };
  document.querySelectorAll("#sheet [data-similar]").forEach((b) => b.onclick = () => {
    const found = MODELS.find((x) => x.code === b.dataset.similar);
    if (found) { openSheet(found); $("sheet").scrollTop = 0; }
  });
  for (const id of ["f-name", "f-phone1", "f-phone2", "f-weight", "f-height", "f-region", "f-otherRegion", "f-street", "f-building", "f-floor", "f-apartment", "f-landmark", "f-address", "f-notes"]) {
    const el = $(id);
    el.addEventListener("input", () => {
      if (id === "f-weight" || id === "f-height") el.value = el.value.replace(/[^0-9]/g, "");
      refreshSheetState();
    });
    el.addEventListener("change", refreshSheetState);
  }
  $("orderForm").addEventListener("submit", (e) => e.preventDefault());
  /* الزرار رابط واتساب مباشر: دوسة واحدة تفتح واتساب بالرسالة الجاهزة.
     لو الفورم ناقص، الدوسة بتقف والأخطاء بتظهر بدل ما تفتح واتساب. */
  $("waBtn").addEventListener("click", (e) => {
    sheet.submitted = true;
    const f = formValues();
    const errs = fieldErrors(f);
    const firstBad = Object.keys(errs)[0];
    refreshSheetState();
    if (firstBad) {
      e.preventDefault();
      const el = firstBad === "color" ? $("order-color") : $("f-" + firstBad);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus?.({ preventScroll: true });
      return;
    }
    if (Date.now() - (sheet.formStartedAt || 0) < 3000) {
      e.preventDefault();
      $("waStatus").hidden = false;
      $("waStatus").textContent = "استني ثواني يا قمر وراجعي بياناتك، وبعدين دوسي تأكيد الطلب.";
      return;
    }
    const fingerprint = orderMessage(f, "REF");
    const ref = sheet.recordedFor === fingerprint && sheet.orderRef ? sheet.orderRef : makeOrderRef();
    sheet.recordedFor = fingerprint;
    sheet.orderRef = ref;
    recordOrderFirst(singleOrderPayload(f, ref));
    $("waBtn").href = waHref(f, ref);
    sheet.waOpened = true;
    refreshSheetState();
  });
  $("copyBtn").onclick = async () => {
    const text = orderMessage(formValues());
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); ta.remove();
    }
    sheet.copied = true;
    $("copyBtn").textContent = "اتنسخت الرسالة ✅";
  };
}


/* ---------- cart (العربة) ----------
   Items persist in the customer's browser (localStorage) so the cart
   survives closing the page. Only code/color/size/quantity are stored;
   price and photo always resolve from the catalog. Shipping is charged
   once per cart order, and checkout is the same form + direct WhatsApp
   anchor to 01020540181 with every line in the message. */
const CART_KEY = "talin-cart-v1";
const cartLineKey = (i) => `${i.code}|${i.color}|${i.sizeChoice}`;
function loadCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    const items = [];
    for (const e of parsed) {
      const model = MODELS.find((m) => m.code === e?.code);
      if (!model) continue;
      const color = model.colors.some((c) => c.name === e.color) ? e.color : (model.colors[0]?.name || "");
      const sizeChoice = (model.sizeOptions || []).includes(e.sizeChoice) ? e.sizeChoice : (model.sizeOptions?.[0] || "");
      const quantity = Number.isFinite(e.quantity) ? Math.min(10, Math.max(1, Math.trunc(e.quantity))) : 1;
      const item = { code: model.code, color, sizeChoice, quantity };
      const existing = items.find((i) => cartLineKey(i) === cartLineKey(item));
      if (existing) existing.quantity = Math.min(10, existing.quantity + quantity);
      else items.push(item);
    }
    return items;
  } catch { return []; }
}
let cart = loadCart();
let cartState = { submitted: false, waOpened: false, copied: false, formStartedAt: Date.now() };
let cartToastTimer = null;
function saveCart() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {} }
function cartCount() { return cart.reduce((sum, i) => sum + i.quantity, 0); }
function refreshCartBadge() {
  $("cartCount").textContent = cartCount();
  $("cartBtn").setAttribute("aria-label", `افتحي العربة، فيها ${cartCount()} قطعة`);
}
function hideCartToast() { $("cartToast").hidden = true; clearTimeout(cartToastTimer); }
function addToCart(model, color, sizeChoice, quantity) {
  const item = {
    code: model.code,
    color: color || (model.colors[0]?.name || ""),
    sizeChoice: sizeChoice || (model.sizeOptions?.[0] || ""),
    quantity,
  };
  const existing = cart.find((i) => cartLineKey(i) === cartLineKey(item));
  if (existing) existing.quantity = Math.min(10, existing.quantity + quantity);
  else cart.push(item);
  saveCart();
  refreshCartBadge();
flushOutbox();
  $("cartToast").hidden = false;
  clearTimeout(cartToastTimer);
  cartToastTimer = setTimeout(hideCartToast, 4000);
}
function cartLines() {
  return cart.flatMap((item) => {
    const model = MODELS.find((m) => m.code === item.code);
    if (!model) return [];
    const colorObj = model.colors.find((c) => c.name === item.color) || null;
    return [{ item, model, colorObj, key: cartLineKey(item) }];
  });
}
function cartSubtotal() { return cartLines().reduce((sum, l) => sum + l.model.price * l.item.quantity, 0); }
function openCart() {
  cartState = { submitted: false, waOpened: false, copied: false, formStartedAt: Date.now() };
  renderCart();
  $("cartOverlay").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeCart() {
  $("cartOverlay").hidden = true;
  document.body.style.overflow = "";
}
function cartFormValues() {
  const v = (id) => ($(id)?.value || "");
  return {
    name: v("c-name"), phone1: v("c-phone1"), phone2: v("c-phone2"),
    weight: v("c-weight"), height: v("c-height"), region: v("c-region"),
    otherRegion: v("c-otherRegion"), street: v("c-street"), building: v("c-building"), floor: v("c-floor"), apartment: v("c-apartment"), landmark: v("c-landmark"), address: v("c-address"), notes: v("c-notes"),
  };
}
function cartFieldErrors(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = "اكتبي الاسم";
  if (!/^01[0125][0-9]{8}$/.test(normPhone(f.phone1))) e.phone1 = "رقم الموبايل الأول لازم يكون 11 رقم ويبدأ بـ 01";
  if (!/^01[0125][0-9]{8}$/.test(normPhone(f.phone2))) e.phone2 = "رقم الموبايل التاني لازم يكون 11 رقم ويبدأ بـ 01";
  else if (normPhone(f.phone1) === normPhone(f.phone2)) e.phone2 = "لازم رقمين موبايل مختلفين، الرقم التاني ما ينفعش يكون نفس الأول";
  if (!f.weight || Number(f.weight) < 10 || Number(f.weight) > 250) e.weight = "اكتبي الوزن بالكيلو";
  if (!f.height || Number(f.height) < 60 || Number(f.height) > 220) e.height = "اكتبي الطول بالسنتيمتر";
  if (!f.region) e.region = "اختاري المنطقة";
  if (f.region === OTHER_REGION && f.otherRegion.trim().length < 2) e.otherRegion = "اكتبي اسم منطقتك";
  addressErrors(f, e);
  return e;
}
function cartTotals(f) {
  const shipping = f.region && f.region !== OTHER_REGION ? shippingFor(f.region) : null;
  const subtotal = cartSubtotal();
  return { subtotal, shipping, total: shipping === null ? null : subtotal + shipping };
}
function cartOrderMessage(f, ref) {
  const { subtotal, shipping, total } = cartTotals(f);
  const region = f.region === OTHER_REGION ? f.otherRegion.trim() : f.region;
  const shownRef = ref || cartState.orderRef || "";
  const lines = [
    shownRef ? `طلب جديد من تالين ستور (عربة)، رقم الطلب ${shownRef}` : "طلب جديد من تالين ستور (عربة)",
    "الأصناف:",
  ];
  cartLines().forEach((l, idx) => {
    lines.push(`${idx + 1}) كود ${l.model.code}${l.item.color ? `، لون ${l.item.color}` : ""}${l.item.sizeChoice ? `، مقاس ${l.item.sizeChoice}` : ""} × ${l.item.quantity} — سعر القطعة ${egp(l.model.price)}، الإجمالي ${egp(l.model.price * l.item.quantity)}`);
  });
  lines.push(
    `المجموع الفرعي: ${egp(subtotal)}`,
    `الشحن: ${shipping === null ? "هيتأكد قبل تأكيد الطلب" : egp(shipping)}`,
    `الإجمالي عند الاستلام: ${total === null ? "هيتأكد مع الشحن" : egp(total)}`,
    ...depositMessageLines(cartCount(), total),
    `الاسم: ${f.name.trim()}`,
    `الموبايل: ${normPhone(f.phone1)} / ${normPhone(f.phone2)}`,
    `الوزن: ${f.weight} كيلو، الطول: ${f.height} سم`,
    `المنطقة: ${region}`,
    `العنوان بالتفصيل: ${detailedAddress(f)}`,
  );
  if (f.notes.trim()) lines.push(`ملاحظات: ${f.notes.trim()}`);
  return lines.join("\n");
}
function cartOrderPayload(f, ref) {
  const { subtotal, shipping, total } = cartTotals(f);
  const pieces = cartCount();
  const deposit = depositFor(pieces, total);
  const items = cartLines().map((l) => ({
    code: l.model.code,
    color: l.item.color || "",
    sizeChoice: l.item.sizeChoice || "",
    quantity: l.item.quantity,
    unitPrice: l.model.price,
    lineTotal: l.model.price * l.item.quantity,
  }));
  return {
    orderRef: ref,
    createdAt: new Date().toISOString(),
    status: STATUS_NEW,
    source: "cloudflare-store-cart",
    items,
    itemsSummary: items
      .map((i) => `كود ${i.code}${i.color ? `، لون ${i.color}` : ""}${i.sizeChoice ? `، مقاس ${i.sizeChoice}` : ""} × ${i.quantity} — ${i.lineTotal} جنيه`)
      .join("\n"),
    pieceCount: pieces,
    subtotal,
    shipping,
    total,
    deposit,
    remainder: deposit !== null && total !== null ? total - deposit : null,
    customerName: f.name.trim(),
    phone1: normPhone(f.phone1),
    phone2: normPhone(f.phone2),
    weightKg: Number(f.weight),
    heightCm: Number(f.height),
    region: f.region === OTHER_REGION ? f.otherRegion.trim() : f.region,
    street: f.street.trim(), building: f.building.trim(), floor: f.floor.trim(),
    apartment: f.apartment.trim(), landmark: f.landmark.trim(),
    address: detailedAddress(f),
    notes: f.notes.trim(),
    antiSpam: antiSpamFor(cartState.formStartedAt, "c-website"),
  };
}
function renderCart(keepForm) {
  const prev = keepForm ? cartFormValues() : null;
  const lines = cartLines();
  const regionOpts = SHIPPING_GROUPS.map((g) =>
    `<optgroup label="شحن ${egp(g.price)}">${g.regions.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("")}</optgroup>`).join("");
  const head = `<div class="sheethead">
      <h2>العربة (${cartCount()} قطعة)</h2>
      <button type="button" class="pillbtn" id="closeCart" aria-label="اقفلي العربة">قفل</button>
    </div>`;
  if (lines.length === 0) {
    $("cartSheet").innerHTML = head + `<div class="sheetbody"><div class="cartempty">
      <p class="big">العربة فاضية</p>
      <p class="dim2">دوسي «أضف للعربة» على أي موديل يعجبك وهيظهر هنا، والعربة بتفضل محفوظة حتى لو قفلتي الصفحة.</p>
      <button type="button" class="primarybtn" id="cartContinue">كملي تسوق</button>
    </div></div>`;
    $("closeCart").onclick = closeCart;
    $("cartContinue").onclick = closeCart;
    return;
  }
  $("cartSheet").innerHTML = head + `<div class="sheetbody">
    <ul class="cartlines" aria-label="أصناف العربة">${lines.map((l) => `
      <li class="cartline">
        <img src="${esc(l.colorObj ? l.colorObj.image : l.model.image)}" alt="${esc(l.model.title)} كود ${esc(l.model.code)}${l.item.color ? " لون " + esc(l.item.color) : ""}" loading="lazy" />
        <div class="info">
          <div class="top"><p>كود ${esc(l.model.code)}</p><p class="linetotal">${egp(l.model.price * l.item.quantity)}</p></div>
          <p class="meta">${esc(l.model.title)}${l.item.color ? " · لون " + esc(l.item.color) : ""}${l.item.sizeChoice ? " · مقاس " + esc(l.item.sizeChoice) : ""}</p>
          <p class="meta">سعر القطعة ${egp(l.model.price)}</p>
          <div class="controls">
            <span class="qty">
              <button type="button" data-cartminus="${esc(l.key)}" aria-label="قللي كمية كود ${esc(l.model.code)}">−</button>
              <strong aria-label="كمية كود ${esc(l.model.code)} ${l.item.quantity}">${l.item.quantity}</strong>
              <button type="button" data-cartplus="${esc(l.key)}" aria-label="زودي كمية كود ${esc(l.model.code)}">+</button>
            </span>
            <button type="button" class="remove" data-cartremove="${esc(l.key)}" aria-label="احذفي كود ${esc(l.model.code)} من العربة">حذف</button>
          </div>
        </div>
      </li>`).join("")}
    </ul>
    <div class="summary" id="cartSummary" style="margin-top:1rem"></div>
    <form id="cartForm" novalidate>
      <p style="font-weight:700;margin:0">بياناتك لإكمال الطلب</p>
      <label><span>الاسم</span><input class="field" id="c-name" aria-label="الاسم" maxlength="80" autocomplete="name" /><span class="err" data-cerr="name" role="alert" hidden></span></label>
      <label><span>رقم الموبايل الأول</span><input class="field ltr" id="c-phone1" aria-label="رقم الموبايل الأول" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx" maxlength="16" autocomplete="tel" /><span class="err" data-cerr="phone1" role="alert" hidden></span></label>
      <label><span>رقم موبايل تاني مختلف</span><input class="field ltr" id="c-phone2" aria-label="رقم موبايل تاني مختلف" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx" maxlength="16" /><span class="err" data-cerr="phone2" role="alert" hidden></span></label>
      <div class="twocol">
        <label><span>الوزن (كيلو)</span><input class="field" id="c-weight" aria-label="الوزن بالكيلو" inputmode="numeric" min="10" max="250" /><span class="err" data-cerr="weight" role="alert" hidden></span></label>
        <label><span>الطول (سم)</span><input class="field" id="c-height" aria-label="الطول بالسنتيمتر" inputmode="numeric" min="60" max="220" /><span class="err" data-cerr="height" role="alert" hidden></span></label>
      </div>
      <label><span>المنطقة</span>
        <select class="field" id="c-region" aria-label="المنطقة">
          <option value="">اختاري منطقتك</option>${regionOpts}
          <option value="${esc(OTHER_REGION)}">منطقة تانية مش في القايمة</option>
        </select><span class="err" data-cerr="region" role="alert" hidden></span></label>
      <label id="c-otherRegionWrap" hidden><span>اسم منطقتك</span>
        <input class="field" id="c-otherRegion" aria-label="اسم منطقتك" maxlength="80" />
        <span class="err" data-cerr="otherRegion" role="alert" hidden></span>
        <span class="hint">هنأكد سعر شحن منطقتك معاكي قبل تأكيد الطلب.</span></label>
      <p style="font-weight:700;margin:0">العنوان بالتفصيل (إجباري)</p>
        <label><span>الشارع</span><input class="field" id="c-street" aria-label="الشارع" maxlength="120" /><span class="err" data-cerr="street" role="alert" hidden></span></label>
        <div class="twocol">
          <label><span>رقم العمارة</span><input class="field" id="c-building" aria-label="رقم العمارة" maxlength="20" /><span class="err" data-cerr="building" role="alert" hidden></span></label>
          <label><span>الدور</span><input class="field" id="c-floor" aria-label="الدور" maxlength="20" /><span class="err" data-cerr="floor" role="alert" hidden></span></label>
        </div>
        <div class="twocol">
          <label><span>رقم الشقة</span><input class="field" id="c-apartment" aria-label="رقم الشقة" maxlength="20" /><span class="err" data-cerr="apartment" role="alert" hidden></span></label>
          <label><span>علامة مميزة</span><input class="field" id="c-landmark" aria-label="علامة مميزة" maxlength="120" placeholder="جنب/أمام إيه؟" /><span class="err" data-cerr="landmark" role="alert" hidden></span></label>
        </div>
        <label><span>تفاصيل إضافية للعنوان (اختياري)</span><textarea class="field" id="c-address" aria-label="تفاصيل إضافية للعنوان" rows="2" maxlength="300"></textarea></label>
      <label><span>ملاحظات (اختياري)</span><input class="field" id="c-notes" aria-label="ملاحظات" maxlength="300" /></label>
      ${honeypotHTML("c-website")}
      <div class="errbox" id="cartErrBox" role="alert" hidden></div>
      <a class="primarybtn wabtn" id="cartWaBtn" href="#" target="_blank" rel="noreferrer" aria-label="أكدي طلب العربة واتساب على رقم ${WHATSAPP_ORDERS}">أكدي الطلب واتساب ${WHATSAPP_ORDERS}</a>
      <p class="status" id="cartWaStatus" role="status" hidden>فتحنا واتساب برسالة الطلب يا قمر، دوسي إرسال هناك وبس. لو ما فتحش، انسخي الرسالة وابعتها على ${WHATSAPP_ORDERS}.</p>
      <button type="button" class="pillbtn wide" id="cartCopyBtn">${cartState.copied ? "اتنسخت الرسالة ✅" : "انسخي رسالة الطلب"}</button>
      <button type="button" class="pillbtn wide" id="cartContinue">كملي تسوق</button>
      <p class="fine">الدفع عند الاستلام، والشحن مرة واحدة على الطلب كله. دوسي الزرار الأخضر هيفتح واتساب على ${WHATSAPP_ORDERS} برسالة طلبك جاهزة، دوسي إرسال وبس.</p>
      <p class="fine plain">معاينة عند الاستلام · استبدال أول 24 ساعة · لا يوجد استرجاع، وفي حالة الاسترجاع تشرفينا في المكتب</p>
    </form>
  </div>`;
  if (prev) for (const [k, val] of Object.entries(prev)) { const el = $("c-" + k); if (el) el.value = val; }
  wireCart();
  refreshCartState();
}
function refreshCartState() {
  const f = cartFormValues();
  const { subtotal, shipping, total } = cartTotals(f);
  $("cartSummary").innerHTML =
    `<p>المجموع الفرعي (${cartCount()} قطعة): <strong>${egp(subtotal)}</strong></p>` +
    `<p>الشحن: ${f.region === "" ? "هيظهر بعد اختيار المنطقة، وبيتحسب مرة واحدة على الطلب كله" : shipping === null ? "هيتأكد معاكي قبل تأكيد الطلب" : egp(shipping) + " (مرة واحدة على الطلب كله)"}</p>` +
    (total !== null ? `<p class="total">الإجمالي عند الاستلام: ${egp(total)}</p>` : "") +
    depositNoticeHTML(cartCount(), total);
  $("c-otherRegionWrap").hidden = f.region !== OTHER_REGION;
  $("cartWaBtn").href = `${WHATSAPP_LINK}&text=${encodeURIComponent(cartOrderMessage(f))}`;
  const errs = cartState.submitted ? cartFieldErrors(f) : {};
  document.querySelectorAll("[data-cerr]").forEach((el) => {
    const msg = errs[el.dataset.cerr];
    el.hidden = !msg;
    el.textContent = msg || "";
  });
  for (const key of ["name", "phone1", "phone2", "weight", "height", "region", "otherRegion", "street", "building", "floor", "apartment", "landmark"]) {
    const el = $("c-" + key);
    if (el) { el.classList.toggle("bad", Boolean(errs[key])); el.setAttribute("aria-invalid", String(Boolean(errs[key]))); }
  }
  const list = Object.values(errs);
  const box = $("cartErrBox");
  box.hidden = list.length === 0;
  box.innerHTML = list.length
    ? `<p>لسه في خانات ناقصة، كمليها ودوسي تاني:</p><ul>${list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`
    : "";
  $("cartWaStatus").hidden = !cartState.waOpened;
  if (cartState.waOpened) {
    $("cartWaStatus").textContent = `فتحنا واتساب برسالة الطلب يا قمر${cartState.orderRef ? `، رقم طلبك ${cartState.orderRef}` : ""}، دوسي إرسال هناك وبس. لو ما فتحش، انسخي الرسالة وابعتها على ${WHATSAPP_ORDERS}.`;
  }
}
function wireCart() {
  $("closeCart").onclick = closeCart;
  $("cartContinue").onclick = closeCart;
  document.querySelectorAll("[data-cartminus]").forEach((b) => b.onclick = () => {
    const item = cart.find((i) => cartLineKey(i) === b.dataset.cartminus);
    if (item) { item.quantity = Math.max(1, item.quantity - 1); saveCart(); refreshCartBadge(); renderCart(true); }
  });
  document.querySelectorAll("[data-cartplus]").forEach((b) => b.onclick = () => {
    const item = cart.find((i) => cartLineKey(i) === b.dataset.cartplus);
    if (item) { item.quantity = Math.min(10, item.quantity + 1); saveCart(); refreshCartBadge(); renderCart(true); }
  });
  document.querySelectorAll("[data-cartremove]").forEach((b) => b.onclick = () => {
    cart = cart.filter((i) => cartLineKey(i) !== b.dataset.cartremove);
    saveCart(); refreshCartBadge(); renderCart(true);
  });
  for (const id of ["c-name", "c-phone1", "c-phone2", "c-weight", "c-height", "c-region", "c-otherRegion", "c-street", "c-building", "c-floor", "c-apartment", "c-landmark", "c-address", "c-notes"]) {
    const el = $(id);
    el.addEventListener("input", () => {
      if (id === "c-weight" || id === "c-height") el.value = el.value.replace(/[^0-9]/g, "");
      refreshCartState();
    });
    el.addEventListener("change", refreshCartState);
  }
  $("cartForm").addEventListener("submit", (e) => e.preventDefault());
  /* زرار واتساب رابط مباشر بكل أصناف العربة؛ لو الفورم ناقص الدوسة بتقف. */
  $("cartWaBtn").addEventListener("click", (e) => {
    cartState.submitted = true;
    const f = cartFormValues();
    const errs = cartFieldErrors(f);
    const firstBad = Object.keys(errs)[0];
    refreshCartState();
    if (firstBad) {
      e.preventDefault();
      const el = $("c-" + firstBad);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus?.({ preventScroll: true });
      return;
    }
    if (Date.now() - (cartState.formStartedAt || 0) < 3000) {
      e.preventDefault();
      $("cartWaStatus").hidden = false;
      $("cartWaStatus").textContent = "استني ثواني يا قمر وراجعي بياناتك، وبعدين دوسي تأكيد الطلب.";
      return;
    }
    const fingerprint = cartOrderMessage(f, "REF");
    const ref = cartState.recordedFor === fingerprint && cartState.orderRef ? cartState.orderRef : makeOrderRef();
    cartState.recordedFor = fingerprint;
    cartState.orderRef = ref;
    recordOrderFirst(cartOrderPayload(f, ref));
    $("cartWaBtn").href = `${WHATSAPP_LINK}&text=${encodeURIComponent(cartOrderMessage(f, ref))}`;
    cartState.waOpened = true;
    refreshCartState();
  });
  $("cartCopyBtn").onclick = async () => {
    const text = cartOrderMessage(cartFormValues());
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); ta.remove();
    }
    cartState.copied = true;
    $("cartCopyBtn").textContent = "اتنسخت الرسالة ✅";
  };
}
refreshCartBadge();

/* ---------- page wiring ---------- */
$("footerWa").href = WHATSAPP_LINK;
$("footerWa").textContent = `كلمينا واتساب ${WHATSAPP_ORDERS}`;
$("footerWa").setAttribute("aria-label", `كلمينا واتساب ${WHATSAPP_ORDERS}`);
$("shippingList").innerHTML =
  SHIPPING_GROUPS.map((g) => `<li><strong>${egp(g.price)}:</strong> ${g.regions.map(esc).join("، ")}</li>`).join("") +
  `<li>منطقتك مش في القايمة؟ اكتبيها في الطلب وهنأكد سعر الشحن معاكي قبل التأكيد.</li>`;
$("sort").addEventListener("change", (e) => { state.sort = e.target.value; renderGrid(); });
$("search").addEventListener("input", (e) => { state.search = e.target.value; renderGrid(); });
$("grid").addEventListener("click", (e) => {
  const card = e.target.closest(".modelcard");
  if (!card) return;
  const model = MODELS.find((m) => m.code === card.dataset.code);
  if (!model) return;
  const sw = e.target.closest(".swatches [data-color]");
  if (sw) {
    const color = model.colors.find((c) => c.name === sw.dataset.color);
    if (color) {
      card.dataset.color = color.name;
      card.querySelector(".imgbtn img").src = color.image;
      card.querySelectorAll(".swatches [data-color]").forEach((b) => b.setAttribute("aria-pressed", String(b === sw)));
    }
    return;
  }
  const addBtn = e.target.closest("[data-add]");
  if (addBtn) {
    addToCart(model, card.dataset.color || "", model.sizeOptions?.[0] || "", 1);
    const label = addBtn.querySelector("[data-addlabel]");
    label.textContent = "اتضاف للعربة ✓";
    setTimeout(() => { label.textContent = "أضف للعربة"; }, 2000);
    return;
  }
  if (e.target.closest("[data-open]")) openSheet(model);
});
$("catNav").addEventListener("click", (e) => {
  const b = e.target.closest("[data-navcat]"); if (!b) return;
  state.category = b.dataset.navcat; state.search = ""; $("search").value = "";
  renderAll();
});
$("activeFilters").addEventListener("click", (e) => {
  const b = e.target.closest("[data-clear]");
  if (!b) return;
  if (b.dataset.clear === "size") state.sizeGroup = "all"; else state.category = "all";
  renderAll();
});
const drawer = $("drawer");
function setDrawer(open) {
  drawer.hidden = !open;
  $("openFilters").setAttribute("aria-expanded", String(open));
  if (open) renderDrawer();
}
$("openFilters").onclick = () => setDrawer(true);
$("closeFilters").onclick = () => setDrawer(false);
$("showResults").onclick = () => setDrawer(false);
$("clearFilters").onclick = () => { state.sizeGroup = "all"; state.category = "all"; renderAll(); };
drawer.addEventListener("click", (e) => { if (e.target === drawer) setDrawer(false); });
$("sizeOptions").addEventListener("click", (e) => {
  const b = e.target.closest("[data-size]"); if (!b) return;
  state.sizeGroup = b.dataset.size; renderAll();
});
$("catOptions").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cat]"); if (!b) return;
  state.category = b.dataset.cat; renderAll();
});
$("sheetOverlay").addEventListener("click", (e) => { if (e.target === $("sheetOverlay")) closeSheet(); });
$("cartOverlay").addEventListener("click", (e) => { if (e.target === $("cartOverlay")) closeCart(); });
$("cartBtn").onclick = openCart;
$("toastOpenCart").onclick = () => { hideCartToast(); openCart(); };
$("closeZoom").onclick = () => { $("zoom").hidden = true; };
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("zoom").hidden) $("zoom").hidden = true;
  else if (!drawer.hidden) setDrawer(false);
  else if (!$("cartOverlay").hidden) closeCart();
  else if (!$("sheetOverlay").hidden) closeSheet();
});
renderAll();
/* ?model=CODE بيفتح الموديل على طول (لينكات فيسبوك). */
const codeParam = new URLSearchParams(window.location.search).get("model");
if (codeParam) {
  const found = MODELS.find((m) => m.code === codeParam.trim());
  if (found) openSheet(found);
}

// تكبير الصورة زي Diverso: الماوس يقف فتكبر فورًا وتتحرك معاه،
// والموبايل ضغطة على صورة الموديل تفتحها كبيرة وضغطة تانية تكبر أكتر.
function zoomFollow(e) {
  const btn = e.target.closest?.(".imgbtn, .similarcard");
  if (!btn) return;
  const img = btn.querySelector("img"); if (!img) return;
  const r = btn.getBoundingClientRect();
  const x = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
  const y = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100));
  img.style.transformOrigin = `${x}% ${y}%`;
  if (e.pointerType !== "touch") btn.classList.add("zooming");
}
document.addEventListener("pointermove", zoomFollow);
document.addEventListener("pointerover", zoomFollow);
document.addEventListener("pointerout", (e) => {
  const btn = e.target.closest?.(".imgbtn, .similarcard");
  if (btn && !btn.contains(e.relatedTarget)) {
    btn.classList.remove("zooming");
    const img = btn.querySelector("img");
    if (img) img.style.transformOrigin = "center top";
  }
});
const zoomEl = document.getElementById("zoom");
if (zoomEl) {
  const zoomImg = document.getElementById("zoomImg");
  zoomEl.addEventListener("click", (e) => {
    if (e.target.id === "zoomImg") zoomEl.classList.toggle("zoomed");
  });
  zoomEl.addEventListener("pointermove", (e) => {
    if (!zoomEl.classList.contains("zoomed") || !zoomImg) return;
    const r = zoomEl.getBoundingClientRect();
    zoomImg.style.transformOrigin =
      `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
  });
  const origClose = document.getElementById("closeZoom");
  if (origClose) origClose.addEventListener("click", () => zoomEl.classList.remove("zoomed"));
}
