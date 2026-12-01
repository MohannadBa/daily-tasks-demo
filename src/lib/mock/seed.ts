/**
 * Fictional demo data (names, projects, tasks and files are invented). Dates are generated relative
 * to the moment the demo is first opened, so the system always looks "in use today".
 */
import type { TaskPriority } from '@/types';
import type { Db, DbComment, DbHistory, DbNotification, DbTask, L } from './db';

const H = 3600_000;
const D = 24 * H;

type State = 'assigned' | 'progress' | 'overdue' | 'review' | 'done' | 'late' | 'rejected' | 'transfer' | 'extension' | 'delegated_review';

interface TaskSpec {
  p: string; // project
  d: string; // department
  a: string; // assignee
  c: string; // creator (also approver unless `ap`)
  ap?: string;
  t: L;
  desc: L;
  pr: TaskPriority;
  s: State;
  ago: number; // created N days ago
  dur: number; // days allowed
  stars?: number;
  unrated?: boolean;
  fb?: L;
  to?: string; // transfer target / delegate
  files?: Array<{ n: string; type: string; label: L; hue: number; size: number }>;
}

const users: Array<{ id: string; ar: string; en: string; email: string; role: Db['users'][number]['role']; deps: string[]; tAr: string; tEn: string }> = [
  { id: 'u_admin', ar: 'خالد الراشد', en: 'Khalid Al-Rashed', email: 'admin@dailytasks.demo', role: 'ADMIN', deps: ['dep_eng'], tAr: 'المدير التنفيذي', tEn: 'Chief Executive' },
  { id: 'u_noura', ar: 'نورة القحطاني', en: 'Noura Al-Qahtani', email: 'manager@dailytasks.demo', role: 'PROJECT_MANAGER', deps: ['dep_eng', 'dep_site'], tAr: 'مديرة مشاريع', tEn: 'Project Manager' },
  { id: 'u_faisal', ar: 'فيصل الدوسري', en: 'Faisal Al-Dosari', email: 'faisal@dailytasks.demo', role: 'PROJECT_MANAGER', deps: ['dep_qa', 'dep_proc'], tAr: 'مدير الجودة والتشغيل', tEn: 'Quality & Operations Manager' },
  { id: 'u_abdullah', ar: 'عبدالله الحربي', en: 'Abdullah Al-Harbi', email: 'employee@dailytasks.demo', role: 'EMPLOYEE', deps: ['dep_eng'], tAr: 'مهندس مدني', tEn: 'Civil Engineer' },
  { id: 'u_reem', ar: 'ريم الشهري', en: 'Reem Al-Shehri', email: 'reem@dailytasks.demo', role: 'EMPLOYEE', deps: ['dep_eng'], tAr: 'مهندسة معمارية', tEn: 'Architect' },
  { id: 'u_salman', ar: 'سلمان العنزي', en: 'Salman Al-Anazi', email: 'salman@dailytasks.demo', role: 'EMPLOYEE', deps: ['dep_site'], tAr: 'مشرف موقع', tEn: 'Site Supervisor' },
  { id: 'u_hind', ar: 'هند الزهراني', en: 'Hind Al-Zahrani', email: 'hind@dailytasks.demo', role: 'EMPLOYEE', deps: ['dep_fin'], tAr: 'محاسبة', tEn: 'Accountant' },
  { id: 'u_majed', ar: 'ماجد السبيعي', en: 'Majed Al-Subaie', email: 'majed@dailytasks.demo', role: 'EMPLOYEE', deps: ['dep_proc'], tAr: 'أخصائي مشتريات', tEn: 'Procurement Specialist' },
  { id: 'u_lama', ar: 'لمى المطيري', en: 'Lama Al-Mutairi', email: 'lama@dailytasks.demo', role: 'EMPLOYEE', deps: ['dep_hr'], tAr: 'أخصائية موارد بشرية', tEn: 'HR Specialist' },
  { id: 'u_turki', ar: 'تركي الغامدي', en: 'Turki Al-Ghamdi', email: 'turki@dailytasks.demo', role: 'EMPLOYEE', deps: ['dep_qa'], tAr: 'مهندس جودة وسلامة', tEn: 'QHSE Engineer' },
  { id: 'u_amal', ar: 'أمل الشمري', en: 'Amal Al-Shammari', email: 'amal@dailytasks.demo', role: 'EMPLOYEE', deps: ['dep_eng'], tAr: 'مهندسة كهرباء', tEn: 'Electrical Engineer' },
  { id: 'u_yousef', ar: 'يوسف المالكي', en: 'Yousef Al-Malki', email: 'yousef@dailytasks.demo', role: 'EMPLOYEE', deps: ['dep_site'], tAr: 'مراقب تنفيذ', tEn: 'Construction Inspector' },
  { id: 'u_dana', ar: 'دانة العمري', en: 'Dana Al-Omari', email: 'dana@dailytasks.demo', role: 'EMPLOYEE', deps: ['dep_it'], tAr: 'محللة نظم', tEn: 'Systems Analyst' },
  { id: 'u_omar', ar: 'عمر الجهني', en: 'Omar Al-Juhani', email: 'omar@dailytasks.demo', role: 'EMPLOYEE', deps: ['dep_proc', 'dep_fin'], tAr: 'منسق عقود', tEn: 'Contracts Coordinator' },
];

const departments = [
  { id: 'dep_eng', code: 'ENG', nameAr: 'الإدارة الهندسية', nameEn: 'Engineering' },
  { id: 'dep_site', code: 'SITE', nameAr: 'التنفيذ والمواقع', nameEn: 'Site Execution' },
  { id: 'dep_proc', code: 'PROC', nameAr: 'المشتريات والعقود', nameEn: 'Procurement & Contracts' },
  { id: 'dep_fin', code: 'FIN', nameAr: 'الإدارة المالية', nameEn: 'Finance' },
  { id: 'dep_hr', code: 'HR', nameAr: 'الموارد البشرية', nameEn: 'Human Resources' },
  { id: 'dep_qa', code: 'QHSE', nameAr: 'الجودة والسلامة', nameEn: 'Quality, Health & Safety' },
  { id: 'dep_it', code: 'IT', nameAr: 'تقنية المعلومات', nameEn: 'Information Technology' },
];

const projects = [
  { id: 'p_tower', ar: 'برج الأعمال التجاري', en: 'Business Tower', dAr: 'برج مكاتب من 22 طابقاً على طريق الملك فهد — مرحلة الهيكل الإنشائي والتشطيبات.', dEn: '22-storey office tower on King Fahd Road — structural frame and finishing phase.', ago: 210 },
  { id: 'p_yasmin', ar: 'مجمع الياسمين السكني', en: 'Al-Yasmin Residential Compound', dAr: '64 فيلا سكنية مع المرافق والبنية التحتية — حي الياسمين، الرياض.', dEn: '64 villas with amenities and infrastructure — Al-Yasmin district, Riyadh.', ago: 160 },
  { id: 'p_hq', ar: 'تطوير المقر الرئيسي', en: 'Headquarters Renovation', dAr: 'إعادة تأهيل المقر الرئيسي وتجهيز مساحات العمل المشتركة.', dEn: 'Refurbishing the head office and fitting out shared workspaces.', ago: 95 },
  { id: 'p_iso', ar: 'برنامج الجودة ISO 9001', en: 'ISO 9001 Quality Program', dAr: 'تجهيز الشركة لشهادة الأيزو 9001 وتوثيق الإجراءات.', dEn: 'Preparing the company for ISO 9001 certification and documenting procedures.', ago: 120 },
  { id: 'p_digital', ar: 'التحول الرقمي 2026', en: 'Digital Transformation 2026', dAr: 'أتمتة سير العمل الداخلي والانتقال إلى الأنظمة السحابية.', dEn: 'Automating internal workflows and moving to cloud systems.', ago: 70 },
];

// [project, user, role]
const memberships: Array<[string, string, 'MANAGER' | 'EMPLOYEE']> = [
  ['p_tower', 'u_noura', 'MANAGER'], ['p_tower', 'u_abdullah', 'EMPLOYEE'], ['p_tower', 'u_reem', 'EMPLOYEE'], ['p_tower', 'u_salman', 'EMPLOYEE'], ['p_tower', 'u_amal', 'EMPLOYEE'], ['p_tower', 'u_yousef', 'EMPLOYEE'], ['p_tower', 'u_majed', 'EMPLOYEE'], ['p_tower', 'u_turki', 'EMPLOYEE'],
  ['p_yasmin', 'u_noura', 'MANAGER'], ['p_yasmin', 'u_faisal', 'MANAGER'], ['p_yasmin', 'u_abdullah', 'EMPLOYEE'], ['p_yasmin', 'u_salman', 'EMPLOYEE'], ['p_yasmin', 'u_yousef', 'EMPLOYEE'], ['p_yasmin', 'u_hind', 'EMPLOYEE'], ['p_yasmin', 'u_omar', 'EMPLOYEE'], ['p_yasmin', 'u_amal', 'EMPLOYEE'],
  ['p_hq', 'u_faisal', 'MANAGER'], ['p_hq', 'u_reem', 'EMPLOYEE'], ['p_hq', 'u_majed', 'EMPLOYEE'], ['p_hq', 'u_lama', 'EMPLOYEE'], ['p_hq', 'u_hind', 'EMPLOYEE'],
  ['p_iso', 'u_faisal', 'MANAGER'], ['p_iso', 'u_turki', 'EMPLOYEE'], ['p_iso', 'u_lama', 'EMPLOYEE'], ['p_iso', 'u_dana', 'EMPLOYEE'], ['p_iso', 'u_abdullah', 'EMPLOYEE'],
  ['p_digital', 'u_admin', 'MANAGER'], ['p_digital', 'u_noura', 'MANAGER'], ['p_digital', 'u_dana', 'EMPLOYEE'], ['p_digital', 'u_abdullah', 'EMPLOYEE'], ['p_digital', 'u_hind', 'EMPLOYEE'], ['p_digital', 'u_omar', 'EMPLOYEE'],
];

const img = (n: string, ar: string, en: string, hue: number) => ({ n, type: 'image/png', label: { ar, en }, hue, size: 1_480_000 + hue * 1000 });
const pdf = (n: string, ar: string, en: string, size = 820_000) => ({ n, type: 'application/pdf', label: { ar, en }, hue: 0, size });
const xls = (n: string, ar: string, en: string) => ({ n, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: { ar, en }, hue: 0, size: 96_000 });

const T = (ar: string, en: string): L => ({ ar, en });

const tasks: TaskSpec[] = [
  // ---- Commercial tower (Noura) ----
  { p: 'p_tower', d: 'dep_eng', a: 'u_abdullah', c: 'u_noura', t: T('مراجعة المخططات الإنشائية للطابق 14', 'Review structural drawings — level 14'), desc: T('مراجعة مخططات التسليح والأعمدة للطابق 14 ومطابقتها مع تقرير الاستشاري، ورفع الملاحظات قبل صب السقف.', 'Check reinforcement and column drawings for level 14 against the consultant report and raise comments before the slab pour.'), pr: 'HIGH', s: 'progress', ago: 2, dur: 4, files: [pdf('L14-structural-rev3.pdf', 'مخطط إنشائي', 'Structural drawing', 2_400_000)] },
  { p: 'p_tower', d: 'dep_eng', a: 'u_abdullah', c: 'u_noura', t: T('حساب كميات الخرسانة لأعمدة الطابق 15', 'Concrete quantity take-off — level 15 columns'), desc: T('إعداد جدول كميات الخرسانة وحديد التسليح لأعمدة الطابق 15 وإرساله للمشتريات.', 'Prepare the concrete and rebar quantity schedule for level 15 columns and send it to procurement.'), pr: 'MEDIUM', s: 'assigned', ago: 0.3, dur: 3 },
  { p: 'p_tower', d: 'dep_eng', a: 'u_abdullah', c: 'u_noura', t: T('تقرير فحص جودة صب سقف الطابق 12', 'QA report — level 12 slab pour'), desc: T('توثيق نتائج اختبار المكعبات وهبوط الخرسانة لسقف الطابق 12 مع الصور.', 'Document cube test and slump results for the level 12 slab with photos.'), pr: 'HIGH', s: 'review', ago: 5, dur: 5, files: [img('slab-L12-01.jpg', 'صب سقف الطابق 12', 'Level 12 slab pour', 32), img('slab-L12-02.jpg', 'اختبار المكعبات', 'Cube test', 200)] },
  { p: 'p_tower', d: 'dep_eng', a: 'u_abdullah', c: 'u_noura', t: T('تحديث جدول تسليم المخططات التنفيذية', 'Update shop-drawing submission log'), desc: T('تحديث سجل المخططات التنفيذية المرسلة للاستشاري وحالات الاعتماد.', 'Update the log of shop drawings sent to the consultant and their approval status.'), pr: 'LOW', s: 'done', ago: 14, dur: 3, stars: 5, fb: T('عمل منظم ودقيق، شكراً.', 'Well organised and accurate, thank you.') },
  { p: 'p_tower', d: 'dep_eng', a: 'u_abdullah', c: 'u_noura', t: T('الرد على استفسارات الاستشاري RFI-087', 'Respond to consultant RFI-087'), desc: T('إعداد الرد الفني على استفسار الاستشاري بخصوص فتحات التكييف في الجدران الحاملة.', 'Prepare the technical response to the consultant query about HVAC openings in load-bearing walls.'), pr: 'URGENT', s: 'overdue', ago: 4, dur: 2 },
  { p: 'p_tower', d: 'dep_eng', a: 'u_reem', c: 'u_noura', t: T('تنسيق واجهات الزجاج مع المورد', 'Coordinate curtain-wall glazing with supplier'), desc: T('مراجعة عينات الزجاج وتفاصيل التثبيت مع المورد واعتماد العينة النهائية.', 'Review glass samples and fixing details with the supplier and approve the final mock-up.'), pr: 'HIGH', s: 'progress', ago: 6, dur: 9 },
  { p: 'p_tower', d: 'dep_eng', a: 'u_reem', c: 'u_noura', t: T('مخططات توزيع الأثاث لطابق الإدارة', 'Furniture layout — executive floor'), desc: T('إعداد مخطط توزيع الأثاث والإضاءة لطابق الإدارة العليا.', 'Prepare the furniture and lighting layout for the executive floor.'), pr: 'MEDIUM', s: 'done', ago: 20, dur: 6, stars: 4, fb: T('تصميم ممتاز، يحتاج فقط مراجعة مسارات الطوارئ.', 'Great design; emergency routes needed one more pass.') },
  { p: 'p_tower', d: 'dep_eng', a: 'u_amal', c: 'u_noura', t: T('اعتماد لوحات التوزيع الكهربائي', 'Approve electrical distribution boards'), desc: T('مراجعة المواصفات الفنية للوحات التوزيع ومطابقتها مع المخططات المعتمدة.', 'Check the distribution board specs against the approved drawings.'), pr: 'HIGH', s: 'late', ago: 18, dur: 4, stars: 3, fb: T('النتيجة جيدة لكن التأخير أثّر على جدول التوريد.', 'Good result, but the delay affected the supply schedule.') },
  { p: 'p_tower', d: 'dep_eng', a: 'u_amal', c: 'u_noura', t: T('دراسة أحمال المولدات الاحتياطية', 'Standby generator load study'), desc: T('حساب الأحمال الحرجة واقتراح سعة المولد الاحتياطي.', 'Calculate critical loads and propose the standby generator capacity.'), pr: 'MEDIUM', s: 'extension', ago: 3, dur: 3 },
  { p: 'p_tower', d: 'dep_site', a: 'u_salman', c: 'u_noura', t: T('خطة رفع الرافعة البرجية للطابق 16', 'Tower-crane climbing plan — level 16'), desc: T('إعداد خطة رفع الرافعة البرجية وتصاريح العمل على المرتفعات.', 'Prepare the tower-crane climbing plan and work-at-height permits.'), pr: 'URGENT', s: 'progress', ago: 1, dur: 2 },
  { p: 'p_tower', d: 'dep_site', a: 'u_yousef', c: 'u_noura', t: T('فحص أعمال العزل المائي للقبو', 'Inspect basement waterproofing'), desc: T('فحص طبقات العزل المائي للقبو قبل الردم وتوثيق الاختبار بالصور.', 'Inspect basement waterproofing layers before backfilling and document the flood test.'), pr: 'HIGH', s: 'done', ago: 25, dur: 3, stars: 5, fb: T('توثيق ممتاز وفي الوقت المحدد.', 'Excellent documentation, on time.'), files: [img('basement-wp.jpg', 'عزل القبو', 'Basement waterproofing', 140)] },
  { p: 'p_tower', d: 'dep_site', a: 'u_yousef', c: 'u_noura', t: T('تقرير التقدم الأسبوعي للموقع', 'Weekly site progress report'), desc: T('إعداد تقرير التقدم الأسبوعي مع نسب الإنجاز والصور.', 'Prepare the weekly progress report with completion percentages and photos.'), pr: 'MEDIUM', s: 'review', ago: 3, dur: 3 },
  { p: 'p_tower', d: 'dep_proc', a: 'u_majed', c: 'u_noura', t: T('طلب عروض أسعار المصاعد', 'Request quotations — elevators'), desc: T('إرسال طلب عروض أسعار لثلاثة موردين للمصاعد ومقارنة العروض.', 'Send an RFQ for elevators to three suppliers and compare the offers.'), pr: 'HIGH', s: 'done', ago: 30, dur: 7, stars: 4, files: [xls('elevators-comparison.xlsx', 'مقارنة العروض', 'Offer comparison')] },
  { p: 'p_tower', d: 'dep_qa', a: 'u_turki', c: 'u_noura', t: T('تدقيق السلامة الشهري للموقع', 'Monthly site safety audit'), desc: T('جولة تدقيق السلامة الشهرية وإصدار تقرير المخالفات والإجراءات التصحيحية.', 'Monthly safety walk-through with a findings and corrective-actions report.'), pr: 'HIGH', s: 'progress', ago: 2, dur: 5 },

  // ---- Yasmin compound (Noura + Faisal) ----
  { p: 'p_yasmin', d: 'dep_eng', a: 'u_abdullah', c: 'u_noura', t: T('مراجعة شبكة تصريف مياه الأمطار', 'Review storm-water drainage network'), desc: T('مراجعة مناسيب شبكة تصريف الأمطار ومطابقتها مع مخطط الطرق.', 'Check storm-drain invert levels against the road layout.'), pr: 'MEDIUM', s: 'rejected', ago: 6, dur: 6 },
  { p: 'p_yasmin', d: 'dep_eng', a: 'u_abdullah', c: 'u_noura', t: T('اعتماد عينات البلاط للفلل نوع B', 'Approve tiling samples — type B villas'), desc: T('مقارنة عينات البلاط المقدمة واعتماد العينة المطابقة للمواصفات.', 'Compare submitted tile samples and approve the one that meets the spec.'), pr: 'LOW', s: 'done', ago: 22, dur: 4, stars: 4, fb: T('اختيار موفق.', 'Good choice.') },
  { p: 'p_yasmin', d: 'dep_eng', a: 'u_abdullah', c: 'u_faisal', t: T('تحديث مخطط الموقع العام بعد التعديلات', 'Update master site plan after changes'), desc: T('إدراج تعديلات البلدية على المخطط العام وإصدار النسخة المعدلة.', 'Incorporate the municipality comments into the master plan and issue the revision.'), pr: 'MEDIUM', s: 'late', ago: 28, dur: 5, stars: 3 },
  { p: 'p_yasmin', d: 'dep_site', a: 'u_salman', c: 'u_noura', t: T('استلام أعمال الخرسانة للفلل 21–28', 'Hand over concrete works — villas 21–28'), desc: T('استلام أعمال الهيكل الخرساني من المقاول من الباطن وتوثيق الملاحظات.', 'Receive the concrete frame from the subcontractor and log snag items.'), pr: 'HIGH', s: 'done', ago: 12, dur: 5, unrated: true, files: [img('villas-21-28.jpg', 'الفلل 21–28', 'Villas 21–28', 25)] },
  { p: 'p_yasmin', d: 'dep_site', a: 'u_salman', c: 'u_noura', t: T('جدولة أعمال الأسفلت للطرق الداخلية', 'Schedule asphalt works for internal roads'), desc: T('التنسيق مع مقاول الطرق لجدولة أعمال الأسفلت دون تعارض مع التمديدات.', 'Coordinate the road contractor so asphalt works do not clash with utilities.'), pr: 'MEDIUM', s: 'transfer', ago: 2, dur: 6, to: 'u_yousef' },
  { p: 'p_yasmin', d: 'dep_site', a: 'u_yousef', c: 'u_faisal', t: T('فحص تمديدات الصرف الصحي للمرحلة الثانية', 'Inspect sewage lines — phase 2'), desc: T('اختبار ضغط خطوط الصرف للمرحلة الثانية قبل الردم.', 'Pressure-test phase 2 sewage lines before backfilling.'), pr: 'HIGH', s: 'overdue', ago: 7, dur: 4 },
  { p: 'p_yasmin', d: 'dep_fin', a: 'u_hind', c: 'u_faisal', t: T('مطابقة مستخلصات المقاول لشهر أكتوبر', 'Reconcile October contractor invoices'), desc: T('مطابقة المستخلص الشهري مع تقارير الإنجاز المعتمدة قبل الصرف.', 'Match the monthly payment application against approved progress reports before payment.'), pr: 'HIGH', s: 'done', ago: 16, dur: 4, stars: 5, fb: T('دقيقة جداً.', 'Very precise.') },
  { p: 'p_yasmin', d: 'dep_fin', a: 'u_hind', c: 'u_faisal', t: T('تحديث التدفق النقدي للربع القادم', 'Update next-quarter cash-flow forecast'), desc: T('تحديث توقعات التدفق النقدي بناءً على جدول الدفعات المحدث.', 'Update the cash-flow forecast from the revised payment schedule.'), pr: 'MEDIUM', s: 'progress', ago: 3, dur: 7 },
  { p: 'p_yasmin', d: 'dep_proc', a: 'u_omar', c: 'u_faisal', t: T('تجديد عقد صيانة المصاعد', 'Renew elevator maintenance contract'), desc: T('مراجعة شروط عقد الصيانة الحالي والتفاوض على التجديد.', 'Review the current maintenance contract terms and negotiate the renewal.'), pr: 'LOW', s: 'assigned', ago: 1, dur: 10 },
  { p: 'p_yasmin', d: 'dep_eng', a: 'u_amal', c: 'u_noura', t: T('مخطط الإنارة الخارجية للحدائق', 'External landscape lighting layout'), desc: T('تصميم توزيع إنارة الحدائق والممرات مع حساب الأحمال.', 'Design garden and walkway lighting with load calculations.'), pr: 'MEDIUM', s: 'done', ago: 19, dur: 6, unrated: true },

  // ---- HQ renovation (Faisal) ----
  { p: 'p_hq', d: 'dep_eng', a: 'u_reem', c: 'u_faisal', t: T('تصميم مساحة العمل المشتركة', 'Design the shared co-working area'), desc: T('تصميم مساحة العمل المشتركة في الطابق الثاني مع غرف الاجتماعات.', 'Design the 2nd-floor co-working area with meeting pods.'), pr: 'HIGH', s: 'review', ago: 8, dur: 8, files: [pdf('coworking-concept.pdf', 'المفهوم التصميمي', 'Design concept', 3_100_000)] },
  { p: 'p_hq', d: 'dep_proc', a: 'u_majed', c: 'u_faisal', t: T('توريد أثاث المكاتب', 'Office furniture procurement'), desc: T('إصدار أمر شراء الأثاث بعد اعتماد العينات ومتابعة التوريد.', 'Issue the furniture PO after sample approval and track delivery.'), pr: 'MEDIUM', s: 'progress', ago: 5, dur: 12 },
  { p: 'p_hq', d: 'dep_hr', a: 'u_lama', c: 'u_faisal', t: T('خطة انتقال الموظفين أثناء التجديد', 'Staff relocation plan during works'), desc: T('إعداد خطة نقل الإدارات مؤقتاً وجدول الانتقال.', 'Prepare the temporary relocation plan and move schedule for departments.'), pr: 'MEDIUM', s: 'done', ago: 21, dur: 5, stars: 5 },
  { p: 'p_hq', d: 'dep_fin', a: 'u_hind', c: 'u_faisal', t: T('إعداد ميزانية أعمال التجديد', 'Prepare renovation budget'), desc: T('إعداد الميزانية التفصيلية لأعمال التجديد مع هامش الطوارئ.', 'Prepare the detailed renovation budget with contingency.'), pr: 'HIGH', s: 'late', ago: 35, dur: 6, stars: 4, files: [xls('hq-budget-v2.xlsx', 'الميزانية', 'Budget')] },

  // ---- ISO program (Faisal) ----
  { p: 'p_iso', d: 'dep_qa', a: 'u_turki', c: 'u_faisal', t: T('توثيق إجراء ضبط الوثائق', 'Document-control procedure'), desc: T('كتابة إجراء ضبط الوثائق والسجلات وفق متطلبات البند 7.5.', 'Write the documented-information control procedure per clause 7.5.'), pr: 'HIGH', s: 'done', ago: 26, dur: 7, stars: 5, fb: T('مرجع ممتاز للفريق.', 'An excellent reference for the team.') },
  { p: 'p_iso', d: 'dep_qa', a: 'u_turki', c: 'u_faisal', t: T('خطة التدقيق الداخلي', 'Internal audit plan'), desc: T('إعداد خطة التدقيق الداخلي للربع الأول وتوزيع المدققين.', 'Prepare the Q1 internal audit plan and assign auditors.'), pr: 'MEDIUM', s: 'progress', ago: 4, dur: 8 },
  { p: 'p_iso', d: 'dep_hr', a: 'u_lama', c: 'u_faisal', t: T('مصفوفة الكفاءات والتدريب', 'Competence & training matrix'), desc: T('إعداد مصفوفة الكفاءات لجميع الوظائف وتحديد الاحتياج التدريبي.', 'Build the competence matrix for all roles and identify training needs.'), pr: 'MEDIUM', s: 'review', ago: 6, dur: 6 },
  { p: 'p_iso', d: 'dep_it', a: 'u_dana', c: 'u_faisal', t: T('أرشفة السجلات إلكترونياً', 'Electronic records archive'), desc: T('إعداد هيكل الأرشفة الإلكترونية وصلاحيات الوصول.', 'Set up the electronic archive structure and access rights.'), pr: 'LOW', s: 'done', ago: 17, dur: 5, unrated: true },
  { p: 'p_iso', d: 'dep_eng', a: 'u_abdullah', c: 'u_faisal', t: T('مراجعة إجراء فحص المواد الواردة', 'Review incoming-material inspection procedure'), desc: T('مراجعة إجراء فحص المواد الواردة للمواقع واقتراح نماذج الفحص.', 'Review the site incoming-material inspection procedure and propose checklists.'), pr: 'MEDIUM', s: 'delegated_review', ago: 5, dur: 7, to: 'u_turki' },

  // ---- Digital transformation (Admin + Noura) ----
  { p: 'p_digital', d: 'dep_it', a: 'u_dana', c: 'u_admin', t: T('إطلاق نظام إدارة المهام لجميع الإدارات', 'Roll out the task system to all departments'), desc: T('تدريب الإدارات على النظام وتفعيل الحسابات وتثبيت التطبيق على الجوالات.', 'Train departments, activate accounts and install the app on phones.'), pr: 'URGENT', s: 'progress', ago: 3, dur: 10 },
  { p: 'p_digital', d: 'dep_it', a: 'u_dana', c: 'u_admin', t: T('ترحيل البريد إلى الخدمة السحابية', 'Migrate e-mail to the cloud service'), desc: T('ترحيل صناديق البريد وتفعيل التحقق الثنائي.', 'Migrate mailboxes and enable two-factor authentication.'), pr: 'HIGH', s: 'done', ago: 24, dur: 8, stars: 5 },
  { p: 'p_digital', d: 'dep_fin', a: 'u_hind', c: 'u_admin', t: T('أتمتة اعتماد طلبات الصرف', 'Automate payment-request approvals'), desc: T('تحويل نماذج طلبات الصرف الورقية إلى مسار اعتماد إلكتروني.', 'Turn paper payment-request forms into an electronic approval flow.'), pr: 'MEDIUM', s: 'review', ago: 9, dur: 9 },
  { p: 'p_digital', d: 'dep_eng', a: 'u_abdullah', c: 'u_noura', t: T('رقمنة سجل المخططات', 'Digitise the drawing register'), desc: T('نقل سجل المخططات الورقي إلى جدول مشترك مع روابط الملفات.', 'Move the paper drawing register to a shared sheet with file links.'), pr: 'LOW', s: 'done', ago: 32, dur: 6, unrated: true },
  { p: 'p_digital', d: 'dep_proc', a: 'u_omar', c: 'u_admin', t: T('بوابة الموردين الإلكترونية', 'Supplier e-portal'), desc: T('دراسة متطلبات بوابة تسجيل الموردين واستقبال العروض.', 'Gather requirements for a supplier registration and bidding portal.'), pr: 'MEDIUM', s: 'assigned', ago: 0.5, dur: 14 },
];

const commentsPool: Array<[L, 'a' | 'c']> = [
  [T('بدأت العمل، سأرفع المسودة الأولى غداً.', 'Started — first draft tomorrow.'), 'a'],
  [T('تذكير: الاستشاري طلب النسخة قبل نهاية الأسبوع.', 'Reminder: the consultant needs it before the end of the week.'), 'c'],
  [T('تم التواصل مع المورد وبانتظار رده.', 'Contacted the supplier, waiting for their reply.'), 'a'],
  [T('ممتاز، أرجو إرفاق الصور مع التقرير.', 'Great — please attach the photos to the report.'), 'c'],
  [T('أنهيت 70% من العمل، المتبقي يحتاج اعتماد المخطط المعدل.', '70% done; the rest needs the revised drawing approved.'), 'a'],
];

const completion: L[] = [
  T('تم الانتهاء من المهمة وإرفاق الملفات المطلوبة.', 'Task finished, required files attached.'),
  T('أنجزت العمل وتمت مراجعته مع الفريق.', 'Work done and reviewed with the team.'),
  T('تم التنفيذ حسب المواصفات، التفاصيل في المرفقات.', 'Executed to spec — details in the attachments.'),
];

export function buildSeed(now: number): Db {
  const iso = (t: number) => new Date(t).toISOString();
  let n = 0;
  const id = (p: string) => `${p}_${(n++).toString(36).padStart(3, '0')}`;
  const db: Db = {
    version: 2,
    seededAt: iso(now),
    currentUserId: null,
    company: { id: 'co_1', name: T('شركة تجريبية للمقاولات', 'Demo Contracting Co.'), timezone: 'Asia/Riyadh', reminderOffsetsMinutes: [1440, 60] },
    users: users.map((u, i) => ({
      id: u.id,
      name: { ar: u.ar, en: u.en },
      email: u.email,
      role: u.role,
      locale: 'ar',
      isActive: true,
      createdAt: iso(now - (240 - i * 6) * D),
      departments: u.deps.map((d, j) => ({ departmentId: d, isPrimary: j === 0 })),
      title: { ar: u.tAr, en: u.tEn },
    })),
    departments: departments.map((d, i) => ({ ...d, isActive: true, sortOrder: i + 1 })),
    projects: projects.map((p) => ({ id: p.id, name: { ar: p.ar, en: p.en }, description: { ar: p.dAr, en: p.dEn }, status: 'ACTIVE', createdAt: iso(now - p.ago * D) })),
    members: memberships.map(([projectId, userId, role]) => ({ projectId, userId, role, joinedAt: iso(now - (projects.find((p) => p.id === projectId)!.ago - 2) * D) })),
    tasks: [],
    comments: [],
    attachments: [],
    commentAttachments: {},
    history: [],
    submissions: [],
    transfers: [],
    extensions: [],
    ratings: [],
    ratingRevisions: [],
    notifications: [],
    personal: [],
    categories: [
      { id: 'cat_dwg', code: 'DRAWINGS', nameAr: 'مخططات', nameEn: 'Drawings' },
      { id: 'cat_rep', code: 'REPORTS', nameAr: 'تقارير', nameEn: 'Reports' },
      { id: 'cat_con', code: 'CONTRACTS', nameAr: 'عقود', nameEn: 'Contracts' },
      { id: 'cat_pho', code: 'PHOTOS', nameAr: 'صور الموقع', nameEn: 'Site photos' },
      { id: 'cat_oth', code: 'OTHER', nameAr: 'أخرى', nameEn: 'Other' },
    ],
    documents: [],
    reports: [],
    audit: [],
    pushEnabled: {},
  };

  const hist = (taskId: string, action: DbHistory['action'], actorId: string | null, at: number, metadata: Record<string, unknown> = {}) =>
    db.history.push({ id: id('h'), taskId, action, actorId, metadata, createdAt: iso(at) });
  const notify = (userId: string, type: DbNotification['type'], task: DbTask, actorId: string | null, at: number, read: boolean) =>
    db.notifications.push({ id: id('n'), userId, type, taskId: task.id, projectId: task.projectId, actorId, readAt: read ? iso(at + H) : null, createdAt: iso(at) });
  const comment = (taskId: string, authorId: string, body: L, at: number, isCompletionNote = false): DbComment => {
    const c = { id: id('c'), taskId, authorId, body, isCompletionNote, createdAt: iso(Math.min(at, now - 60_000)) };
    db.comments.push(c);
    return c;
  };

  tasks.forEach((s, i) => {
    const created = now - s.ago * D - (i % 5) * H;
    let deadline = created + s.dur * D;
    if (s.s === 'overdue' && deadline > now - 6 * H) deadline = now - (8 + (i % 3) * 10) * H;
    if (['progress', 'assigned', 'review', 'rejected', 'transfer', 'extension', 'delegated_review'].includes(s.s) && deadline < now + 5 * H) deadline = now + (20 + (i % 4) * 14) * H;
    const task: DbTask = {
      id: id('t'),
      projectId: s.p,
      departmentId: s.d,
      title: s.t,
      description: s.desc,
      deadline: iso(deadline),
      originalDeadline: iso(deadline),
      priority: s.pr,
      status: 'ASSIGNED',
      assigneeId: s.a,
      createdById: s.c,
      approverId: s.ap ?? s.c,
      startedAt: null,
      completedAt: null,
      completedLate: null,
      reopenCount: 0,
      cycle: 1,
      cycleStartedAt: iso(created),
      createdAt: iso(created),
      updatedAt: iso(created),
    };
    db.tasks.push(task);
    hist(task.id, 'CREATED', s.c, created);
    const isMe = (u: string) => u === 'u_abdullah' || u === 'u_noura' || u === 'u_faisal' || u === 'u_admin';
    notify(s.a, 'TASK_ASSIGNED', task, s.c, created, s.s !== 'assigned' || !isMe(s.a));

    if (s.s === 'assigned') return;
    const started = created + Math.min(4 * H, (now - created) / 3);
    task.status = 'IN_PROGRESS';
    task.startedAt = iso(started);
    task.updatedAt = iso(started);
    hist(task.id, 'STARTED', s.a, started);

    // a couple of replies
    const span = Math.max(H, Math.min(now, deadline) - started);
    commentsPool.slice(i % 3, (i % 3) + 1 + (i % 2)).forEach(([body, who], k) => {
      const at = started + span * (0.25 + k * 0.25);
      const c = comment(task.id, who === 'a' ? s.a : s.c, body, at);
      hist(task.id, 'COMMENTED', c.authorId, at);
    });

    const files = (commentId: string, at: number) => {
      if (!s.files) return;
      db.commentAttachments[commentId] = s.files.map((f) => {
        const att = { id: id('a'), taskId: task.id, fileName: f.n, contentType: f.type, sizeBytes: f.size, uploadedById: s.a, commentId, createdAt: iso(at), confirmed: true, art: { label: f.label, hue: f.hue } };
        db.attachments.push(att);
        return att.id;
      });
    };

    if (s.s === 'progress' || s.s === 'overdue') {
      if (s.s === 'overdue') notify(s.a, 'TASK_OVERDUE', task, null, deadline + 60_000, false);
      else if (deadline - now < D) notify(s.a, 'TASK_DEADLINE_APPROACHING', task, null, deadline - D, false);
      if (s.files) {
        const at = started + span * 0.5;
        const c = comment(task.id, s.c, T('المرفقات المرجعية للمهمة.', 'Reference files for this task.'), at);
        files(c.id, at);
      }
      return;
    }

    if (s.s === 'transfer') {
      const at = now - 5 * H;
      db.transfers.push({ id: id('tr'), taskId: task.id, cycleNo: 1, fromId: s.a, toId: s.to!, reason: T('أنا مكلف بأعمال استلام الفلل هذا الأسبوع، ويوسف أقرب لموقع الطرق.', "I'm handling villa hand-overs this week; Yousef is closer to the road works."), status: 'PENDING', depth: 1, requestedAt: iso(at), respondedAt: null, responseNote: null, closedAt: null });
      hist(task.id, 'TRANSFER_REQUESTED', s.a, at);
      notify(s.to!, 'TASK_TRANSFER_REQUESTED', task, s.a, at, false);
      return;
    }

    if (s.s === 'extension') {
      const at = now - 3 * H;
      db.extensions.push({ id: id('ex'), taskId: task.id, cycleNo: 1, requestedById: s.a, reason: T('بانتظار بيانات الأحمال النهائية من مورد التكييف.', 'Waiting for final HVAC load data from the supplier.'), requestedMinutes: 48 * 60, status: 'PENDING', grantedMinutes: null, previousDeadline: task.deadline, newDeadline: null, decidedById: null, decidedAt: null, decisionNote: null, createdAt: iso(at) });
      hist(task.id, 'EXTENSION_REQUESTED', s.a, at);
      notify(s.c, 'TASK_EXTENSION_REQUESTED', task, s.a, at, false);
      return;
    }

    if (s.s === 'delegated_review') {
      // Assignee delegated (transfer accepted) → delegate submitted → waiting for the delegator's review.
      const tAt = started + span * 0.2;
      db.transfers.push({ id: id('tr'), taskId: task.id, cycleNo: 1, fromId: s.a, toId: s.to!, reason: T('تركي متخصص في إجراءات الجودة.', 'Turki specialises in quality procedures.'), status: 'ACCEPTED', depth: 1, requestedAt: iso(tAt), respondedAt: iso(tAt + 2 * H), responseNote: T('تمام، سأتولاها.', "Sure, I'll take it."), closedAt: iso(tAt + 2 * H) });
      hist(task.id, 'TRANSFER_REQUESTED', s.a, tAt);
      hist(task.id, 'TRANSFER_ACCEPTED', s.to!, tAt + 2 * H);
      task.assigneeId = s.to!;
      const at = now - 4 * H;
      const c = comment(task.id, s.to!, T('أنهيت مراجعة الإجراء وأرفقت نموذج الفحص المقترح.', 'Procedure reviewed; proposed checklist attached.'), at, true);
      db.submissions.push({ id: id('s'), taskId: task.id, cycleNo: 1, stage: 'DELEGATOR', status: 'PENDING', submittedById: s.to!, reviewerId: s.a, commentId: c.id, forwardedFromId: null, decidedById: null, decidedAt: null, decisionReason: null, decidedAsAdmin: false, createdAt: iso(at) });
      task.status = 'PENDING_REVIEW';
      task.updatedAt = iso(at);
      hist(task.id, 'SUBMITTED', s.to!, at);
      notify(s.a, 'TASK_SUBMITTED', task, s.to!, at, false);
      return;
    }

    // submitted at least once
    const subAt = s.s === 'review' ? now - (3 + (i % 4) * 5) * H : s.s === 'late' ? deadline + (6 + (i % 3) * 8) * H : s.s === 'rejected' ? now - 30 * H : started + (deadline - started) * 0.8;
    const c = comment(task.id, s.a, completion[i % completion.length]!, subAt, true);
    files(c.id, subAt);
    const sub = { id: id('s'), taskId: task.id, cycleNo: 1, stage: 'MANAGER' as const, status: 'PENDING' as const, submittedById: s.a, reviewerId: task.approverId, commentId: c.id, forwardedFromId: null, decidedById: null, decidedAt: null, decisionReason: null, decidedAsAdmin: false, createdAt: iso(subAt) };
    db.submissions.push(sub);
    hist(task.id, 'SUBMITTED', s.a, subAt);
    notify(task.approverId, 'TASK_SUBMITTED', task, s.a, subAt, s.s !== 'review');
    task.status = 'PENDING_REVIEW';
    task.updatedAt = iso(subAt);
    if (s.s === 'review') return;

    const decAt = subAt + (s.s === 'rejected' ? 6 : 3) * H;
    if (s.s === 'rejected') {
      Object.assign(db.submissions[db.submissions.length - 1]!, { status: 'REJECTED', decidedById: task.approverId, decidedAt: iso(decAt), decisionReason: T('المناسيب عند غرف التفتيش 4 و5 لا تطابق مخطط الطرق المعتمد، يرجى المراجعة.', 'Invert levels at manholes 4 and 5 do not match the approved road layout — please revise.') });
      hist(task.id, 'REJECTED', task.approverId, decAt);
      notify(s.a, 'TASK_REJECTED', task, task.approverId, decAt, false);
      task.status = 'IN_PROGRESS';
      task.updatedAt = iso(decAt);
      return;
    }
    Object.assign(db.submissions[db.submissions.length - 1]!, { status: 'APPROVED', decidedById: task.approverId, decidedAt: iso(decAt) });
    hist(task.id, 'APPROVED', task.approverId, decAt);
    hist(task.id, 'COMPLETED', task.approverId, decAt, { completedLate: subAt > deadline });
    notify(s.a, 'TASK_APPROVED', task, task.approverId, decAt, true);
    task.status = 'COMPLETED';
    task.completedAt = iso(decAt);
    task.completedLate = subAt > deadline;
    task.updatedAt = iso(decAt);
    if (s.stars) {
      db.ratings.push({ taskId: task.id, stars: s.stars, feedback: s.fb ?? null, employeeId: s.a, ratedById: task.approverId, needsReview: false, createdAt: iso(decAt + 2 * H), updatedAt: iso(decAt + 2 * H) });
      db.ratingRevisions.push({ id: id('rr'), taskId: task.id, changedById: task.approverId, previousStars: null, newStars: s.stars, previousFeedback: null, newFeedback: s.fb ?? null, createdAt: iso(decAt + 2 * H) });
    }
    // Completed tasks' files are registered in the project's Documents Center.
    if (s.files) {
      for (const aid of db.commentAttachments[c.id] ?? []) {
        const a = db.attachments.find((x) => x.id === aid)!;
        db.documents.push({ id: id('doc'), projectId: task.projectId, title: a.art!.label, description: null, categoryId: a.contentType.startsWith('image/') ? 'cat_pho' : a.contentType.includes('sheet') ? 'cat_rep' : 'cat_dwg', source: 'TASK_SUBMISSION', visibility: 'PROJECT_MEMBERS', fileName: a.fileName, contentType: a.contentType, sizeBytes: a.sizeBytes, uploadedById: a.uploadedById, taskId: task.id, submissionId: sub.id, departmentId: task.departmentId, createdAt: iso(decAt), confirmed: true, art: a.art });
      }
    }
  });

  // Manual documents
  const docs: Array<[string, L, string, string, string, number, string, number]> = [
    ['p_tower', T('عقد المقاول الرئيسي', 'Main contractor agreement'), 'cat_con', 'main-contract-signed.pdf', 'application/pdf', 4_200_000, 'u_noura', 180],
    ['p_tower', T('المخططات المعمارية المعتمدة — الإصدار C', 'Approved architectural drawings — rev C'), 'cat_dwg', 'architectural-rev-C.pdf', 'application/pdf', 18_400_000, 'u_noura', 120],
    ['p_tower', T('صورة جوية للموقع — نوفمبر', 'Aerial site photo — November'), 'cat_pho', 'aerial-nov.jpg', 'image/jpeg', 2_900_000, 'u_salman', 9],
    ['p_yasmin', T('رخصة البناء', 'Building permit'), 'cat_oth', 'building-permit.pdf', 'application/pdf', 640_000, 'u_faisal', 150],
    ['p_yasmin', T('الجدول الزمني الرئيسي', 'Master schedule'), 'cat_rep', 'master-schedule.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 210_000, 'u_noura', 60],
    ['p_hq', T('المفهوم التصميمي للمقر', 'HQ design concept'), 'cat_dwg', 'hq-concept.pdf', 'application/pdf', 6_100_000, 'u_reem', 40],
    ['p_iso', T('دليل الجودة — مسودة', 'Quality manual — draft'), 'cat_rep', 'quality-manual-draft.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 380_000, 'u_turki', 30],
    ['p_digital', T('خارطة طريق التحول الرقمي', 'Digital roadmap'), 'cat_rep', 'digital-roadmap.pdf', 'application/pdf', 1_250_000, 'u_admin', 50],
  ];
  docs.forEach(([projectId, title, categoryId, fileName, contentType, sizeBytes, by, ago], k) =>
    db.documents.push({ id: id('doc'), projectId, title, description: null, categoryId, source: 'MANUAL', visibility: k === 0 ? 'MANAGERS_ONLY' : 'PROJECT_MEMBERS', fileName, contentType, sizeBytes, uploadedById: by, taskId: null, submissionId: null, departmentId: null, createdAt: iso(now - ago * D), confirmed: true, art: { label: title, hue: 30 + k * 40 } }),
  );

  // Personal tasks (private to their owner)
  const personal: Array<[string, L, L | null, number | null, TaskPriority, boolean]> = [
    ['u_abdullah', T('تجديد رخصة الهيئة السعودية للمهندسين', 'Renew Saudi Council of Engineers licence'), T('قبل نهاية الشهر', 'Before month end'), 6, 'HIGH', false],
    ['u_abdullah', T('قراءة كود البناء السعودي — الفصل 9', 'Read Saudi Building Code — chapter 9'), null, 10, 'LOW', false],
    ['u_abdullah', T('تحضير عرض اجتماع الأحد', "Prepare Sunday's meeting slides"), null, 2, 'MEDIUM', false],
    ['u_abdullah', T('حجز دورة إدارة المشاريع PMP', 'Book the PMP course'), null, null, 'MEDIUM', true],
    ['u_noura', T('مراجعة تقييمات الربع للفريق', 'Review quarterly team evaluations'), null, 4, 'HIGH', false],
    ['u_noura', T('الاتصال بالاستشاري بخصوص الواجهات', 'Call the consultant about the façade'), null, 1, 'URGENT', false],
    ['u_noura', T('تحديث عرض مجلس الإدارة', 'Update board presentation'), null, null, 'MEDIUM', true],
    ['u_admin', T('اعتماد سياسة كلمات المرور الجديدة', 'Approve new password policy'), null, 3, 'MEDIUM', false],
  ];
  personal.forEach(([userId, title, notes, due, priority, done], k) =>
    db.personal.push({ id: id('pt'), userId, title, notes, dueAt: due === null ? null : iso(now + due * D), priority, status: done ? 'DONE' : 'OPEN', completedAt: done ? iso(now - 2 * D) : null, createdAt: iso(now - (8 + k) * D), updatedAt: iso(now - (2 + k) * D) }),
  );

  // Ready reports for the manager persona
  db.reports.push({ id: id('rp'), userId: 'u_noura', type: 'PROJECTS', params: {}, includesRatings: false, locale: 'ar', createdAt: iso(now - 2 * D) });
  db.reports.push({ id: id('rp'), userId: 'u_noura', type: 'EMPLOYEE', params: { userId: 'u_abdullah' }, includesRatings: true, locale: 'ar', createdAt: iso(now - 6 * D) });

  // Admin audit trail
  for (const u of db.users.slice(1)) db.audit.push({ id: id('au'), userId: u.id, action: 'USER_CREATED', actorId: 'u_admin', metadata: { role: u.role }, createdAt: u.createdAt });

  return db;
}
