# المصعد 3D — ملف تسليم للجزء الثاني

## وين الشغل
- الفرع: `claude/great-ramanujan-zncjw2` (المستودع `my-3d-scene`)
- الجزء الأول جاهز: `elevator3d/elevator3d-part1.mp4` (1080×1920، 77 ث)
- الكود: `elevator3d/`
  - `index.html` + `js/main.js`: الخط الزمني (LINES، STICKERS، SHOTS، واجهة 2D فوق الـ3D: ترجمة، ملصقات، فقاعات، شاشة الخيارات، شاشة النهاية)
  - `js/world.js`: الكابينة، اللوبي، العمارة من برّا، الخامات (M)، `CAB`
  - `js/engine.js`: renderer، composer (bloom + grade: vig/red/fade/grain)، `renderPass`، loadEnv
  - `js/chars.js`: `makeHero` (Clark)، `makeStranger` (موديل الهودي متركّب له عظام بالكود)، `pose()` في إطار T-pose للشخصية، `solveArm()` (IK بسيط)، الكبوس، المفك، الجوال
  - `lookdev.html` + `js/lookdev.js`: لقطات اختبار
  - `models/`: clark.glb، stylized.glb، pete.glb (القديم، غير مستخدم)
  - `assets/`: HDR وخامات Poly Haven
  - `lib/`: three.js r187 محلي

## التشغيل والتصدير
- السيرفر: `python3 -m http.server 8124` من جذر المستودع
- Chromium يحتاج: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`
- `index.html?export&w=1080`، ثم `window.renderAt(t)` لكل فريم، ثم `#out.toDataURL('image/jpeg')` بـ 4 عمّال متوازية، 30fps
  - السرعة تقريبًا 0.8 ث للفريم لكل عامل، يعني تقريبًا 10 دقايق لـ 77 ث
- سكربت التصدير: `elevator3d/export.js` (يكتب في مجلد مؤقت، عدّل OUT)؛ والمؤثرات: `elevator3d/sfx.py` و`sfx.wav`
- الدمج:
  - صورة: `ffmpeg -framerate 30 -i fr/%05d.jpg`
  - صوت: voice.mp3 مع apad، ومعه sfx.wav بمستوى 0.8 عن طريق amix
  - ترميز: libx264، crf 21 (الملف تقريبًا 66MB، تحت حد GitHub)
- توقيت الجمل: `ffmpeg silencedetect` (-30dB, d=0.12)، ثم نطابق الجمل على مقاطع الكلام

## أسلوب الفيديو
- الترجمة نص أبيض بإطار أسود، بدون خلفية، أسفل الشاشة
- ملصقات ملونة (navy/red) أعلى الشاشة، وفقاعات كلام بيضاء
- زوايا كثيرة ولقطات قريبة؛ حيلة "cheat" لإخفاء جدار الكابينة لما تكون الكاميرا برّا
- ضوء أحمر للطوارئ بعد الانطفاء، وعيون الغريب تلمع

## الجزء الثاني (النص المقترح، ينتظر تسجيل الصوت من المستخدم)
الصح هو الخيار ١. نكشف وش يصير مع ٣ (فراغ المصعد تحت) و٢ (الهزّة تنزّل المصعد) و١ (الفرامل اليدوية، والمصعد يوصل الدور ٥، والباب ينفتح). بعدها يشيل الكبوس وعلى صدره بطاقة "فني صيانة". الصبح يجي الفني الحقيقي ويقول: "ما أحد من عندنا طلع أمس". الختام: "مين اللي كان معك في المصعد؟ والجواب في الجزء الثالث."

## الحقوق
- "3D Young Man Clark" لـ Sunny (CC-BY 4.0)
- "[FREE 3d] Stylized 3D Character" لـ shadowdarkdemon2 (CC-BY 4.0)
- Poly Haven (CC0)

## قواعد Git
اشتغل على الفرع نفسه وادفع له فقط. لا تفتح PR إلا إذا طُلب.
