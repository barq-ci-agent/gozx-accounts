# Sha7nai bot — Cloudflare Worker (free plan)

سيرفر البوت الكامل: يستقبل رسائل تيليجرام فورًا (webhook)، يسجل الطلبات، يرد على صاحب البوت،
ويخدم تطبيق gozx-accounts بـ API.

## ليه Worker
- مجاني بدون كارت: 100 ألف طلب/يوم، وKV مجاني.
- webhook فوري (مش polling كل 5 دقايق زي GitHub Actions).
- التوكن والمفاتيح تتحفظ كـ Secrets على السيرفر — مش في الريبو ولا في الصفحة.

## النشر (10 دقايق)
1. حساب Cloudflare مجاني (إيميل + كود تأكيد).
2. Workers & Pages ← Create ← Worker ← اسمه `sha7nai-bot`.
3. الصق كود `worker.js` ← Deploy.
4. Storage ← KV ← Create namespace باسم `ORDERS`، واربطه في الـ Worker باسم `ORDERS`.
5. Settings ← Variables and Secrets:
   - `BOT_TOKEN` (secret) = توكن @BotFather
   - `WEBHOOK_SECRET` (secret) = أي نص طويل عشوائي
   - `APP_KEY` (secret) = مفتاح التطبيق
6. اشبك الـ webhook:
   `https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=https://<worker>.workers.dev/tg/<WEBHOOK_SECRET>`
7. في التطبيق: إعدادات ← مزامنة سحابية ← حط لينك الـ Worker و `APP_KEY`.

## الأوامر
`/start` طريقة الإرسال · `/today` ملخص اليوم · `/list` آخر الطلبات ·
`تم التسليم 12` · `حالة 12 اتشحن`

## القاعدة المحاسبية
خصم 5 ج لكل تحصيل COD، والشحن بيتحسب لوحده ومش بيتخصم من التحصيل.
