# TALIN Store

متجر TALIN للانجيري والهوم وير والأطفال، مع داشبورد إدارة وقسم مسوقين مخفي بكود دخول لكل مسوق.

- الموقع الحي: https://talin-store.pages.dev
- الاستضافة: Cloudflare Pages (مشروع `talin-store`) بوضع Advanced Mode عبر `_worker.js`
- قاعدة البيانات: Cloudflare D1 مربوطة باسم `DB`

## البنية

- `index.html` + `app.js` + `styles.css` + `catalog.js` — واجهة المتجر والكتالوج
- `team.html` — داشبورد TALIN (إدارة الطلبات والمسوقين والعمولات)
- `marketers.html` — قسم المسوقين (طلب من صور المتجر، عمولة ثابتة لكل قطعة)
- `_worker.js` — API الطلبات والمسوقين وحماية السبام ومزامنة الشيت
- `assets/` — صور الموديلات بخلفية بيضاء
- `google-apps-script-secure.gs` — سكريبت مزامنة شيت الطلبات

## الأسرار (لا تُحفظ في المستودع أبدًا)

القيم التالية تُضبط في Cloudflare Pages → Settings → Variables and secrets فقط:

- `TEAM_ADMIN_TOKEN`
- `SHEET_WEBHOOK_URL`
- `SHEET_WEBHOOK_SECRET`

كود دخول الأدمن وهاشه غير موجودين في هذا المستودع؛ `ADMIN_CODE_HASH_SEED`
في `_worker.js` فارغ عمدًا ويُضبط خارج المستودع عند النشر.
