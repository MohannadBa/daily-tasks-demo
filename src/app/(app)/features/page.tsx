'use client';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileBarChart2,
  FolderOpen,
  GitBranch,
  Languages,
  Lock,
  NotebookPen,
  Smartphone,
  Timer,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/logo';
import { Stars } from '@/components/stars';
import { Badge, Card, LinkButton } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

type Txt = { ar: string; en: string };
const T = (ar: string, en: string): Txt => ({ ar, en });

interface Feature {
  icon: LucideIcon;
  title: Txt;
  body: Txt;
  points: Txt[];
  href: string;
  cta: Txt;
  preview: ReactNode;
}

/* ---------- small previews built from the real UI components ---------- */

function StatusPreview() {
  const { t } = useT();
  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge tone="gray">{t('Assigned')}</Badge>
      <Badge tone="blue">{t('In progress')}</Badge>
      <Badge tone="amber">{t('Pending approval')}</Badge>
      <Badge tone="red">{t('Overdue')}</Badge>
      <Badge tone="green">{t('Completed')}</Badge>
    </div>
  );
}

function FlowPreview({ steps }: { steps: Txt[] }) {
  const { locale } = useT();
  return (
    <ol className="flex flex-wrap items-center gap-1.5 text-xs">
      {steps.map((s, i) => (
        <li key={i} className="flex items-center gap-1.5">
          <span className={clsx('rounded-full px-2.5 py-1 font-medium ring-1 ring-inset', i === steps.length - 1 ? 'bg-success-50 text-success-700 ring-success-200' : 'bg-brand-50 text-brand-700 ring-brand-200')}>{s[locale]}</span>
          {i < steps.length - 1 && <ChevronRight className="h-3.5 w-3.5 text-slate-300 rtl:-scale-x-100" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

function ProgressPreview() {
  const { locale } = useT();
  const rows = [
    { l: T('برج الأعمال التجاري', 'Commercial Tower'), v: 72 },
    { l: T('مجمع الياسمين', 'Al-Yasmin Compound'), v: 58 },
    { l: T('برنامج الجودة', 'ISO Program'), v: 41 },
  ];
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.l.en}>
          <div className="flex justify-between text-xs text-slate-600">
            <span>{r.l[locale]}</span>
            <span className="tabular-nums">{r.v}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${r.v}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function NotificationPreview() {
  const { locale } = useT();
  return (
    <div className="space-y-2">
      {[T('عمل بانتظار مراجعتك', 'Work submitted for review'), T('اقتراب الموعد النهائي', 'Deadline approaching')].map((x, i) => (
        <div key={i} className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5">
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-hidden />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900">{x[locale]}</p>
            <p className="truncate text-[11px] text-slate-500">{i === 0 ? T('عبدالله الحربي · قبل 3 ساعات', 'Abdullah Al-Harbi · 3 hours ago')[locale] : T('خلال 24 ساعة', 'Within 24 hours')[locale]}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function RatingPreview() {
  const { locale } = useT();
  return (
    <div className="space-y-2">
      {[
        { n: T('ريم الشهري', 'Reem Al-Shehri'), v: 4.5 },
        { n: T('عبدالله الحربي', 'Abdullah Al-Harbi'), v: 4.2 },
      ].map((r) => (
        <div key={r.n.en} className="flex items-center justify-between gap-2 text-sm">
          <span className="truncate text-slate-700">{r.n[locale]}</span>
          <span className="flex items-center gap-1.5">
            <Stars value={r.v} size={14} />
            <span className="text-xs tabular-nums text-slate-500">{r.v.toFixed(1)}</span>
          </span>
        </div>
      ))}
      <p className="flex items-center gap-1 text-[11px] text-slate-500">
        <Lock className="h-3 w-3" aria-hidden />
        {T('التقييمات سرية — لا يراها الموظف', 'Ratings are private — never shown to the employee')[locale]}
      </p>
    </div>
  );
}

function DepartmentsPreview() {
  const { locale } = useT();
  const deps = [T('الإدارة الهندسية', 'Engineering'), T('التنفيذ والمواقع', 'Site Execution'), T('المشتريات والعقود', 'Procurement'), T('الجودة والسلامة', 'QHSE')];
  return (
    <div className="flex flex-wrap gap-1.5">
      {deps.map((d) => (
        <span key={d.en} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700">
          <Building2 className="h-3 w-3 text-brand-600" aria-hidden />
          {d[locale]}
        </span>
      ))}
    </div>
  );
}

function ReportPreview() {
  const { locale } = useT();
  return (
    <div className="grid grid-cols-3 gap-2 text-center">
      {[
        { v: '36', l: T('مهمة', 'tasks') },
        { v: '87%', l: T('في الوقت', 'on time') },
        { v: '4.3', l: T('متوسط', 'average') },
      ].map((k) => (
        <div key={k.l.en} className="rounded-lg border border-slate-200 bg-white py-2">
          <p className="text-base font-semibold tabular-nums text-slate-900">{k.v}</p>
          <p className="text-[11px] text-slate-500">{k.l[locale]}</p>
        </div>
      ))}
    </div>
  );
}

const FEATURES: Feature[] = [
  {
    icon: ClipboardList,
    title: T('إدارة المهام', 'Task management'),
    body: T('إنشاء المهام بالأولوية والموعد النهائي والوصف والمرفقات، ومتابعة حالتها من الإسناد حتى الاعتماد.', 'Create tasks with priority, deadline, description and files, and follow them from assignment to approval.'),
    points: [T('أولويات: منخفضة، متوسطة، عالية، عاجلة', 'Low, medium, high and urgent priorities'), T('ردود ومرفقات وصور داخل كل مهمة', 'Replies, files and photos on every task'), T('سجل كامل لكل تغيير', 'Full history of every change')],
    href: '/tasks',
    cta: T('استعرض المهام', 'Browse tasks'),
    preview: <StatusPreview />,
  },
  {
    icon: UserCheck,
    title: T('توزيع المسؤوليات', 'Clear responsibilities'),
    body: T('لكل مهمة مكلّف واحد ومعتمد واحد، مع إمكانية إعادة الإسناد أو تغيير المعتمد عند الحاجة.', 'Every task has exactly one assignee and one approver, with reassignment and approver changes when needed.'),
    points: [T('الإسناد حسب المشروع والقسم', 'Assign by project and department'), T('يرى كل مدير مهامه فقط', 'Managers see only the tasks they manage'), T('صلاحيات حسب الدور', 'Role-based permissions')],
    href: '/tasks/new',
    cta: T('أنشئ مهمة', 'Create a task'),
    preview: <FlowPreview steps={[T('مدير المشروع', 'Project manager'), T('الموظف المكلّف', 'Assignee'), T('المعتمد', 'Approver')]} />,
  },
  {
    icon: Building2,
    title: T('إدارة الأقسام', 'Departments'),
    body: T('تنظيم الموظفين في أقسام، وربط المهام بالقسم المسؤول لتصفية العمل وقياسه على مستوى كل إدارة.', 'Organise staff into departments and tag every task with the responsible department to filter and measure work.'),
    points: [T('قسم رئيسي وأقسام إضافية للموظف', 'Primary and secondary departments per person'), T('تصفية المهام والتقارير حسب القسم', 'Filter tasks and reports by department'), T('تفعيل وتعطيل الأقسام', 'Activate and deactivate departments')],
    href: '/departments',
    cta: T('الأقسام (حساب المسؤول)', 'Departments (admin account)'),
    preview: <DepartmentsPreview />,
  },
  {
    icon: GitBranch,
    title: T('المهام الفرعية والتفويض', 'Sub-assignments & delegation'),
    body: T('يمكن للموظف تحويل المهمة أو جزء منها لزميل؛ يراجع المفوِّض العمل أولاً ثم يحيله للمعتمد، مع حفظ سلسلة التفويض كاملة.', 'An employee can hand a task (or part of it) to a colleague; the delegator reviews it first, then forwards it to the approver — the whole chain is recorded.'),
    points: [T('طلب تحويل بسبب وقبول أو اعتذار', 'Transfer requests with reason, accept or decline'), T('مراجعة المفوِّض قبل الاعتماد', 'Delegator review before approval'), T('مهام شخصية خاصة لكل مستخدم', 'Private personal to-dos for everyone')],
    href: '/transfers',
    cta: T('التحويلات', 'Transfers'),
    preview: <FlowPreview steps={[T('عبدالله', 'Abdullah'), T('تركي (مفوَّض)', 'Turki (delegate)'), T('مراجعة عبدالله', "Abdullah's review"), T('اعتماد المدير', 'Manager approval')]} />,
  },
  {
    icon: Timer,
    title: T('متابعة الإنجاز', 'Progress tracking'),
    body: T('لوحة تحكم حيّة بالمهام النشطة والمتأخرة والمواعيد القريبة، مع محاسبة دقيقة للوقت تستثني فترات انتظار قرار المدير.', 'A live dashboard of active, overdue and upcoming work, with precise time accounting that excludes time spent waiting for a manager decision.'),
    points: [T('التأخير = الوقت المحتسب يتجاوز المدة المسموحة', 'Overdue = accountable time exceeds the budget'), T('عبء العمل لكل موظف', 'Workload per employee'), T('آخر النشاطات لحظياً', 'Real-time activity feed')],
    href: '/',
    cta: T('لوحة التحكم', 'Dashboard'),
    preview: <ProgressPreview />,
  },
  {
    icon: ClipboardCheck,
    title: T('الموافقات', 'Approvals'),
    body: T('لا تكتمل المهمة إلا باعتماد. يسلّم الموظف عمله بتعليق ومرفقات، ويعتمد المدير أو يرفض بسبب واضح، ويمكن طلب تمديد الموعد.', 'Only approval completes a task. Employees submit with a note and files; the approver approves or rejects with a reason, and deadline extensions are requested and decided in-app.'),
    points: [T('صندوق مراجعة موحد للمدير', 'One review inbox for managers'), T('رفض أو إعادة مع ملاحظات', 'Reject or return with comments'), T('تمديد كامل أو جزئي للموعد', 'Full or partial deadline extensions')],
    href: '/reviews',
    cta: T('صندوق المراجعة', 'Review inbox'),
    preview: <FlowPreview steps={[T('تسليم', 'Submit'), T('مراجعة', 'Review'), T('اعتماد', 'Approved')]} />,
  },
  {
    icon: Bell,
    title: T('الإشعارات', 'Notifications'),
    body: T('إشعارات فورية داخل التطبيق وإشعارات الجوال (Web Push) عند الإسناد والرد والتسليم والاعتماد واقتراب الموعد — بالعربية والإنجليزية.', 'Instant in-app and phone (Web Push) notifications for assignments, replies, submissions, approvals and approaching deadlines — in Arabic and English.'),
    points: [T('تذكير قبل الموعد بيوم وبساعة', 'Reminders a day and an hour before'), T('تحديث لحظي دون إعادة تحميل', 'Live updates without reloading'), T('عدّاد على أيقونة التطبيق', 'Unread badge on the app icon')],
    href: '/notifications',
    cta: T('الإشعارات', 'Notifications'),
    preview: <NotificationPreview />,
  },
  {
    icon: BarChart3,
    title: T('قياس الأداء', 'Performance measurement'),
    body: T('يقيّم المدير كل مهمة مكتملة من 1 إلى 5 نجوم بشكل سري، ويُحسب متوسط الأداء تلقائياً لكل موظف مع نسبة الالتزام بالمواعيد.', 'Managers privately rate every completed task from 1 to 5 stars; averages and on-time rates are computed automatically per employee.'),
    points: [T('سجل تدقيق لتعديلات التقييم', 'Audit trail of rating changes'), T('مقارنة الموظفين حسب المشروع', 'Compare employees per project'), T('لا تظهر التقييمات للموظف إطلاقاً', 'Ratings are never shown to employees')],
    href: '/employees',
    cta: T('أداء الموظفين', 'Employee performance'),
    preview: <RatingPreview />,
  },
  {
    icon: FileBarChart2,
    title: T('التقارير', 'Reports'),
    body: T('تقارير جاهزة للطباعة للمهمة أو الموظف أو المشاريع، بفلاتر الفترة والقسم والحالة والأولوية، بالعربية أو الإنجليزية.', 'Print-ready task, employee and project reports with period, department, status and priority filters, in Arabic or English.'),
    points: [T('إنشاء في الخلفية وإشعار عند الجاهزية', 'Generated in the background, notified when ready'), T('التقارير خاصة بمن طلبها', 'Reports are private to the requester'), T('تشمل التقييمات للمدير فقط', 'Ratings included for managers only')],
    href: '/reports',
    cta: T('التقارير', 'Reports'),
    preview: <ReportPreview />,
  },
];

const EXTRAS: Array<{ icon: LucideIcon; title: Txt; body: Txt }> = [
  { icon: FolderOpen, title: T('مركز المستندات', 'Documents center'), body: T('ملفات كل مشروع في مكان واحد، وتُسجَّل مرفقات المهام المعتمدة تلقائياً.', "Each project's files in one place; approved task files are registered automatically.") },
  { icon: NotebookPen, title: T('المهام الشخصية', 'Personal tasks'), body: T('قائمة مهام خاصة ومشفّرة لكل مستخدم لا تدخل في التقييم.', 'A private, encrypted to-do list per user, outside performance figures.') },
  { icon: Smartphone, title: T('تطبيق للجوال', 'Installable mobile app'), body: T('تطبيق ويب قابل للتثبيت (PWA) بشريط تنقل سفلي وتجربة مصممة للمس.', 'Installable PWA with a bottom tab bar and a touch-first layout.') },
  { icon: Languages, title: T('عربي وإنجليزي', 'Arabic & English'), body: T('واجهة كاملة باللغتين مع دعم الاتجاه من اليمين لليسار وتوقيت الرياض.', 'Full bilingual UI with right-to-left layout and Riyadh time.') },
  { icon: Lock, title: T('أمان وصلاحيات', 'Security & access'), body: T('كل طلب يمر بفحص الصلاحيات، والوصول غير المصرح يُعامل كأنه غير موجود.', 'Every request is authorised; unauthorised resources are treated as not found.') },
  { icon: ArrowLeftRight, title: T('سجل تدقيق كامل', 'Complete audit trail'), body: T('كل إسناد وتحويل وتسليم وقرار محفوظ بالتاريخ والمستخدم.', 'Every assignment, transfer, submission and decision is recorded with who and when.') },
];

function Kpi({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0 rounded-[var(--radius-card)] border border-brand-100 bg-white/80 p-3 sm:p-4">
      <p className="text-2xl font-semibold tabular-nums text-slate-900">{value}</p>
      <p className="truncate text-xs text-slate-500 sm:text-sm">{label}</p>
    </div>
  );
}

export default function FeaturesPage() {
  const { locale } = useT();
  const L = (x: Txt) => x[locale];
  const tasks = useQuery({ queryKey: ['tasks', 'features-total'], queryFn: () => api.tasks.list({ pageSize: 1 }) });
  const projects = useQuery({ queryKey: ['projects'], queryFn: () => api.projects.list() });
  const dash = useQuery({ queryKey: ['dashboard'], queryFn: () => api.dashboard.get() });

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Hero */}
      <section className="dt-fade-in overflow-hidden rounded-[var(--radius-card)] border border-brand-100 bg-brand-50">
        <div className="grid gap-6 p-5 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="min-w-0">
            <Badge tone="gray">{L(T('نسخة تجريبية تفاعلية', 'Interactive demo'))}</Badge>
            <h1 className="mt-3 text-2xl font-semibold leading-snug tracking-tight text-slate-900 sm:text-3xl">{L(T('كل مهمة ورد وموعد — في مكان واحد', 'Every task, reply and deadline — in one place'))}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              {L(T('منصة المهام اليومية: يُسند المديرون العمل، ويتابع الموظفون مهامهم من جوالاتهم، وتمر كل مهمة بمسار اعتماد واضح مع قياس سري للأداء وتقارير جاهزة.', 'Daily Tasks: managers assign work, employees handle it from their phones, every task follows a clear approval path, with private performance ratings and ready-made reports.'))}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <LinkButton href="/">{L(T('افتح لوحة التحكم', 'Open the dashboard'))}</LinkButton>
              <LinkButton href="/login" variant="secondary">
                {L(T('جرّب حساباً آخر', 'Try another account'))}
              </LinkButton>
            </div>
          </div>
          <div className="hidden lg:block">
            <Logo size={150} lockup />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-brand-100 p-4 sm:grid-cols-4 sm:p-5">
          <Kpi label={L(T('مشاريع في عرضك', 'Projects in your view'))} value={projects.data?.length ?? '—'} />
          <Kpi label={L(T('مهام تديرها أو تعمل عليها', 'Tasks you manage or work on'))} value={tasks.data?.total ?? '—'} />
          <Kpi label={L(T('بانتظار قرارك', 'Awaiting your decision'))} value={dash.data?.totals.toReview ?? '—'} />
          <Kpi label={L(T('مكتملة', 'Completed'))} value={dash.data?.totals.completedTasks ?? '—'} />
        </div>
      </section>

      {/* Core features */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-900 sm:text-xl">{L(T('أهم المميزات', 'Key features'))}</h2>
          <p className="mt-1 text-sm text-slate-500">{L(T('كل ميزة قابلة للتجربة الآن ببيانات وهمية — اضغط للانتقال إليها.', 'Every feature works right now on fictional data — follow a link to try it.'))}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body, points, href, cta, preview }) => (
            <article key={title.en} className="dt-fade-in flex min-w-0 flex-col rounded-[var(--radius-card)] border border-slate-200 bg-white shadow-[0_1px_2px_rgba(33,31,28,0.04)] transition-colors hover:border-brand-300">
              <div className="flex-1 p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="text-base font-semibold text-slate-900">{L(title)}</h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{L(body)}</p>
                <ul className="mt-3 space-y-1.5">
                  {points.map((p) => (
                    <li key={p.en} className="flex items-start gap-2 text-sm text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success-600" aria-hidden />
                      {L(p)}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 rounded-lg border border-slate-100 bg-canvas p-3">{preview}</div>
              </div>
              <Link href={href} className="flex min-h-11 items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-sm font-medium text-brand-700 hover:bg-brand-50 sm:px-5">
                {L(cta)}
                <ChevronRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* Extras */}
      <Card title={L(T('وأيضاً', 'Also included'))}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {EXTRAS.map(({ icon: Icon, title, body }) => (
            <div key={title.en} className="flex min-w-0 items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{L(title)}</p>
                <p className="mt-0.5 text-sm text-slate-600">{L(body)}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Roles */}
      <Card title={L(T('ثلاثة أدوار — جرّب كلاً منها', 'Three roles — try each one'))}>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { r: T('مدير مشروع', 'Project manager'), d: T('يُسند ويعتمد ويقيّم ويتابع الأداء.', 'Assigns, approves, rates and tracks performance.') },
            { r: T('موظف', 'Employee'), d: T('يستلم المهام ويرد ويسلّم ويطلب التمديد أو التحويل.', 'Receives tasks, replies, submits, asks for extensions or transfers.') },
            { r: T('مسؤول النظام', 'Admin'), d: T('يدير الحسابات والأقسام والمشاريع.', 'Manages accounts, departments and projects.') },
          ].map((x) => (
            <Link key={x.r.en} href="/login" className="rounded-lg border border-slate-200 p-4 hover:border-brand-300 hover:bg-brand-50">
              <p className="text-sm font-semibold text-slate-900">{L(x.r)}</p>
              <p className="mt-1 text-sm text-slate-600">{L(x.d)}</p>
            </Link>
          ))}
        </div>
      </Card>

      {/* Tech */}
      <section className="rounded-[var(--radius-card)] border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-slate-900">{L(T('التقنيات في النظام الأصلي', 'Built with (production system)'))}</h2>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {['Next.js 15', 'React 19', 'TypeScript', 'Tailwind CSS 4', 'NestJS', 'PostgreSQL', 'Prisma', 'Web Push', 'PWA', 'WebSockets', 'AWS Cognito', 'Docker'].map((x) => (
            <span key={x} dir="ltr" className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
              {x}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          {L(T('هذه النسخة التجريبية تعمل بالكامل داخل المتصفح ببيانات وهمية، دون أي خادم أو قاعدة بيانات أو اتصال بالنظام الحقيقي.', 'This demo runs entirely in your browser on fictional data — no server, no database and no connection to the real system.'))}
        </p>
      </section>
    </div>
  );
}
