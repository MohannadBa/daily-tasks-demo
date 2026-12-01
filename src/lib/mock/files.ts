/** Generated stand-ins for files: the demo ships no real documents or photos. */
import { type Db, tx } from './db';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function placeholderFile(fileName: string, contentType: string, label: string, hue: number): Blob {
  if (contentType.startsWith('image/')) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},45%,72%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360},35%,38%)"/></linearGradient></defs>
  <rect width="1200" height="800" fill="url(#g)"/>
  <g fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3">
    <path d="M0 620 L260 420 L420 540 L700 280 L1000 520 L1200 380"/><rect x="760" y="120" width="140" height="300"/><rect x="930" y="200" width="110" height="220"/>
    <path d="M760 160 h140 M760 200 h140 M760 240 h140 M760 280 h140 M760 320 h140 M760 360 h140"/>
  </g>
  <text x="600" y="700" text-anchor="middle" font-family="IBM Plex Sans Arabic, Segoe UI, sans-serif" font-size="44" fill="#fff">${esc(label)}</text>
  <text x="600" y="750" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="22" fill="rgba(255,255,255,.8)">Demo image · صورة تجريبية</text>
</svg>`;
    return new Blob([svg], { type: 'image/svg+xml' });
  }
  const html = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(fileName)}</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f6f3;font-family:'IBM Plex Sans Arabic','Segoe UI',Tahoma,sans-serif;color:#211f1c">
<div style="max-width:420px;margin:24px;padding:32px;border:1px solid #e8e7e5;border-radius:12px;background:#fff;text-align:center">
<div style="width:56px;height:56px;margin:0 auto 16px;border-radius:50%;background:#faf7f2;color:#8f6b2d;display:grid;place-items:center;font-size:26px">📄</div>
<h1 style="font-size:18px;margin:0 0 6px">${esc(label)}</h1>
<p style="margin:0 0 16px;color:#6f6b65;font-size:14px" dir="ltr">${esc(fileName)}</p>
<p style="margin:0;font-size:14px;line-height:1.7">هذا ملف تجريبي ضمن النسخة التوضيحية — لا توجد ملفات حقيقية.<br><span dir="ltr">This is a placeholder file in the demo — no real files are stored.</span></p>
</div></body></html>`;
  return new Blob([html], { type: 'text/html' });
}

/** Printable HTML report built from the demo data the requester can see. */
export function reportHtml(db: Db, r: Db['reports'][number], viewerId: string): Blob {
  const ar = r.locale === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const name = (id: string) => {
    const u = db.users.find((x) => x.id === id);
    return u ? (typeof u.name === 'string' ? u.name : u.name[r.locale]) : '—';
  };
  const t = (l: Parameters<typeof tx>[0]) => (l == null ? '' : typeof l === 'string' ? l : l[r.locale]);
  const fmt = (iso: string | null) => (iso ? new Intl.DateTimeFormat(ar ? 'ar-u-ca-gregory' : 'en', { dateStyle: 'medium', timeZone: 'Asia/Riyadh' }).format(new Date(iso)) : '—');
  const status = (s: string) => ({ ASSIGNED: L('مُسندة', 'Assigned'), IN_PROGRESS: L('قيد التنفيذ', 'In progress'), PENDING_REVIEW: L('بانتظار الاعتماد', 'Pending approval'), COMPLETED: L('مكتملة', 'Completed') })[s] ?? s;
  const managed = db.tasks.filter((x) => x.createdById === viewerId || x.approverId === viewerId || x.assigneeId === viewerId);
  let tasks = managed;
  let heading = L('تقرير المشاريع', 'Projects report');
  if (r.type === 'EMPLOYEE') {
    tasks = managed.filter((x) => x.assigneeId === r.params.userId);
    heading = `${L('تقرير الموظف', 'Employee report')} — ${name(String(r.params.userId))}`;
  } else if (r.type === 'TASK') {
    tasks = managed.filter((x) => x.id === r.params.taskId);
    heading = `${L('تقرير مهمة', 'Task report')} — ${t(tasks[0]?.title)}`;
  } else if (Array.isArray(r.params.projectIds) && r.params.projectIds.length) {
    tasks = managed.filter((x) => (r.params.projectIds as string[]).includes(x.projectId));
  }
  const done = tasks.filter((x) => x.status === 'COMPLETED');
  const late = done.filter((x) => x.completedLate).length;
  const ratings = r.includesRatings ? db.ratings.filter((x) => done.some((d) => d.id === x.taskId)) : [];
  const avg = ratings.length ? (ratings.reduce((a, x) => a + x.stars, 0) / ratings.length).toFixed(2) : '—';
  const rows = tasks
    .map(
      (x) => `<tr><td>${esc(t(x.title))}</td><td>${esc(t(db.projects.find((p) => p.id === x.projectId)?.name))}</td><td>${esc(name(x.assigneeId))}</td><td>${fmt(x.deadline)}</td><td>${status(x.status)}${x.completedLate ? ` · ${L('متأخرة', 'late')}` : ''}</td>${r.includesRatings ? `<td>${db.ratings.find((g) => g.taskId === x.id)?.stars ?? '—'}</td>` : ''}</tr>`,
    )
    .join('');
  const html = `<!doctype html><html lang="${r.locale}" dir="${ar ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(heading)}</title>
<style>body{font-family:'IBM Plex Sans Arabic','Segoe UI',Tahoma,sans-serif;color:#211f1c;margin:32px;background:#fff}h1{font-size:22px;margin:0}.brand{color:#8f6b2d;font-weight:600}.muted{color:#6f6b65;font-size:13px}
.kpis{display:flex;gap:12px;flex-wrap:wrap;margin:20px 0}.kpi{border:1px solid #e8e7e5;border-radius:12px;padding:12px 16px;min-width:130px}.kpi b{display:block;font-size:22px}
table{width:100%;border-collapse:collapse;font-size:13px}th{background:#faf7f2;color:#5f4a25;text-align:start;padding:8px;border-bottom:2px solid #ddc193}td{padding:8px;border-bottom:1px solid #e8e7e5}
header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #c0903d;padding-bottom:12px}@media print{body{margin:12mm}}</style>
<header><div><p class="brand">${L('الراسيات — إدارة المهام', 'Al-Rasiyat — Task Management')}</p><h1>${esc(heading)}</h1></div><p class="muted">${L('تاريخ الإصدار', 'Generated')}: ${fmt(new Date().toISOString())} · ${L('نسخة تجريبية', 'Demo')}</p></header>
<div class="kpis"><div class="kpi"><span class="muted">${L('إجمالي المهام', 'Total tasks')}</span><b>${tasks.length}</b></div><div class="kpi"><span class="muted">${L('مكتملة', 'Completed')}</span><b>${done.length}</b></div><div class="kpi"><span class="muted">${L('مكتملة متأخرة', 'Completed late')}</span><b>${late}</b></div><div class="kpi"><span class="muted">${L('نسبة الإنجاز في الوقت', 'On-time rate')}</span><b>${done.length ? Math.round(((done.length - late) / done.length) * 100) : 0}%</b></div>${r.includesRatings ? `<div class="kpi"><span class="muted">${L('متوسط التقييم', 'Average rating')}</span><b>${avg}</b></div>` : ''}</div>
<table><thead><tr><th>${L('المهمة', 'Task')}</th><th>${L('المشروع', 'Project')}</th><th>${L('المكلّف', 'Assignee')}</th><th>${L('الموعد النهائي', 'Deadline')}</th><th>${L('الحالة', 'Status')}</th>${r.includesRatings ? `<th>${L('التقييم', 'Rating')}</th>` : ''}</tr></thead><tbody>${rows || `<tr><td colspan="6" class="muted">${L('لا توجد بيانات', 'No data')}</td></tr>`}</tbody></table>
<p class="muted" style="margin-top:24px">${L('بيانات وهمية لأغراض العرض فقط.', 'Fictional data for demonstration only.')}</p></html>`;
  return new Blob([html], { type: 'text/html' });
}
