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

## الجزء الثاني (جاهز)
- الفيديو: `elevator3d/elevator3d-part2.mp4` (1080×1920، 67 ث)، الصوت `voice2.mp3` (ElevenLabs)، المؤثرات `sfx2.py` → `sfx2.wav`
- الصفحة: `part2.html` + `js/part2.js` (الخط الزمني) + `js/world2.js` (بئر المصعد، هيكل الكابينة والفرامل، اللوحة الداخلية والذراع الحمرا، الدرج، البطاقة، لافتة "معطّل"، الفني الحقيقي Pete)
- التصدير: `node export2.js <i> <n> <outDir>` (عمّالين على جهاز بنواتين: تقريبًا ساعة ونص)
- `chars.js`: صار `rigInfo` مُصدَّر عشان يُستخدم مع Pete
- كشف وجه الغريب: `setReveal(k)` يرجّع ألوان الوجه والشعر من الـ `dk` attribute ويطيّح الكبوس
- تنبيه: لما يكون الغريب داخل الكابينة والإضاءة شغالة، استخدم `softCab()` وإلا الوجه يحترق من `cabFill`
- Pete: هيكله بالمتر من الأصل، لا تعيد تحجيمه (عقدة الـmesh فيها تحجيم سم يتجاهله الـskin)

## الجزء الثالث (فكرة)
الختام في الجزء الثاني: الأبواب تنفتح شوي لحالها والغريب بالكبوس واقف بالكابينة وعيونه تلمع. السؤال: "مين اللي كان معك في المصعد؟"

## الحقوق
- "3D Young Man Clark" لـ Sunny (CC-BY 4.0)
- "[FREE 3d] Stylized 3D Character" لـ shadowdarkdemon2 (CC-BY 4.0)
- Poly Haven (CC0)، ومنها concrete_wall_008 و brushed_concrete (منسوخة من nuclear/assets)
- Pete (عامل الموقع، `models/pete.glb` = `drydock/worker_b.glb`): شخصية Mixamo من Sketchfab، مصدرها الأصلي غير مسجّل في المستودع، تأكد من الترخيص قبل النشر

## قواعد Git
اشتغل على الفرع نفسه وادفع له فقط. لا تفتح PR إلا إذا طُلب.

# الصوت من المطبخ — الجزء الأول (مشروع جديد بنفس المحرك)
- الفيديو: `elevator3d/kitchen-part1.mp4` (1080×1920، 72.5 ث)، الصوت `kitchen_voice.mp3`، المؤثرات `sfx_kitchen.py` → `sfx_kitchen.wav`
- الصفحة: `kitchen.html` + `js/kitchen.js` (الخط الزمني) + `js/bedroom.js` (غرفة النوم، المطبخ، الأم، الجوال، شق الباب وظلال الأقدام)
- التصدير: `node exportk.js <i> <n> <outDir>`
- الأم: `models/mom.glb` = "Muslim woman" من Veterock على Sketchfab (CC-BY 4.0). خففته بـ gltf-transform (resize 1024، weld، simplify 0.35، metalrough لأن الأصل spec-gloss وthree ما يدعمه)
- هيكلها Unreal (upperarm_l, lowerarm_l, thigh_l ...). الوضعية تنحسب مرة وحدة بـ `aim()` في `makeMom`
- عيونها المغمضة: الحدقة والقزحية وبياض العين صارت بلون الجلد (الموديل ما فيه تعابير وجه)
- البطل نايم: `layHero()` يدوّر Clark −90° حول x. اللقطات القريبة لوجهه تستخدم `upZ = true` عشان راسه يكون فوق الكادر
- ظلال الأقدام تحت الباب: `feetAt(t)` + `K.drawGap()` (canvas للشق وللضوء على الأرض)
- انتبه: `g.add(mesh).position.set(...)` يحرك المجموعة نفسها مو الـmesh، لأن add يرجّع المجموعة

# الرحلة التي لم تعد — أميليا إيرهارت (مقطع واحد)
- الفيديو: `elevator3d/earhart.mp4` (1080×1920، 137 ث)، الصوت `earhart_voice.mp3`، المؤثرات `sfx_earhart.py` → `sfx_earhart.wav`
- الصفحة: `earhart.html` + `js/earhart.js` (الخط الزمني) + `js/pacific.js` (السماء Sky.js ومعها PMREM لكل وقت، المحيط بخريطة نورمال مولّدة وطبقتين متحركتين، الغيوم sprites، الطيارة، الكرة الأرضية من world-atlas، الجزر، النخيل instanced، السفن، الكابينة، غرفة الراديو، أغراض الجزيرة)
- التصدير: `node exporta.js <i> <n> <outDir>`
- الطيارة: `models/electra.glb` = "Lockheed 10 Electra" من Sketchfab (CC-BY)، وعليها رقم طيارة أميليا NR16020. الموديل مايل بزاوية، و`prepPlane()` يعدّله تلقائيًا (من الكابينة للذيل) ويحجّمه لطول جناح ١٦.٧٦ م
- مكتبات جديدة في lib: `addons/objects/Sky.js` (three r187)، `topojson-client.min.js`، وبيانات `assets/geo/land-110m.json` (world-atlas، ISC)
- مهم: الـbloom لازم يكون صفر في المشاهد الخارجية، لأن قيم Sky.js عالية وتغطي الصورة بضباب أبيض
- مهم: camera.far = 120000، و near = 0.6 برا (عشان ما يصير z-fighting من ارتفاع ١٦ كم) و 0.03 داخل الغرف والكابينة
- الطيار ما يبان وجهه أبدًا (الشخصيات الحقيقية ما نرسم وجوهها)

# The Camel Pool — بالإنجليزي (مقطع واحد)
- الفيديو: `elevator3d/camels.mp4` (1080×1920، 70.2 ث)، الصوت `camels_voice.mp3` (ElevenLabs)، المؤثرات `sfx_camels.py camels_cues.json` → `sfx_camels.wav`
- الصفحة: `camels.html` + `js/camels.js` (الخط الزمني، LINES بتوقيت الصوت، SHOTS مربوطة ببدايات الجمل عن طريق `L(i, offset)`، فتعديل التوقيت يكون في LINES بس) + `js/outback.js` (الصحراء والسماء والمسبح والحوش والبوابة والبلد والخزانات والمكيفات والشاحنة والبعارين)
- التصدير: `node exportc.js <i> <n> <outDir>` (و`W=540` للمعاينة). العامل 0 يكتب `camels_cues.json` بجانب مجلد الفريمات، وهو اللي يقراه سكربت المؤثرات
- البعير: `models/camel.glb` من Sketchfab (CC-BY، اكتب اسم صاحبه ورابطه هنا قبل النشر). شلت منه البطانية والرسن (mesh الـCoat). `models/camel_lod.glb` نسخة مبسطة (~1000 مثلث) بدون الشعر
- البعير يواجه −z في الموديل، و`makeCamel` يلفّه عشان يواجه +z. أسماء العظام بعد GLTFLoader بدون نقطة: `Neck001`…`Neck006`, `Head`, `Jaw`
- `camelPose()` يرجّع كل العظام لوضعها الأصلي قبل الأنيميشن، لأن عظام الرقبة ما لها tracks وتتراكم الدورانات. `neck` موجب ينزّل الراس (1.2 ≈ راس على ارتفاع 1.25 م)، و`headTo()` يزحزح البعير عشان راسه يوصل لهدف
- القطيع: `bakeHerd()` يخبز 6 وضعيات مشي و2 وقوف ووضعية شرب من الـLOD، ويرسمها InstancedMesh. `herdField()` يوزّع القطيع حسب كل لقطة
- السماء: قبة تدرّج (`buildDome`) للنهار والصباح، وSky.js للغروب بس. الـOutputPass يطبّق tone mapping على كل شي، عشان كذا ألوان القبة بدون tone mapping في المادة
- الليل: `E.envNight` + لمبة على عمود جنب المسبح
- الأشخاص: Clark بقبعة (`O.hat`) هو المزارع، ونسخ Clark بألوان ثانية هم الجار والناس
