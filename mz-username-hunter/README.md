# MZ USERNAME HUNTER

منصة عربية وإنجليزية لتوليد أسماء المستخدمين القصيرة (3 إلى 6 خانات) لمنصات TikTok وYouTube وSnapchat، وفحصها بنتائج صادقة.

**التقنيات:** Next.js 16، React 19، TypeScript، Supabase (Postgres وAuth)، بدون مكتبة واجهات.

## ما الذي يثبته الفحص

| الحالة | متى تظهر |
|---|---|
| محجوز | وجد الفحص حساباً عاماً أو خاصاً بالاسم نفسه، أو جرّبه المستخدم ورفضه التطبيق |
| متاح مؤكد | المستخدم جرّب الاسم في التطبيق نفسه وقبله ثم سجّل النتيجة. لا يظهر آلياً أبداً |
| غير مؤكد | لا يوجد ملف عام، وهذا لا يثبت التوفر (قد يكون الاسم محظوراً أو محجوزاً أو لحساب خاص) |
| غير صالح | يخالف قواعد التسمية في المنصة |

- **TikTok:** [oEmbed لملفات المبدعين](https://developers.tiktok.com/doc/embed-creator-profiles). عند 429 أو 403 أو صفحة تحقق يتوقف الفحص للجميع مؤقتاً، بلا إعادة محاولة ولا بروكسي ولا تسجيل دخول.
- **صفحة الاسم في TikTok (غير رسمية):** خطوة ثانية تكشف الحسابات الخاصة، وتقرأ رمز الحالة والاسم فقط. قد تخالف شروط TikTok وقد تتوقف في أي وقت، وعندها يبقى الفحص الرسمي. تُطفأ من الإدارة ← الحدود.
- **YouTube:** [channels.list مع forHandle](https://developers.google.com/youtube/v3/docs/channels/list) الرسمية. كل فحص بوحدة من 10,000 يومياً، وعند نفادها يتوقف حتى منتصف الليل بتوقيت المحيط الهادئ. تُمسح الإجابات قبل 30 يوماً حسب سياسة YouTube.
- **Snapchat:** لا وسيلة رسمية معروفة، فيعمل بوضع المرشحين ولا يتصل بالمنصة إطلاقاً.
- قواعد التسمية في `src/lib/platforms.ts`. راجعها مع صفحات المساعدة الرسمية قبل الإطلاق.

## التشغيل محلياً

المتطلبات: Node.js 22 وDocker.

```bash
npm install
```
```bash
npx supabase start
```
```bash
cp .env.example .env.local
```

اعرض المفاتيح المحلية ثم ضعها في `.env.local`:

```bash
npx supabase status -o env
```
```bash
npm run dev
```

رسائل التفعيل المحلية تصل إلى `http://127.0.0.1:54324`. وبدون Supabase يعمل الموقع بوضع الزائر: المولد فقط.

## متغيرات البيئة

| المتغير | سري؟ | الوصف |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | لا | عنوان الموقع بدون `/` في النهاية |
| `NEXT_PUBLIC_SUPABASE_URL` | لا | من Supabase ثم Project Settings ثم API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | لا | المفتاح العام، والحماية من RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | **نعم** | للخادم فقط، ويتجاوز RLS |
| `NEXT_PUBLIC_CONTACT_EMAIL` | لا | بريد التواصل الظاهر في الموقع (اختياري) |
| `YOUTUBE_API_KEY` | **نعم** | يفعّل YouTube. مفتاح من Google Cloud مقيّد بخدمة YouTube Data API v3 |
| `TIKTOK_OEMBED_URL` و`YOUTUBE_API_URL` | لا | للاختبارات فقط، اتركهما فارغين في الإنتاج |

قيم `NEXT_PUBLIC_` تُدمج وقت البناء، فأعد البناء بعد تغييرها.

## النشر

1. **أنشئ مشروع Supabase** واختر المنطقة الأقرب لمستخدميك.
2. **طبّق قاعدة البيانات:**
   ```bash
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```
   ```bash
   npx supabase db push
   ```
3. **إعدادات الدخول** في Supabase ثم Authentication:
   - ‏URL Configuration: ضع عنوان الموقع في Site URL، وأضف `https://YOUR_DOMAIN/**` إلى Redirect URLs.
   - ‏Email: فعّل تأكيد البريد، واجعل الحد الأدنى لكلمة المرور 8 مع حروف وأرقام.
   - ‏SMTP: اربط مزود بريد خاصاً بك. البريد المدمج في Supabase محدود جداً ولا يصلح للإنتاج.
4. **انشر الموقع.** على Netlify: اربط المستودع، واجعل Base directory هو `mz-username-hunter`، وأضف المتغيرات ثم انشر. ويعمل كذلك على Vercel (Root Directory) أو أي خادم Node عبر `npm run build` ثم `npm run start`.
5. **عيّن أول مدير:** سجّل حسابك في الموقع، ثم نفّذ في Supabase SQL Editor:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```
6. **تأكد من الفحص الحقيقي:** افحص اسماً تعرف أنه محجوز بحساب عام، ويجب أن تظهر «محجوز».
7. **شغّل الصيد في الخلفية:** قاعدة البيانات توقظ الموقع كل 15 ثانية ما دام هناك صيد مستمر. ضع عنوان موقعك مرة واحدة:
   ```sql
   update public.hunt_runner set site_url = 'https://YOUR_DOMAIN';
   ```
8. اربط مراقبة التشغيل بـ `/api/health`.

## الاختبارات

```bash
npm test
```
```bash
npm run test:db
```
```bash
npm run build
```
```bash
npm run test:e2e
```

- `test`: المولد وقواعد المنصات والفحص والتصدير.
- `test:db`: صلاحيات RLS والحدود على قاعدة محلية.
- `test:e2e`: الموقع كاملاً، بما فيه مقاسات الآيفون والآيباد. يحتاج `TIKTOK_OEMBED_URL=http://127.0.0.1:4010/oembed` و`YOUTUBE_API_KEY=test` و`YOUTUBE_API_URL=http://127.0.0.1:4010/youtube` في `.env.local`، ومتصفحاً عبر `npx playwright install chromium`.

اختبارات قاعدة البيانات والموقع ترفض العمل على قاعدة غير محلية لأنها تنشئ مستخدمين وتحذفهم.

## الحماية

- المتصفح يقرأ صفوف صاحبه فقط. الحصص ونتائج الفحص والإدارة لا يكتبها إلا الخادم.
- حصة يومية لكل خطة، وحد للطلبات في الدقيقة لكل مستخدم، وسقف للفحص لكل الموقع.
- سياسة CSP بمفتاح لكل طلب، ورفض الطلبات من مواقع أخرى، وتعطيل الصيغ في ملفات CSV.
- كل إجراء إداري يُسجَّل في `admin_audit_log`.

## ربط الدفع لاحقاً

لا توجد مدفوعات حالياً. زر «اطلب هذه الخطة» يرسل طلباً إلى الإدارة، والمدير يغيّر الخطة يدوياً. عند التعاقد مع بوابة دفع:

1. أنشئ صفحة الدفع لدى المزود من مسار خادم جديد.
2. استقبل إشعار الدفع في مسار مثل `/api/billing/webhook`، وتحقق من توقيعه.
3. حدّث صف المستخدم في `subscriptions`: `plan_id` و`status` و`source = 'payment'` و`provider` و`provider_subscription_id` و`current_period_end`.

الباقي جاهز: الدالة `effective_plan` تطبق الخطة، وتعيد المستخدم إلى المجانية عند انتهاء المدة أو تعثر الدفع.

## هيكل المشروع

```
src/app/[locale]     الصفحات بالعربية والإنجليزية
src/app/api          مسارات الخادم
src/components       مكونات الواجهة
src/lib/generator.ts المولد
src/lib/verify       فاحص مستقل لكل منصة
src/lib/server       الجلسات والحدود والفحص وتسجيل الأخطاء
supabase/migrations  الجداول والصلاحيات
tests                الاختبارات
```
