import type { Locale } from "./i18n";

const strings = {
  title: ["لوحة التحكم", "Control room"],
  overview: ["نظرة عامة", "Overview"], experiences: ["التجارب", "Experiences"], products: ["المنتجات", "Products"], orders: ["الطلبات", "Orders"], users: ["المستخدمون", "Users"],
  statUsers: ["مستخدم مسجّل", "registered users"], statPlays: ["مرة لعب مكتملة", "completed plays"], statMembers: ["عضو ODDLY+ فعّال", "active ODDLY+ members"], statPending: ["طلب ينتظر قرارك", "orders awaiting you"],
  revenue: ["إيراد الطلبات المؤكدة", "Revenue from confirmed orders"], revenueNone: ["لا توجد طلبات مدفوعة مؤكدة بعد.", "No confirmed paid orders yet."],
  popular: ["أداء التجارب", "How experiences perform"], plays: ["مرات اللعب", "Plays"], players: ["لاعبون", "Players"], average: ["متوسط أفضل نتيجة", "Average best score"],
  newExperience: ["أنشئ تجربة", "Create experience"], newProduct: ["أنشئ منتجاً", "Create product"], edit: ["عدّل", "Edit"], save: ["احفظ التغييرات", "Save changes"], create: ["أنشئ", "Create"], preview: ["عاين", "Preview"],
  saved: ["حُفظت التغييرات.", "Changes saved."], back: ["رجوع", "Back"],
  titleAr: ["العنوان بالعربية", "Arabic title"], titleEn: ["العنوان بالإنجليزية", "English title"], taglineAr: ["الجملة التعريفية بالعربية", "Arabic tagline"], taglineEn: ["الجملة التعريفية بالإنجليزية", "English tagline"],
  descriptionAr: ["الوصف بالعربية", "Arabic description"], descriptionEn: ["الوصف بالإنجليزية", "English description"],
  slug: ["المعرّف في الرابط", "Address slug"], slugHint: ["حروف إنجليزية صغيرة وأرقام وشرطات", "Lowercase letters, digits and hyphens"],
  category: ["القسم", "Section"], engine: ["المحرّك", "Engine"], engineHint: ["«quiz» يعمل من الأسئلة أدناه دون برمجة. بقية المحركات لها محتوى ثابت.", "“quiz” runs from the questions below, no code needed. The other engines have fixed content."],
  access: ["الوصول", "Access"], free: ["مجانية", "Free"], premium: ["مدفوعة", "Premium"], status: ["الحالة", "Status"], draft: ["مسودة", "Draft"], published: ["منشورة", "Published"], archived: ["مؤرشفة", "Archived"],
  minutes: ["المدة بالدقائق", "Length in minutes"], maxPoints: ["أقصى نقاط", "Maximum points"], sort: ["الترتيب", "Order"],
  config: ["أسئلة الاختبار (JSON)", "Quiz questions (JSON)"], configHint: ["correct هو رقم الخيار الصحيح، والعدّ يبدأ من 0. تُستخدم مع محرّك quiz فقط.", "correct is the index of the right option, counting from 0. Used by the quiz engine only."],
  kind: ["النوع", "Type"], kindExperience: ["تجربة", "Experience"], kindMembership: ["عضوية", "Membership"], linked: ["التجربة المرتبطة", "Linked experience"], none: ["بلا", "None"], days: ["مدة العضوية بالأيام", "Membership days"],
  price: ["السعر", "Price"], currency: ["العملة", "Currency"], pointsPrice: ["السعر بالنقاط", "Price in points"], pointsHint: ["اتركه فارغاً لمنع الشراء بالنقاط", "Leave empty to disallow paying with points"], active: ["معروض في المتجر", "Shown in the store"], hidden: ["مخفي", "Hidden"],
  confirm: ["أكّد استلام المبلغ وافتح", "Confirm payment and unlock"], cancel: ["ألغِ الطلب", "Cancel order"], cancelSure: ["إلغاء هذا الطلب؟", "Cancel this order?"], confirmSure: ["هل استلمت المبلغ فعلاً؟ سيُفتح المنتج للعميل فوراً.", "Have you actually received the money? The product unlocks for the customer at once."],
  noOrders: ["لا توجد طلبات بعد.", "No orders yet."], ordersNote: ["الدفع الإلكتروني غير مفعّل: تواصل مع العميل عبر بريده، استلم المبلغ، ثم أكّد الطلب.", "Online payment is off: contact the customer by email, receive the money, then confirm the order."],
  points: ["نقطة", "points"], adjust: ["عدّل النقاط", "Adjust points"], adjustHint: ["مثل 100 أو 50-", "For example 100 or -50"], role: ["الدور", "Role"], admin: ["مدير", "Admin"], member: ["مستخدم", "Member"], makeAdmin: ["اجعله مديراً", "Make admin"], removeAdmin: ["أزل صلاحية المدير", "Remove admin"], roleSure: ["تغيير صلاحيات هذا الحساب؟", "Change this account's permissions?"],
  resetPassword: ["أنشئ كلمة مرور مؤقتة", "Create temporary password"], resetSure: ["ستتوقف كلمة المرور الحالية عن العمل ويُسجَّل خروج كل أجهزته.", "The current password stops working and all devices are logged out."], tempPassword: ["كلمة المرور المؤقتة، تظهر مرة واحدة", "Temporary password, shown once"],
  search: ["ابحث بالاسم أو البريد", "Search by name or email"], find: ["ابحث", "Search"], joined: ["انضم", "Joined"], noUsers: ["لا يوجد مستخدم مطابق.", "No matching user."],
  errSlug: ["هذا المعرّف مستخدم أو غير صالح.", "That slug is taken or not valid."], errConfig: ["محتوى الأسئلة غير صالح:", "The questions are not valid:"], errFields: ["تحقق من هذه الحقول:", "Check these fields:"], errLink: ["اختر تجربة مرتبطة، أو حدّد مدة العضوية.", "Choose a linked experience, or set the membership length."], errPoints: ["لا يمكن أن يصبح الرصيد سالباً.", "The balance cannot go below zero."],
} as const satisfies Record<string, readonly [string, string]>;

export type AdminKey = keyof typeof strings;
export const adminUi = (locale: Locale) => (key: AdminKey) => strings[key][locale === "ar" ? 0 : 1];
