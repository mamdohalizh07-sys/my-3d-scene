# MZ AI 3D STUDIO

نظام لتحويل فكرة أو سيناريو (عربي أو إنجليزي) إلى فيديو ثلاثي الأبعاد عمودي 9:16 (1080×1920) تلقائياً،
باستخدام Blender في وضع Headless، مع تعليق صوتي وموسيقى ومؤثرات وترجمة على الشاشة.

حالة كل مكوّن ونتائج الاختبارات الفعلية: **[STATUS.md](STATUS.md)**

## التشغيل السريع

```bash
bash mz_studio/setup.sh
```

```bash
mz_studio/.venv/bin/python mz_studio/mz.py make "سيارة الشرطة تطارد الشاحنة في شوارع المدينة ليلاً"
```

```bash
mz_studio/.venv/bin/python mz_studio/mz.py ui --port 7860
```

ثم افتح `http://localhost:7860`.

### الواجهة

| الصفحة | ما تفعله |
|---|---|
| **الاستوديو** `/` | 1) اكتب الفكرة أو السيناريو. 2) راجع خطة المشاهد وعدّلها: نص التعليق، والكاميرا، والبيئة، والوقت، والعناصر. يمكن إضافة مشهد أو حذفه أو نسخه أو تغيير ترتيبه، مع عنوان ومزاج للفيديو كله. 3) اختر الجودة (مع وقت متوقع) والخيارات، ثم ابدأ الإنتاج |
| **المشروع** `/p/<id>` | مراحل الإنتاج، والتقدم، والوقت المتبقي، والإطارات، ومعاينة كل مشهد فور جهوزه، ومشغّل الفيديو، والملفات مجمّعة (فيديو، Blender، GLB، صوت)، ومصادر المجسمات وتراخيصها. فيه أيضاً إيقاف الإنتاج، وحذف المشروع، و«استخدم هذه الخطة» لإعادة استعمالها |
| **المشاريع** `/projects` | معرض بصور مصغّرة وبحث بالعنوان |
| **مكتبة المجسمات** `/library` | بحث في كل المصادر بلا تنزيل، مع التراخيص، وقائمة العناصر التي يعرفها المحلل |
| **حالة النظام** `/system` | Blender وFFmpeg وأصوات Piper وGPU والمساحة والطابور وحالة كل مصدر |

## الأوامر

| الأمر | الوظيفة |
|---|---|
| `mz.py make "فكرة"` | فيديو كامل (الافتراضي: جودة preview) |
| `mz.py make --file scenario.txt --quality final` | من ملف سيناريو أو `script.json` |
| `mz.py make "..." --preview-only` | صورة معاينة لكل مشهد + ملفات blend/glb بدون تصيير الفيديو |
| `mz.py plan "فكرة"` | عرض خطة المشاهد فقط |
| `mz.py search "كرسي"` | البحث في كل مكتبات المجسمات |
| `mz.py fetch "camel"` | تنزيل أفضل GLB (أو توليده) |
| `mz.py ui` | الواجهة الرسومية |
| `bash tests/run_tests.sh` | اختبار كل الأدوات |

خيارات `make`: `--quality preview|standard|final`، `--no-voice`، `--no-music`، `--no-subs`، `--max-scenes N`، `--keep-frames`، `--name`.

## كتابة السيناريو

* **فكرة قصيرة** (سطر واحد) ← تتوسع تلقائياً إلى 5 مشاهد: افتتاحية، تقديم البطل، حدث، تفصيل، خاتمة.
* **سيناريو كامل**: افصل المشاهد بـ `مشهد 1:` / `Scene 1:` أو بسطر فارغ؛ نص كل مشهد هو التعليق الصوتي.
* **JSON** بصيغة `script.json` لتحكم كامل (المجسمات، البيئة، الوقت، حركة الكاميرا):

```json
{"title": "الميناء", "language": "ar", "mood": "epic",
 "scenes": [
  {"narration": "سفينة عملاقة تقترب من الميناء.", "environment": "sea", "time": "sunset",
   "camera": "flyover", "objects": [{"concept": "ship"}, {"concept": "crane", "count": 2}]}
 ]}
```

القيم المتاحة: `environment`: city, desert, sea, space, nature, indoor, construction.
`time`: day, sunset, night. `camera`: flyover, orbit, tracking, push_in, pull_out, crane, pan.
`mood`: epic, tense, calm, neutral. قائمة المجسمات (`concept`): انظر `core/concepts.py` (أكثر من 60 مفهوماً).

## المخرجات (`outputs/<project>/`)

| الملف | المحتوى |
|---|---|
| `final.mp4` | الفيديو النهائي 1080×1920، H.264 + AAC |
| `scenes/scene_XX.blend` | ملف Blender لكل مشهد (الخامات مدمجة) |
| `scenes/scene_XX.glb` | تصدير GLB لكل مشهد |
| `scenes/scene_XX_preview.png` | صورة معاينة |
| `clips/scene_XX.mp4` | مقطع كل مشهد |
| `audio/` | التعليق والموسيقى والمؤثرات والمزيج النهائي |
| `subtitles.ass` · `script.json` · `credits.txt` | الترجمة، خطة المشاهد، تراخيص المجسمات |

## الربط مع Claude Code (MCP)

ملف `.mcp.json` في جذر المستودع يعرّف خادمين:

* **mz-studio**: أدوات `plan_video` و`make_video` و`project_status` و`list_projects` و`search_models` و`fetch_model`.
* **blender**: خادم [mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) الأشهر للتحكم المباشر في Blender.
  يحتاج Blender يعمل ويستمع على المنفذ 9876. شغّله بدون شاشة عبر الأمر التالي (يبدأ الاستماع بعد نحو 10 ثوانٍ):

```bash
mz_studio/.venv/bin/python mz_studio/mcp/blender_headless_host.py --blend outputs/<project>/scenes/scene_01.blend
```

## البنية

```
mz.py                 واجهة سطر الأوامر
core/config.py        المسارات وإعدادات الجودة
core/concepts.py      قاموس عربي/إنجليزي ← مجسمات، بيئات، أوقات، أمزجة
core/script_parser.py تحليل السيناريو وتقسيمه إلى مشاهد
core/assets.py        البحث والتنزيل: محلي ← Poly Haven ← Objaverse ← Poly Pizza ← Sketchfab ← توليد إجرائي
core/audio.py         Piper TTS، موسيقى ومؤثرات مولدة، المزج مع خفض الموسيقى تحت الصوت
core/compose.py       FFmpeg: ترميز، انتقالات، ترجمة ASS عربية، دمج الصوت
core/pipeline.py      تنسيق المراحل وحفظ الحالة
blender/worker.py     بناء المشهد: الأرضية، HDRI، الإضاءة، التوزيع، الحركة، الكاميرا، التصيير
blender/procedural.py مولد مجسمات بديل (40 نوعاً)
blender/convert.py    تحويل glTF/OBJ/FBX إلى GLB
mcp/                  خادم MZ MCP ومضيف Blender MCP بدون شاشة
web/                  الواجهة (Flask)
tools/                فك ضغط Draco لملفات GLB (gltf-transform)
```
