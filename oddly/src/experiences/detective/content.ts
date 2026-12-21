import "server-only";
import type { L } from "@/lib/i18n";

export type Suspect = { name: L; role: L; statement: L };
export type Evidence = { title: L; body: L };
export type CaseContent = {
  opening: L[];
  suspects: Suspect[];
  evidence: Evidence[];
  /** How many of the evidence files may be opened. */
  budget: number;
  methods: L[];
};

/** Premium text: imported by the server only, and sent after the access check. */
export const room313: CaseContent = {
  opening: [
    { ar: "فندق سراب، ليلة شتوية. عند 11:10 مساءً انقطعت الكهرباء عن المبنى كله. عند 11:25 عادت.", en: "Hotel Mirage, a winter night. At 11:10 pm the power failed across the whole building. At 11:25 it came back." },
    { ar: "خلال ربع ساعة من الظلام اختفت من الغرفة 313 ساعة جيب أثرية تُعرف باسم «ساعة الصفر». الباب مغلق، والقفل سليم.", en: "In that quarter hour of darkness, an antique pocket watch known as “Zero Hour” vanished from Room 313. The door was shut and the lock was intact." },
    { ar: "أربعة أشخاص كانوا في الفندق. كل واحد منهم أخفى عنك شيئاً، لكن واحداً فقط سرق الساعة.", en: "Four people were in the hotel. Each of them kept something from you, but only one took the watch." },
  ],
  suspects: [
    {
      name: { ar: "ليلى", en: "Layla" },
      role: { ar: "موظفة الاستقبال", en: "Receptionist" },
      statement: { ar: "بقيت قرب الاستقبال طوال الانقطاع. ربما ابتعدت دقائق، لا أذكر بالضبط.", en: "I stayed near reception through the whole outage. I may have stepped away for a few minutes, I don't recall exactly." },
    },
    {
      name: { ar: "سمير", en: "Samir" },
      role: { ar: "مسؤول الصيانة", en: "Maintenance" },
      statement: { ar: "نزلت إلى القبو فوراً لإصلاح اللوحة. وبصراحة، بطاقتي الرئيسية ضائعة منذ ما قبل الانقطاع.", en: "I went straight down to the basement to fix the panel. And honestly, my master card had been missing since before the outage." },
    },
    {
      name: { ar: "د. نادية", en: "Dr. Nadia" },
      role: { ar: "نزيلة الغرفة 312", en: "Guest in Room 312" },
      statement: { ar: "الظلام يخيفني. عند 11:15 نزلت بالمصعد إلى الاستقبال لأطلب شمعة، ثم عدت إلى غرفتي.", en: "The dark frightens me. At 11:15 I took the lift down to reception to ask for a candle, then went back to my room." },
    },
    {
      name: { ar: "كريم", en: "Karim" },
      role: { ar: "جامع تحف، الغرفة 305", en: "Antiques collector, Room 305" },
      statement: { ar: "كنت نائماً منذ العاشرة. لم أعرف بالانقطاع إلا في الصباح.", en: "I had been asleep since ten. I only learned about the outage in the morning." },
    },
  ],
  evidence: [
    {
      title: { ar: "سجل قفل الغرفة 313", en: "Room 313 lock log" },
      body: { ar: "القفل يعمل ببطارية مستقلة. فُتح الباب عند 11:14 بالبطاقة الرئيسية رقم 2، المسجّلة باسم سمير.", en: "The lock runs on its own battery. The door was opened at 11:14 with master card no. 2, registered to Samir." },
    },
    {
      title: { ar: "تقرير الكهرباء", en: "Power report" },
      body: { ar: "انقطاع كامل من 11:10 إلى 11:25 شمل الإضاءة والمصاعد وهواتف الغرف. إضاءة السلالم وحدها بقيت تعمل بالبطارية.", en: "Total outage from 11:10 to 11:25, covering lights, lifts and room phones. Only the stairwell lighting stayed on, by battery." },
    },
    {
      title: { ar: "شهادة الطاهي", en: "The cook's account" },
      body: { ar: "نزل الطاهي إلى القبو بكشّاف عند 11:12 وبقي يضيء اللوحة لسمير حتى عادت الكهرباء. لم يفترقا.", en: "The cook went down with a torch at 11:12 and lit the panel for Samir until the power returned. They were never apart." },
    },
    {
      title: { ar: "أرضية الغرفة 313", en: "The floor of Room 313" },
      body: { ar: "قطرات شمع طازجة على السجادة قرب الخزنة. الشمعدان الموجود عادة في الغرفة 312 مفقود.", en: "Fresh drops of wax on the carpet near the safe. The candlestick normally kept in Room 312 is missing." },
    },
    {
      title: { ar: "كاميرا المطعم", en: "Restaurant camera" },
      body: { ar: "كاميرا ببطارية تُظهر ليلى توزّع الكشّافات على الزبائن من 11:11 إلى 11:23. تركت الاستقبال خالياً، وهذه مخالفة قد تكلّفها عملها.", en: "A battery camera shows Layla handing out torches to diners from 11:11 to 11:23. She left reception unattended, a breach that could cost her the job." },
    },
    {
      title: { ar: "هاتف كريم", en: "Karim's phone" },
      body: { ar: "مكالمة فيديو من 11:05 إلى 11:30 مع مشترٍ في الخارج، يظهر فيها وجهه دون انقطاع. لم يكن نائماً، بل يفاوض سراً.", en: "A video call from 11:05 to 11:30 with a buyer abroad, his face on screen throughout. He was not asleep; he was negotiating in secret." },
    },
  ],
  budget: 4,
  methods: [
    { ar: "كسر القفل أثناء الظلام", en: "Forced the lock in the dark" },
    { ar: "استخدم البطاقة الرئيسية المفقودة", en: "Used the missing master card" },
    { ar: "دخل من شرفة الغرفة المجاورة", en: "Came in from the next balcony" },
  ],
};
