/**
 * Drop-in replacement for the production API client (same method names and DTO shapes), backed by
 * the local demo database. It applies the same business rules as the real API in simplified form:
 * task visibility, private ratings, approval workflow, transfers, extensions and time accounting.
 */
import type {
  ActivityDto,
  AttachmentDto,
  AuditEntryDto,
  CompanySettingsDto,
  CreatedUserDto,
  CurrentUser,
  DashboardDto,
  DepartmentDto,
  DepartmentMemberDto,
  DocumentCategoryDto,
  DownloadUrlResponse,
  EmployeePerformanceDetailDto,
  EmployeePerformanceSummaryDto,
  ExtensionDto,
  NotificationDto,
  Paginated,
  PersonalTaskDto,
  ProjectDocumentDto,
  ProjectDto,
  ProjectMemberDto,
  PushStatusDto,
  ReportJobDto,
  ReviewItemDto,
  SubmissionDto,
  TaskCommentDto,
  TaskDetailDto,
  TaskDto,
  TaskHistoryDto,
  TaskRatingDto,
  TaskTimeLedgerDto,
  TransferDto,
  UploadUrlResponse,
  UserDto,
  UserSummary,
} from '@/types';
import { type Db, type DbHistory, type DbNotification, type DbTask, getDb, getMockLocale, newId, nowIso, save, tx } from './db';
import { notificationText } from './messages';
import { placeholderFile, reportHtml } from './files';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const H = 3600_000;
const wait = () => new Promise((r) => setTimeout(r, 120 + Math.random() * 160));
const fail = (status: number, en: string, ar: string): never => {
  throw new ApiError(status, getMockLocale() === 'ar' ? ar : en);
};
const notFound = () => fail(404, 'Not found', 'غير موجود');
const forbidden = () => fail(403, 'You do not have permission for this action', 'لا تملك صلاحية لهذا الإجراء');

/** Every call is async (like the network) and persists changes afterwards. */
function op<A extends unknown[], R>(fn: (db: Db, ...args: A) => R): (...args: A) => Promise<R> {
  return async (...args: A) => {
    await wait();
    const db = getDb();
    const out = fn(db, ...args);
    save();
    return out;
  };
}

// ------------------------------------------------------------------ helpers
const me = (db: Db) => {
  const u = db.users.find((x) => x.id === db.currentUserId);
  if (!u) fail(401, 'Not signed in', 'لم يتم تسجيل الدخول');
  return u!;
};
const userById = (db: Db, id: string) => db.users.find((u) => u.id === id);
const summary = (db: Db, id: string | null | undefined): UserSummary => {
  const u = id ? userById(db, id) : undefined;
  return u ? { id: u.id, name: tx(u.name), email: u.email } : { id: id ?? '', name: '—', email: '' };
};
const dept = (db: Db, id: string | null) => {
  const d = db.departments.find((x) => x.id === id);
  return d ? { id: d.id, nameAr: d.nameAr, nameEn: d.nameEn } : null;
};
const userDepts = (db: Db, userId: string) =>
  (userById(db, userId)?.departments ?? []).map((m) => ({ ...dept(db, m.departmentId)!, isPrimary: m.isPrimary })).filter((d) => d.id);
const activeMembers = (db: Db, projectId: string) => db.members.filter((m) => m.projectId === projectId && !m.removed);
const managesProject = (db: Db, userId: string, projectId: string) => activeMembers(db, projectId).some((m) => m.userId === userId && m.role === 'MANAGER');

const managesTask = (uid: string, t: DbTask) => t.createdById === uid || t.approverId === uid;
const participates = (db: Db, uid: string, t: DbTask) => db.transfers.some((tr) => tr.taskId === t.id && (tr.fromId === uid || tr.toId === uid));
const canSee = (db: Db, uid: string, t: DbTask) => managesTask(uid, t) || t.assigneeId === uid || participates(db, uid, t);
const taskOr404 = (db: Db, id: string) => {
  const t = db.tasks.find((x) => x.id === id);
  if (!t || !canSee(db, me(db).id, t)) notFound();
  return t!;
};

const pendingSub = (db: Db, t: DbTask) => db.submissions.find((s) => s.taskId === t.id && s.status === 'PENDING');
const pendingTransfer = (db: Db, t: DbTask) => db.transfers.find((s) => s.taskId === t.id && s.status === 'PENDING');
const pendingExt = (db: Db, t: DbTask) => db.extensions.find((s) => s.taskId === t.id && s.status === 'PENDING');

function time(db: Db, t: DbTask, now = Date.now()) {
  const start = new Date(t.cycleStartedAt).getTime();
  const budgetMs = Math.max(0, new Date(t.deadline).getTime() - start);
  const sub = pendingSub(db, t);
  const managerWait = sub && sub.stage === 'MANAGER' ? new Date(sub.createdAt).getTime() : null;
  const end = t.completedAt ? Math.min(new Date(t.completedAt).getTime(), lastSubmitted(db, t) ?? Infinity) : managerWait ?? now;
  const accountableMs = Math.max(0, end - start);
  const paused = !!t.completedAt || managerWait !== null;
  const overdueMs = Math.max(0, accountableMs - budgetMs);
  return { budgetMs, accountableMs, overdue: overdueMs > 0, overdueMs, paused, effectiveDueAt: paused ? null : new Date(start + budgetMs).toISOString() };
}
function lastSubmitted(db: Db, t: DbTask) {
  const s = db.submissions.filter((x) => x.taskId === t.id && x.cycleNo === t.cycle && x.status === 'APPROVED').pop();
  return s ? new Date(s.createdAt).getTime() : null;
}

function taskDto(db: Db, t: DbTask, viewerId: string): TaskDto {
  const project = db.projects.find((p) => p.id === t.projectId);
  const tm = time(db, t);
  const rating = db.ratings.find((r) => r.taskId === t.id);
  const comments = db.comments.filter((c) => c.taskId === t.id);
  const dto: TaskDto = {
    id: t.id,
    projectId: t.projectId,
    projectName: tx(project?.name),
    title: tx(t.title),
    description: tx(t.description),
    deadline: t.deadline,
    status: t.status,
    assignee: summary(db, t.assigneeId),
    createdBy: summary(db, t.createdById),
    startedAt: t.startedAt,
    completedAt: t.completedAt,
    completedLate: t.completedLate,
    isOverdue: t.status !== 'COMPLETED' && tm.overdue,
    reopenCount: t.reopenCount,
    attachmentCount: db.attachments.filter((a) => a.taskId === t.id && a.confirmed).length,
    commentCount: comments.length,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    department: dept(db, t.departmentId),
    priority: t.priority,
    approver: summary(db, t.approverId),
    originalDeadline: t.originalDeadline,
    currentCycle: t.cycle,
    time: tm,
    pending: { submissionId: pendingSub(db, t)?.id ?? null, transferId: pendingTransfer(db, t)?.id ?? null, extensionId: pendingExt(db, t)?.id ?? null },
  };
  // Ratings are private: only the task's managers (never its assignee) see them.
  if (managesTask(viewerId, t) && t.assigneeId !== viewerId) dto.rating = rating ? { stars: rating.stars, ratedAt: rating.updatedAt, needsReview: rating.needsReview } : null;
  return dto;
}

const attachmentDto = (db: Db, id: string): AttachmentDto | null => {
  const a = db.attachments.find((x) => x.id === id);
  return a ? { id: a.id, fileName: a.fileName, contentType: a.contentType, sizeBytes: a.sizeBytes, uploadedBy: summary(db, a.uploadedById), commentId: a.commentId, createdAt: a.createdAt } : null;
};
const commentDto = (db: Db, id: string): TaskCommentDto => {
  const c = db.comments.find((x) => x.id === id)!;
  return {
    id: c.id,
    body: tx(c.body),
    isCompletionNote: c.isCompletionNote,
    author: summary(db, c.authorId),
    attachments: (db.commentAttachments[c.id] ?? []).map((a) => attachmentDto(db, a)).filter((a): a is AttachmentDto => !!a),
    createdAt: c.createdAt,
  };
};
const submissionDto = (db: Db, s: Db['submissions'][number]): SubmissionDto => ({
  id: s.id,
  cycleNo: s.cycleNo,
  stage: s.stage,
  status: s.status,
  submittedBy: summary(db, s.submittedById),
  reviewer: summary(db, s.reviewerId),
  comment: commentDto(db, s.commentId),
  forwardedFromId: s.forwardedFromId,
  decidedBy: s.decidedById ? summary(db, s.decidedById) : null,
  decidedAt: s.decidedAt,
  decisionReason: s.decisionReason ? tx(s.decisionReason) : null,
  decidedAsAdmin: s.decidedAsAdmin,
  createdAt: s.createdAt,
});
const transferDto = (db: Db, tr: Db['transfers'][number]): TransferDto => {
  const t = db.tasks.find((x) => x.id === tr.taskId)!;
  return {
    task: { id: t.id, title: tx(t.title), projectName: tx(db.projects.find((p) => p.id === t.projectId)?.name) },
    id: tr.id,
    cycleNo: tr.cycleNo,
    from: summary(db, tr.fromId),
    to: summary(db, tr.toId),
    reason: tx(tr.reason),
    status: tr.status,
    depth: tr.depth,
    requestedAt: tr.requestedAt,
    respondedAt: tr.respondedAt,
    responseNote: tr.responseNote ? tx(tr.responseNote) : null,
    closedAt: tr.closedAt,
  };
};
const extensionDto = (db: Db, e: Db['extensions'][number]): ExtensionDto => ({
  id: e.id,
  cycleNo: e.cycleNo,
  requestedBy: summary(db, e.requestedById),
  reason: tx(e.reason),
  requestedMinutes: e.requestedMinutes,
  status: e.status,
  grantedMinutes: e.grantedMinutes,
  previousDeadline: e.previousDeadline,
  newDeadline: e.newDeadline,
  decidedBy: e.decidedById ? summary(db, e.decidedById) : null,
  decidedAt: e.decidedAt,
  decisionNote: e.decisionNote ? tx(e.decisionNote) : null,
  createdAt: e.createdAt,
});

function detailDto(db: Db, t: DbTask): TaskDetailDto {
  const u = me(db);
  const base = taskDto(db, t, u.id);
  const manages = managesTask(u.id, t);
  const isAssignee = t.assigneeId === u.id;
  const sub = pendingSub(db, t);
  const tr = pendingTransfer(db, t);
  const ext = pendingExt(db, t);
  const open = t.status !== 'COMPLETED';
  const canSubmit = isAssignee && t.status === 'IN_PROGRESS' && !sub && !tr;
  return {
    ...base,
    attachments: db.attachments.filter((a) => a.taskId === t.id && !a.commentId && a.confirmed).map((a) => attachmentDto(db, a.id)!),
    permissions: {
      canEdit: manages && open,
      canComment: manages || isAssignee || participates(db, u.id, t),
      canComplete: canSubmit,
      canSubmit,
      canStart: isAssignee && t.status === 'ASSIGNED' && !tr,
      canReopen: manages && t.status === 'COMPLETED',
      canRate: manages && t.status === 'COMPLETED' && !isAssignee,
      canReassign: manages && open && !sub && !tr,
      canChangeApprover: manages && open,
      canReviewAsDelegator: !!sub && sub.stage === 'DELEGATOR' && sub.reviewerId === u.id,
      canApprove: !!sub && sub.stage === 'MANAGER' && (sub.reviewerId === u.id || (u.role === 'ADMIN' && sub.submittedById !== u.id)),
      canWithdraw: !!sub && sub.submittedById === u.id,
      canTransfer: isAssignee && open && !sub && !tr,
      canRespondTransfer: !!tr && tr.toId === u.id,
      canCancelTransfer: !!tr && tr.fromId === u.id,
      canRequestExtension: isAssignee && open && !sub && !ext,
      canDecideExtension: !!ext && manages,
      canCancelExtension: !!ext && ext.requestedById === u.id,
    },
    pendingSubmission: sub ? submissionDto(db, sub) : null,
    pendingTransfer: tr ? transferDto(db, tr) : null,
    pendingExtension: ext ? extensionDto(db, ext) : null,
  };
}

function history(db: Db, taskId: string, action: DbHistory['action'], metadata: Record<string, unknown> = {}) {
  db.history.push({ id: newId('h'), taskId, action, actorId: db.currentUserId, metadata, createdAt: nowIso() });
}
function notify(db: Db, userId: string | null | undefined, type: DbNotification['type'], t: DbTask | null) {
  if (!userId || userId === db.currentUserId) return;
  db.notifications.push({ id: newId('n'), userId, type, taskId: t?.id ?? null, projectId: t?.projectId ?? null, actorId: db.currentUserId, readAt: null, createdAt: nowIso() });
}
const touch = (t: DbTask) => {
  t.updatedAt = nowIso();
};
const paginate = <T>(items: T[], page = 1, pageSize = 25): Paginated<T> => ({ items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize });
const text = (s: string | undefined | null, field: string) => {
  const v = (s ?? '').trim();
  if (!v) fail(400, `${field} is required`, `حقل «${field}» مطلوب`);
  return v;
};
const isManagerUser = (db: Db, userId: string) => {
  const u = userById(db, userId)!;
  return u.role === 'ADMIN' || db.members.some((m) => m.userId === userId && m.role === 'MANAGER' && !m.removed);
};

function currentUser(db: Db): CurrentUser {
  const u = me(db);
  const mine = db.members.filter((m) => m.userId === u.id && !m.removed);
  return {
    id: u.id,
    name: tx(u.name),
    email: u.email,
    role: u.role,
    locale: getMockLocale(),
    companyId: db.company.id,
    companyName: tx(db.company.name),
    managedProjectIds: mine.filter((m) => m.role === 'MANAGER').map((m) => m.projectId),
    employeeProjectIds: mine.filter((m) => m.role === 'EMPLOYEE').map((m) => m.projectId),
    departments: userDepts(db, u.id),
    mustChangePassword: false,
  };
}

const userDto = (db: Db, u: Db['users'][number]): UserDto => ({ id: u.id, name: tx(u.name), email: u.email, role: u.role, locale: u.locale, isActive: u.isActive, createdAt: u.createdAt, departments: userDepts(db, u.id), mustChangePassword: false });

function projectDto(db: Db, p: Db['projects'][number]): ProjectDto {
  const u = me(db);
  const mine = activeMembers(db, p.id).find((m) => m.userId === u.id);
  return {
    id: p.id,
    name: tx(p.name),
    description: p.description ? tx(p.description) : null,
    status: p.status,
    createdAt: p.createdAt,
    myRole: mine?.role ?? null,
    memberCount: activeMembers(db, p.id).length,
    openTaskCount: db.tasks.filter((t) => t.projectId === p.id && t.status !== 'COMPLETED' && canSee(db, u.id, t)).length,
  };
}
const visibleProjects = (db: Db) => {
  const u = me(db);
  return db.projects.filter((p) => u.role === 'ADMIN' || activeMembers(db, p.id).some((m) => m.userId === u.id));
};
const projectOr404 = (db: Db, id: string) => {
  const p = visibleProjects(db).find((x) => x.id === id);
  if (!p) notFound();
  return p!;
};

function perfFor(db: Db, viewerId: string, employeeId: string, projectId?: string): EmployeePerformanceSummaryDto {
  const scope = db.tasks.filter((t) => t.assigneeId === employeeId && managesTask(viewerId, t) && (!projectId || t.projectId === projectId));
  const completed = scope.filter((t) => t.status === 'COMPLETED');
  const ratings = db.ratings.filter((r) => completed.some((t) => t.id === r.taskId));
  return {
    employee: summary(db, employeeId),
    averageRating: ratings.length ? Math.round((ratings.reduce((a, r) => a + r.stars, 0) / ratings.length) * 100) / 100 : null,
    ratedTaskCount: ratings.length,
    completedTaskCount: completed.length,
    openTaskCount: scope.length - completed.length,
    overdueTaskCount: scope.filter((t) => t.status !== 'COMPLETED' && time(db, t).overdue).length,
  };
}
const managedAssignees = (db: Db, viewerId: string, projectId?: string) =>
  [...new Set(db.tasks.filter((t) => managesTask(viewerId, t) && t.assigneeId !== viewerId && (!projectId || t.projectId === projectId)).map((t) => t.assigneeId))];

function rejectedForMe(db: Db, uid: string, t: DbTask) {
  if (t.assigneeId !== uid || t.status !== 'IN_PROGRESS') return false;
  const last = db.submissions.filter((s) => s.taskId === t.id && s.submittedById === uid && s.cycleNo === t.cycle).pop();
  return !!last && (last.status === 'REJECTED' || last.status === 'RETURNED');
}

function viewFilter(db: Db, uid: string, view: string | undefined) {
  return (t: DbTask) => {
    const tm = time(db, t);
    switch (view) {
      case 'active':
        return t.status !== 'COMPLETED';
      case 'completed':
        return t.status === 'COMPLETED';
      case 'overdue':
        return t.status !== 'COMPLETED' && tm.overdue;
      case 'awaiting_rating':
        return t.status === 'COMPLETED' && managesTask(uid, t) && !db.ratings.some((r) => r.taskId === t.id);
      case 'pending_review':
        return t.status === 'PENDING_REVIEW';
      case 'to_review':
        return pendingSub(db, t)?.reviewerId === uid;
      case 'rejected':
        return rejectedForMe(db, uid, t);
      default:
        return true;
    }
  };
}

// File blobs uploaded during this browser session (never leave the device).
const blobs = new Map<string, Blob>();
const objectUrls = new Map<string, string>();
const urlFor = (key: string, make: () => Blob) => {
  let url = objectUrls.get(key);
  if (!url) {
    url = URL.createObjectURL(blobs.get(key) ?? make());
    objectUrls.set(key, url);
  }
  return url;
};
export function storeUploadedBlob(id: string, blob: Blob) {
  blobs.set(id, blob);
  objectUrls.delete(id);
}

function submitWork(db: Db, t: DbTask, body: { comment: string; attachmentIds?: string[] }): SubmissionDto {
  const u = me(db);
  const sub = pendingSub(db, t);
  if (t.assigneeId !== u.id) forbidden();
  if (t.status !== 'IN_PROGRESS' || sub || pendingTransfer(db, t)) fail(409, 'The task cannot be submitted right now', 'لا يمكن تسليم المهمة الآن');
  const c = { id: newId('c'), taskId: t.id, authorId: u.id, body: text(body.comment, getMockLocale() === 'ar' ? 'التعليق' : 'Comment'), isCompletionNote: true, createdAt: nowIso() };
  db.comments.push(c);
  linkAttachments(db, t, c.id, body.attachmentIds);
  // Delegated work goes back to the colleague who delegated it before reaching the approver.
  const delegation = db.transfers.filter((tr) => tr.taskId === t.id && tr.cycleNo === t.cycle && tr.status === 'ACCEPTED' && tr.toId === u.id).pop();
  const stage = delegation ? 'DELEGATOR' : 'MANAGER';
  const reviewerId = delegation ? delegation.fromId : t.approverId;
  const s = { id: newId('s'), taskId: t.id, cycleNo: t.cycle, stage, status: 'PENDING', submittedById: u.id, reviewerId, commentId: c.id, forwardedFromId: null, decidedById: null, decidedAt: null, decisionReason: null, decidedAsAdmin: false, createdAt: nowIso() } as Db['submissions'][number];
  db.submissions.push(s);
  t.status = 'PENDING_REVIEW';
  touch(t);
  history(db, t.id, 'SUBMITTED');
  notify(db, reviewerId, 'TASK_SUBMITTED', t);
  return submissionDto(db, s);
}

function linkAttachments(db: Db, t: DbTask, commentId: string, ids: string[] | undefined) {
  if (!ids?.length) return;
  db.commentAttachments[commentId] = ids.filter((id) => db.attachments.some((a) => a.id === id && a.taskId === t.id));
  for (const id of db.commentAttachments[commentId]!) db.attachments.find((a) => a.id === id)!.commentId = commentId;
  history(db, t.id, 'ATTACHMENT_ADDED', { count: ids.length });
}

function decide(db: Db, id: string, kind: 'approve' | 'reject' | 'forward' | 'return' | 'withdraw', reason?: string, adminReason?: string): SubmissionDto {
  const u = me(db);
  const s = db.submissions.find((x) => x.id === id);
  if (!s) return notFound();
  const t = taskOr404(db, s.taskId);
  if (s.status !== 'PENDING') fail(409, 'This submission was already decided', 'تم اتخاذ قرار بشأن هذا التسليم مسبقاً');
  const now = nowIso();
  if (kind === 'withdraw') {
    if (s.submittedById !== u.id) forbidden();
    Object.assign(s, { status: 'WITHDRAWN', decidedById: u.id, decidedAt: now });
    t.status = 'IN_PROGRESS';
    history(db, t.id, 'SUBMISSION_WITHDRAWN');
  } else if (kind === 'forward' || kind === 'return') {
    if (s.stage !== 'DELEGATOR' || s.reviewerId !== u.id) forbidden();
    if (kind === 'return') {
      Object.assign(s, { status: 'RETURNED', decidedById: u.id, decidedAt: now, decisionReason: text(reason, 'reason') });
      t.status = 'IN_PROGRESS';
      history(db, t.id, 'RETURNED');
      notify(db, s.submittedById, 'TASK_RETURNED', t);
    } else {
      Object.assign(s, { status: 'FORWARDED', decidedById: u.id, decidedAt: now, decisionReason: reason?.trim() || null });
      const next = { ...s, id: newId('s'), stage: 'MANAGER' as const, status: 'PENDING' as const, reviewerId: t.approverId, forwardedFromId: s.id, decidedById: null, decidedAt: null, decisionReason: null, createdAt: now };
      db.submissions.push(next);
      history(db, t.id, 'FORWARDED');
      notify(db, t.approverId, 'TASK_SUBMISSION_FORWARDED', t);
    }
  } else {
    const asAdmin = s.reviewerId !== u.id;
    if (s.stage !== 'MANAGER' || (asAdmin && u.role !== 'ADMIN')) forbidden();
    if (asAdmin && !adminReason?.trim()) fail(400, 'A reason is required when deciding instead of the approver', 'يلزم ذكر السبب عند اتخاذ القرار بدلاً من المعتمد');
    if (kind === 'approve') {
      Object.assign(s, { status: 'APPROVED', decidedById: u.id, decidedAt: now, decidedAsAdmin: asAdmin, decisionReason: reason?.trim() || null });
      const late = new Date(s.createdAt).getTime() - new Date(t.cycleStartedAt).getTime() > new Date(t.deadline).getTime() - new Date(t.cycleStartedAt).getTime();
      t.status = 'COMPLETED';
      t.completedAt = now;
      t.completedLate = late;
      history(db, t.id, 'APPROVED');
      history(db, t.id, 'COMPLETED', { completedLate: late });
      notify(db, s.submittedById, 'TASK_APPROVED', t);
      if (t.assigneeId !== s.submittedById) notify(db, t.assigneeId, 'TASK_APPROVED', t);
    } else {
      Object.assign(s, { status: 'REJECTED', decidedById: u.id, decidedAt: now, decidedAsAdmin: asAdmin, decisionReason: text(reason, 'reason') });
      t.status = 'IN_PROGRESS';
      history(db, t.id, 'REJECTED');
      notify(db, s.submittedById, 'TASK_REJECTED', t);
    }
  }
  touch(t);
  return submissionDto(db, s);
}

function ledger(db: Db, t: DbTask): TaskTimeLedgerDto {
  const tm = time(db, t);
  const start = new Date(t.cycleStartedAt).getTime();
  const subs = db.submissions.filter((s) => s.taskId === t.id && s.cycleNo === t.cycle && s.stage === 'MANAGER');
  const segments: TaskTimeLedgerDto['cycles'][number]['segments'] = [];
  let cursor = start;
  let approvedReviewMs = 0;
  let rejectedReviewMs = 0;
  let pendingReviewMs = 0;
  for (const s of subs) {
    const from = new Date(s.createdAt).getTime();
    segments.push({ kind: 'ACTIVE_WORK', startedAt: new Date(cursor).toISOString(), endedAt: s.createdAt, charged: true, chargedTo: summary(db, s.submittedById), responsible: summary(db, s.submittedById), durationMs: from - cursor });
    const to = s.decidedAt ? new Date(s.decidedAt).getTime() : Date.now();
    const kind = s.status === 'PENDING' ? 'PENDING_REVIEW' : s.status === 'APPROVED' ? 'APPROVED_REVIEW' : 'REJECTED_REVIEW';
    segments.push({ kind, startedAt: s.createdAt, endedAt: s.decidedAt, charged: kind === 'REJECTED_REVIEW', chargedTo: kind === 'REJECTED_REVIEW' ? summary(db, s.submittedById) : null, responsible: summary(db, s.reviewerId), durationMs: to - from });
    if (kind === 'APPROVED_REVIEW') approvedReviewMs += to - from;
    else if (kind === 'REJECTED_REVIEW') rejectedReviewMs += to - from;
    else pendingReviewMs += to - from;
    cursor = to;
  }
  if (!t.completedAt && !subs.some((s) => s.status === 'PENDING')) segments.push({ kind: 'ACTIVE_WORK', startedAt: new Date(cursor).toISOString(), endedAt: null, charged: true, chargedTo: summary(db, t.assigneeId), responsible: summary(db, t.assigneeId), durationMs: Date.now() - cursor });
  const activeWorkMs = segments.filter((s) => s.kind === 'ACTIVE_WORK').reduce((a, s) => a + s.durationMs, 0);
  const perEmployee = new Map<string, number>();
  for (const s of segments) if (s.charged && s.chargedTo) perEmployee.set(s.chargedTo.id, (perEmployee.get(s.chargedTo.id) ?? 0) + s.durationMs);
  const totalCharged = [...perEmployee.values()].reduce((a, b) => a + b, 0) || 1;
  return {
    taskId: t.id,
    cycles: [
      {
        cycleNo: t.cycle,
        startedAt: t.cycleStartedAt,
        originalDeadline: t.originalDeadline,
        approvedDeadline: t.deadline,
        budgetMs: tm.budgetMs,
        accountableMs: tm.accountableMs,
        overdue: tm.overdue,
        overdueMs: tm.overdueMs,
        completedAt: t.completedAt,
        completedLate: t.completedLate,
        source: t.cycle > 1 ? 'REOPEN' : 'CREATE',
        segments,
        perEmployee: [...perEmployee.entries()].map(([uid, ms]) => ({ user: summary(db, uid), chargedMs: ms, lateMs: Math.round((tm.overdueMs * ms) / totalCharged) })),
        totals: { activeWorkMs, transferPendingMs: 0, delegatorReviewMs: 0, pendingReviewMs, approvedReviewMs, rejectedReviewMs, completionMs: t.completedAt ? new Date(t.completedAt).getTime() - new Date(t.cycleStartedAt).getTime() : null },
        provisional: !!pendingSub(db, t) && pendingSub(db, t)!.stage === 'MANAGER',
      },
    ],
  };
}

function reportStatus(r: Db['reports'][number]): ReportJobDto['status'] {
  const age = Date.now() - new Date(r.createdAt).getTime();
  return age < 1500 ? 'QUEUED' : age < 4000 ? 'RENDERING' : 'READY';
}
const reportDto = (r: Db['reports'][number]): ReportJobDto => {
  const status = reportStatus(r);
  return { id: r.id, type: r.type, status, params: r.params, includesRatings: r.includesRatings, locale: r.locale, sizeBytes: status === 'READY' ? 48_000 + r.id.length * 1000 : null, error: null, createdAt: r.createdAt, completedAt: status === 'READY' ? new Date(new Date(r.createdAt).getTime() + 4000).toISOString() : null, expiresAt: new Date(new Date(r.createdAt).getTime() + 7 * 24 * H).toISOString() };
};

function docDto(db: Db, d: Db['documents'][number]): ProjectDocumentDto {
  const cat = db.categories.find((c) => c.id === d.categoryId)!;
  const t = d.taskId ? db.tasks.find((x) => x.id === d.taskId) : null;
  return { id: d.id, projectId: d.projectId, title: tx(d.title), description: d.description ? tx(d.description) : null, category: cat, source: d.source, visibility: d.visibility, fileName: d.fileName, contentType: d.contentType, sizeBytes: d.sizeBytes, uploadedBy: summary(db, d.uploadedById), task: t ? { id: t.id, title: tx(t.title) } : null, submissionId: d.submissionId, department: dept(db, d.departmentId), createdAt: d.createdAt };
}
function visibleDocs(db: Db, projectId: string) {
  const u = me(db);
  const isMgr = u.role === 'ADMIN' || managesProject(db, u.id, projectId);
  return db.documents.filter((d) => {
    if (d.projectId !== projectId || d.archived || !d.confirmed) return false;
    if (d.visibility === 'MANAGERS_ONLY' && !isMgr) return false;
    if (d.taskId) {
      const t = db.tasks.find((x) => x.id === d.taskId);
      return !!t && canSee(db, u.id, t);
    }
    return true;
  });
}

const personalDto = (p: Db['personal'][number]): PersonalTaskDto => ({ id: p.id, title: tx(p.title), notes: p.notes ? tx(p.notes) : null, dueAt: p.dueAt, priority: p.priority, status: p.status, completedAt: p.completedAt, createdAt: p.createdAt, updatedAt: p.updatedAt });
const personalOr404 = (db: Db, id: string) => {
  const p = db.personal.find((x) => x.id === id && x.userId === me(db).id);
  if (!p) notFound();
  return p!;
};

const fakePassword = () => `Demo-${Math.random().toString(36).slice(2, 6)}${Math.floor(10 + Math.random() * 89)}A`;

// ------------------------------------------------------------------ the client
export const api = {
  auth: {
    me: op((db) => currentUser(db)),
    changePassword: op((_db, _current: string, _next: string) => undefined as void),
    updateProfile: op((db, body: { name?: string; locale?: 'en' | 'ar' }) => {
      const u = me(db);
      if (body.name?.trim()) u.name = body.name.trim();
      if (body.locale) u.locale = body.locale;
      return currentUser(db);
    }),
  },
  users: {
    list: op((db, query?: { role?: string; q?: string; departmentId?: string }) => {
      const q = query?.q?.trim().toLowerCase();
      return db.users
        .filter((u) => (!query?.role || u.role === query.role) && (!query?.departmentId || u.departments.some((d) => d.departmentId === query.departmentId)) && (!q || tx(u.name).toLowerCase().includes(q) || u.email.includes(q)))
        .map((u) => userDto(db, u));
    }),
    get: op((db, id: string) => userDto(db, userById(db, id) ?? notFound())),
    invite: op((db, body: { email: string; name: string; role: string; locale?: string; temporaryPassword?: string; passwordDelivery?: 'EMAIL' | 'SHOW_ONCE'; departments?: Array<{ departmentId: string; isPrimary?: boolean }>; projects?: Array<{ projectId: string; role: 'MANAGER' | 'EMPLOYEE' }> }): CreatedUserDto => {
      if (me(db).role !== 'ADMIN') forbidden();
      const email = text(body.email, 'email').toLowerCase();
      if (db.users.some((u) => u.email === email)) fail(409, 'A user with this e-mail already exists', 'يوجد مستخدم بهذا البريد مسبقاً');
      const u = { id: newId('u'), name: text(body.name, 'name'), email, role: body.role as Db['users'][number]['role'], locale: (body.locale === 'en' ? 'en' : 'ar') as 'ar' | 'en', isActive: true, createdAt: nowIso(), departments: (body.departments ?? []).map((d, i) => ({ departmentId: d.departmentId, isPrimary: d.isPrimary ?? i === 0 })) };
      db.users.push(u);
      for (const p of body.projects ?? []) db.members.push({ projectId: p.projectId, userId: u.id, role: p.role, joinedAt: nowIso() });
      db.audit.push({ id: newId('au'), userId: u.id, action: 'USER_CREATED', actorId: db.currentUserId, metadata: { role: u.role }, createdAt: nowIso() });
      return { ...userDto(db, u), ...(body.passwordDelivery === 'SHOW_ONCE' ? { temporaryPassword: fakePassword() } : {}) };
    }),
    resetPassword: op((db, id: string, body: { passwordDelivery?: 'EMAIL' | 'SHOW_ONCE' }) => {
      if (!userById(db, id)) notFound();
      db.audit.push({ id: newId('au'), userId: id, action: 'PASSWORD_RESET', actorId: db.currentUserId, metadata: {}, createdAt: nowIso() });
      return body.passwordDelivery === 'SHOW_ONCE' ? { mode: 'temporary' as const, temporaryPassword: fakePassword() } : { mode: 'email' as const };
    }),
    update: op((db, id: string, body: { name?: string; role?: string; isActive?: boolean }) => {
      const u = userById(db, id) ?? notFound();
      if (body.name) u.name = body.name;
      if (body.role) {
        db.audit.push({ id: newId('au'), userId: id, action: 'ROLE_CHANGED', actorId: db.currentUserId, metadata: { from: u.role, to: body.role }, createdAt: nowIso() });
        u.role = body.role as typeof u.role;
      }
      if (body.isActive !== undefined) {
        u.isActive = body.isActive;
        db.audit.push({ id: newId('au'), userId: id, action: body.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED', actorId: db.currentUserId, metadata: {}, createdAt: nowIso() });
      }
      return userDto(db, u);
    }),
    setDepartments: op((db, id: string, departments: Array<{ departmentId: string; isPrimary?: boolean }>) => {
      const u = userById(db, id) ?? notFound();
      u.departments = departments.map((d, i) => ({ departmentId: d.departmentId, isPrimary: d.isPrimary ?? i === 0 }));
      return userDto(db, u);
    }),
    audit: op((db, id: string): AuditEntryDto[] =>
      db.audit
        .filter((a) => a.userId === id)
        .map((a) => ({ id: a.id, action: a.action, actor: a.actorId ? summary(db, a.actorId) : null, metadata: a.metadata, createdAt: a.createdAt }))
        .reverse(),
    ),
  },
  departments: {
    list: op((db, query?: { includeInactive?: boolean }): DepartmentDto[] =>
      db.departments
        .filter((d) => query?.includeInactive || d.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((d) => ({ ...d, memberCount: db.users.filter((u) => u.isActive && u.departments.some((m) => m.departmentId === d.id)).length })),
    ),
    create: op((db, body: { code: string; nameAr: string; nameEn: string; sortOrder?: number }): DepartmentDto => {
      if (db.departments.some((d) => d.code === body.code)) fail(409, 'Department code already exists', 'رمز الإدارة مستخدم مسبقاً');
      const d = { id: newId('dep'), code: body.code, nameAr: body.nameAr, nameEn: body.nameEn, isActive: true, sortOrder: body.sortOrder ?? db.departments.length + 1 };
      db.departments.push(d);
      return { ...d, memberCount: 0 };
    }),
    update: op((db, id: string, body: { nameAr?: string; nameEn?: string; isActive?: boolean; sortOrder?: number }): DepartmentDto => {
      const d = db.departments.find((x) => x.id === id) ?? notFound();
      Object.assign(d, Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined)));
      return { ...d, memberCount: db.users.filter((u) => u.departments.some((m) => m.departmentId === d.id)).length };
    }),
    members: op((db, id: string): DepartmentMemberDto[] =>
      db.users.flatMap((u) => {
        const m = u.departments.find((x) => x.departmentId === id);
        return m ? [{ ...summary(db, u.id), role: u.role, isPrimary: m.isPrimary, isActive: u.isActive }] : [];
      }),
    ),
    assignableEmployees: op((db, id: string, projectId: string): UserSummary[] =>
      activeMembers(db, projectId)
        .filter((m) => m.role === 'EMPLOYEE' && userById(db, m.userId)?.isActive && userById(db, m.userId)?.departments.some((d) => d.departmentId === id))
        .map((m) => summary(db, m.userId)),
    ),
  },
  projects: {
    list: op((db) => visibleProjects(db).map((p) => projectDto(db, p))),
    get: op((db, id: string) => projectDto(db, projectOr404(db, id))),
    create: op((db, body: { name: string; description?: string | null }) => {
      const u = me(db);
      if (!isManagerUser(db, u.id) && u.role !== 'PROJECT_MANAGER') forbidden();
      const p = { id: newId('p'), name: text(body.name, 'name'), description: body.description ?? null, status: 'ACTIVE' as const, createdAt: nowIso() };
      db.projects.push(p);
      db.members.push({ projectId: p.id, userId: u.id, role: 'MANAGER', joinedAt: nowIso() });
      return projectDto(db, p);
    }),
    update: op((db, id: string, body: { name?: string; description?: string | null; status?: string }) => {
      const p = projectOr404(db, id);
      if (body.name) p.name = body.name;
      if (body.description !== undefined) p.description = body.description;
      if (body.status) p.status = body.status as typeof p.status;
      return projectDto(db, p);
    }),
    members: op((db, id: string): ProjectMemberDto[] => {
      projectOr404(db, id);
      return activeMembers(db, id).map((m) => ({ userId: m.userId, name: tx(userById(db, m.userId)?.name), email: userById(db, m.userId)?.email ?? '', role: m.role, joinedAt: m.joinedAt }));
    }),
    addMember: op((db, id: string, body: { userId: string; role: 'MANAGER' | 'EMPLOYEE' }): ProjectMemberDto => {
      projectOr404(db, id);
      const existing = db.members.find((m) => m.projectId === id && m.userId === body.userId);
      if (existing) Object.assign(existing, { role: body.role, removed: false });
      else db.members.push({ projectId: id, userId: body.userId, role: body.role, joinedAt: nowIso() });
      return { userId: body.userId, name: tx(userById(db, body.userId)?.name), email: userById(db, body.userId)?.email ?? '', role: body.role, joinedAt: nowIso() };
    }),
    removeMember: op((db, id: string, userId: string) => {
      const m = db.members.find((x) => x.projectId === id && x.userId === userId);
      if (m) m.removed = true;
    }),
  },
  tasks: {
    list: op((db, query?: { projectId?: string; assigneeId?: string; departmentId?: string; priority?: string; status?: string; view?: string; sort?: string; q?: string; page?: number; pageSize?: number }) => {
      const u = me(db);
      const q = query?.q?.trim().toLowerCase();
      let items = db.tasks
        .filter((t) => canSee(db, u.id, t))
        .filter(viewFilter(db, u.id, query?.view))
        .filter((t) => (!query?.projectId || t.projectId === query.projectId) && (!query?.assigneeId || t.assigneeId === query.assigneeId) && (!query?.departmentId || t.departmentId === query.departmentId) && (!query?.priority || t.priority === query.priority) && (!query?.status || t.status === query.status))
        .filter((t) => !q || tx(t.title).toLowerCase().includes(q) || tx(t.description).toLowerCase().includes(q));
      const sort = query?.sort ?? '';
      const key = (t: DbTask) => (sort.includes('deadline') ? t.deadline : sort.includes('created') ? t.createdAt : t.updatedAt);
      items = items.sort((a, b) => (sort.startsWith('-') || !sort ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))));
      if (!sort) items.sort((a, b) => Number(a.status === 'COMPLETED') - Number(b.status === 'COMPLETED'));
      return paginate(
        items.map((t) => taskDto(db, t, u.id)),
        query?.page ?? 1,
        query?.pageSize ?? 25,
      );
    }),
    get: op((db, id: string) => detailDto(db, taskOr404(db, id))),
    create: op((db, body: { projectId: string; departmentId: string; assigneeId: string; title: string; description?: string; deadline: string; priority?: string; approverId?: string }) => {
      const u = me(db);
      if (!(u.role === 'ADMIN' || managesProject(db, u.id, body.projectId))) forbidden();
      if (new Date(body.deadline).getTime() <= Date.now()) fail(400, 'The deadline must be in the future', 'يجب أن يكون الموعد النهائي في المستقبل');
      const now = nowIso();
      const t: DbTask = { id: newId('t'), projectId: body.projectId, departmentId: body.departmentId, title: text(body.title, 'title'), description: body.description ?? '', deadline: body.deadline, originalDeadline: body.deadline, priority: (body.priority ?? 'MEDIUM') as DbTask['priority'], status: 'ASSIGNED', assigneeId: body.assigneeId, createdById: u.id, approverId: body.approverId ?? u.id, startedAt: null, completedAt: null, completedLate: null, reopenCount: 0, cycle: 1, cycleStartedAt: now, createdAt: now, updatedAt: now };
      db.tasks.push(t);
      history(db, t.id, 'CREATED');
      notify(db, t.assigneeId, 'TASK_ASSIGNED', t);
      return detailDto(db, t);
    }),
    update: op((db, id: string, body: { title?: string; description?: string; deadline?: string; priority?: string; departmentId?: string }) => {
      const t = taskOr404(db, id);
      if (!managesTask(me(db).id, t)) forbidden();
      if (body.title !== undefined) t.title = text(body.title, 'title');
      if (body.description !== undefined) t.description = body.description;
      if (body.deadline && body.deadline !== t.deadline) {
        t.deadline = body.deadline;
        history(db, t.id, 'DEADLINE_CHANGED');
      }
      if (body.priority && body.priority !== t.priority) {
        t.priority = body.priority as DbTask['priority'];
        history(db, t.id, 'PRIORITY_CHANGED');
      }
      if (body.departmentId && body.departmentId !== t.departmentId) {
        t.departmentId = body.departmentId;
        history(db, t.id, 'DEPARTMENT_CHANGED');
      }
      history(db, t.id, 'UPDATED');
      touch(t);
      notify(db, t.assigneeId, 'TASK_UPDATED', t);
      return detailDto(db, t);
    }),
    changeApprover: op((db, id: string, approverId: string) => {
      const t = taskOr404(db, id);
      if (!managesTask(me(db).id, t)) forbidden();
      t.approverId = approverId;
      history(db, t.id, 'APPROVER_CHANGED');
      touch(t);
      return detailDto(db, t);
    }),
    submit: op((db, id: string, body: { comment: string; attachmentIds?: string[] }) => submitWork(db, taskOr404(db, id), body)),
    complete: op((db, id: string, body: { comment: string; attachmentIds?: string[] }) => {
      const t = taskOr404(db, id);
      submitWork(db, t, body);
      return detailDto(db, t);
    }),
    submissions: op((db, id: string) => {
      const t = taskOr404(db, id);
      return db.submissions.filter((s) => s.taskId === t.id).map((s) => submissionDto(db, s)).reverse();
    }),
    requestTransfer: op((db, id: string, body: { toUserId: string; reason: string }) => {
      const t = taskOr404(db, id);
      const u = me(db);
      if (t.assigneeId !== u.id) forbidden();
      if (pendingTransfer(db, t) || pendingSub(db, t)) fail(409, 'A transfer or submission is already pending', 'يوجد تحويل أو تسليم قيد الانتظار');
      const depth = db.transfers.filter((x) => x.taskId === t.id && x.status === 'ACCEPTED').length + 1;
      const tr = { id: newId('tr'), taskId: t.id, cycleNo: t.cycle, fromId: u.id, toId: body.toUserId, reason: text(body.reason, 'reason'), status: 'PENDING' as const, depth, requestedAt: nowIso(), respondedAt: null, responseNote: null, closedAt: null };
      db.transfers.push(tr);
      history(db, t.id, 'TRANSFER_REQUESTED');
      notify(db, tr.toId, 'TASK_TRANSFER_REQUESTED', t);
      touch(t);
      return transferDto(db, tr);
    }),
    transfers: op((db, id: string) => {
      const t = taskOr404(db, id);
      return db.transfers.filter((x) => x.taskId === t.id).map((x) => transferDto(db, x)).reverse();
    }),
    transferCandidates: op((db, id: string) => {
      const t = taskOr404(db, id);
      const excluded = new Set([t.assigneeId, t.approverId, t.createdById]);
      return activeMembers(db, t.projectId)
        .filter((m) => m.role === 'EMPLOYEE' && !excluded.has(m.userId) && userById(db, m.userId)?.isActive)
        .map((m) => summary(db, m.userId));
    }),
    requestExtension: op((db, id: string, body: { requestedMinutes?: number; reason: string }) => {
      const t = taskOr404(db, id);
      if (t.assigneeId !== me(db).id) forbidden();
      if (pendingExt(db, t)) fail(409, 'An extension request is already pending', 'يوجد طلب تمديد قيد الانتظار');
      const e = { id: newId('ex'), taskId: t.id, cycleNo: t.cycle, requestedById: me(db).id, reason: text(body.reason, 'reason'), requestedMinutes: body.requestedMinutes ?? 60, status: 'PENDING' as const, grantedMinutes: null, previousDeadline: t.deadline, newDeadline: null, decidedById: null, decidedAt: null, decisionNote: null, createdAt: nowIso() };
      db.extensions.push(e);
      history(db, t.id, 'EXTENSION_REQUESTED');
      notify(db, t.approverId, 'TASK_EXTENSION_REQUESTED', t);
      touch(t);
      return extensionDto(db, e);
    }),
    extensions: op((db, id: string) => {
      const t = taskOr404(db, id);
      return db.extensions.filter((x) => x.taskId === t.id).map((x) => extensionDto(db, x)).reverse();
    }),
    time: op((db, id: string) => ledger(db, taskOr404(db, id))),
    reassign: op((db, id: string, assigneeId: string) => {
      const t = taskOr404(db, id);
      if (!managesTask(me(db).id, t)) forbidden();
      const prev = t.assigneeId;
      t.assigneeId = assigneeId;
      if (t.status === 'IN_PROGRESS') t.status = 'ASSIGNED';
      history(db, t.id, 'REASSIGNED');
      notify(db, assigneeId, 'TASK_ASSIGNED', t);
      notify(db, prev, 'TASK_REASSIGNED', t);
      touch(t);
      return detailDto(db, t);
    }),
    start: op((db, id: string) => {
      const t = taskOr404(db, id);
      if (t.assigneeId !== me(db).id || t.status !== 'ASSIGNED') fail(409, 'The task cannot be started', 'لا يمكن بدء المهمة');
      t.status = 'IN_PROGRESS';
      t.startedAt = nowIso();
      history(db, t.id, 'STARTED');
      touch(t);
      return detailDto(db, t);
    }),
    reopen: op((db, id: string, body: { reason: string; deadline?: string }) => {
      const t = taskOr404(db, id);
      if (!managesTask(me(db).id, t) || t.status !== 'COMPLETED') forbidden();
      t.status = 'IN_PROGRESS';
      t.completedAt = null;
      t.completedLate = null;
      t.reopenCount += 1;
      t.cycle += 1;
      t.cycleStartedAt = nowIso();
      t.deadline = body.deadline ?? new Date(Date.now() + 2 * 24 * H).toISOString();
      const r = db.ratings.find((x) => x.taskId === t.id);
      if (r) r.needsReview = true;
      history(db, t.id, 'REOPENED', { reason: text(body.reason, 'reason') });
      notify(db, t.assigneeId, 'TASK_REOPENED', t);
      touch(t);
      return detailDto(db, t);
    }),
    comments: op((db, id: string) => {
      const t = taskOr404(db, id);
      return db.comments.filter((c) => c.taskId === t.id).map((c) => commentDto(db, c.id));
    }),
    addComment: op((db, id: string, body: { body: string; attachmentIds?: string[] }) => {
      const t = taskOr404(db, id);
      const c = { id: newId('c'), taskId: t.id, authorId: me(db).id, body: text(body.body, 'comment'), isCompletionNote: false, createdAt: nowIso() };
      db.comments.push(c);
      linkAttachments(db, t, c.id, body.attachmentIds);
      history(db, t.id, 'COMMENTED');
      for (const uid of new Set([t.assigneeId, t.approverId, t.createdById])) notify(db, uid, 'TASK_COMMENT_ADDED', t);
      touch(t);
      return commentDto(db, c.id);
    }),
    history: op((db, id: string): TaskHistoryDto[] => {
      const t = taskOr404(db, id);
      return db.history.filter((h) => h.taskId === t.id).map((h) => ({ id: h.id, action: h.action, actor: h.actorId ? summary(db, h.actorId) : null, metadata: h.metadata, createdAt: h.createdAt }));
    }),
    attachments: op((db, id: string) => {
      const t = taskOr404(db, id);
      return db.attachments.filter((a) => a.taskId === t.id && a.confirmed).map((a) => attachmentDto(db, a.id)!);
    }),
    requestUpload: op((db, id: string, body: { fileName: string; contentType: string; sizeBytes: number }): UploadUrlResponse => {
      const t = taskOr404(db, id);
      const a = { id: newId('a'), taskId: t.id, fileName: body.fileName, contentType: body.contentType, sizeBytes: body.sizeBytes, uploadedById: me(db).id, commentId: null, createdAt: nowIso(), confirmed: false };
      db.attachments.push(a);
      return { attachmentId: a.id, uploadUrl: `demo-upload:${a.id}`, method: 'PUT', headers: { 'Content-Type': body.contentType }, expiresIn: 300 };
    }),
    getRating: op((db, id: string): TaskRatingDto | null => {
      const t = taskOr404(db, id);
      if (!managesTask(me(db).id, t) || t.assigneeId === me(db).id) return notFound();
      const r = db.ratings.find((x) => x.taskId === t.id);
      return r ? { id: `r_${t.id}`, taskId: t.id, stars: r.stars, feedback: r.feedback ? tx(r.feedback) : null, employee: summary(db, r.employeeId), ratedBy: summary(db, r.ratedById), createdAt: r.createdAt, updatedAt: r.updatedAt } : null;
    }),
    rate: op((db, id: string, body: { stars: number; feedback?: string | null }): TaskRatingDto => {
      const t = taskOr404(db, id);
      const u = me(db);
      if (!managesTask(u.id, t) || t.status !== 'COMPLETED' || t.assigneeId === u.id) forbidden();
      let r = db.ratings.find((x) => x.taskId === t.id);
      db.ratingRevisions.push({ id: newId('rr'), taskId: t.id, changedById: u.id, previousStars: r?.stars ?? null, newStars: body.stars, previousFeedback: r?.feedback ?? null, newFeedback: body.feedback ?? null, createdAt: nowIso() });
      if (r) Object.assign(r, { stars: body.stars, feedback: body.feedback ?? null, ratedById: u.id, needsReview: false, updatedAt: nowIso() });
      else {
        r = { taskId: t.id, stars: body.stars, feedback: body.feedback ?? null, employeeId: t.assigneeId, ratedById: u.id, needsReview: false, createdAt: nowIso(), updatedAt: nowIso() };
        db.ratings.push(r);
      }
      return { id: `r_${t.id}`, taskId: t.id, stars: r.stars, feedback: r.feedback ? tx(r.feedback) : null, employee: summary(db, r.employeeId), ratedBy: summary(db, r.ratedById), createdAt: r.createdAt, updatedAt: r.updatedAt };
    }),
  },
  submissions: {
    forward: op((db, id: string, body: { note?: string } = {}) => decide(db, id, 'forward', body.note)),
    returnToDelegate: op((db, id: string, reason: string) => decide(db, id, 'return', reason)),
    approve: op((db, id: string, body: { note?: string; adminReason?: string } = {}) => decide(db, id, 'approve', body.note, body.adminReason)),
    reject: op((db, id: string, body: { reason: string; adminReason?: string }) => decide(db, id, 'reject', body.reason, body.adminReason)),
    withdraw: op((db, id: string) => decide(db, id, 'withdraw')),
  },
  reviews: {
    inbox: op((db): ReviewItemDto[] => {
      const u = me(db);
      return db.submissions
        .filter((s) => s.status === 'PENDING' && s.reviewerId === u.id)
        .map((s) => ({ submission: submissionDto(db, s), task: taskDto(db, db.tasks.find((t) => t.id === s.taskId)!, u.id) }));
    }),
  },
  transfers: {
    incoming: op((db) => db.transfers.filter((t) => t.status === 'PENDING' && t.toId === me(db).id).map((t) => transferDto(db, t))),
    accept: op((db, id: string, note?: string) => {
      const tr = db.transfers.find((x) => x.id === id && x.toId === me(db).id && x.status === 'PENDING') ?? notFound();
      const t = db.tasks.find((x) => x.id === tr.taskId)!;
      Object.assign(tr, { status: 'ACCEPTED', respondedAt: nowIso(), closedAt: nowIso(), responseNote: note ?? null });
      t.assigneeId = tr.toId;
      if (t.status === 'ASSIGNED') {
        t.status = 'IN_PROGRESS';
        t.startedAt = nowIso();
      }
      history(db, t.id, 'TRANSFER_ACCEPTED');
      notify(db, tr.fromId, 'TASK_TRANSFER_ACCEPTED', t);
      touch(t);
      return transferDto(db, tr);
    }),
    decline: op((db, id: string, reason: string) => {
      const tr = db.transfers.find((x) => x.id === id && x.toId === me(db).id && x.status === 'PENDING') ?? notFound();
      const t = db.tasks.find((x) => x.id === tr.taskId)!;
      Object.assign(tr, { status: 'DECLINED', respondedAt: nowIso(), closedAt: nowIso(), responseNote: text(reason, 'reason') });
      history(db, t.id, 'TRANSFER_DECLINED');
      notify(db, tr.fromId, 'TASK_TRANSFER_DECLINED', t);
      touch(t);
      return transferDto(db, tr);
    }),
    cancel: op((db, id: string, note?: string) => {
      const tr = db.transfers.find((x) => x.id === id && x.fromId === me(db).id && x.status === 'PENDING') ?? notFound();
      const t = db.tasks.find((x) => x.id === tr.taskId)!;
      Object.assign(tr, { status: 'CANCELLED', closedAt: nowIso(), responseNote: note ?? null });
      history(db, t.id, 'TRANSFER_CANCELLED');
      touch(t);
      return transferDto(db, tr);
    }),
  },
  extensions: {
    decide: op((db, id: string, body: { decision: 'APPROVE' | 'PARTIAL' | 'REJECT'; grantedMinutes?: number; note?: string }) => {
      const e = db.extensions.find((x) => x.id === id && x.status === 'PENDING') ?? notFound();
      const t = taskOr404(db, e.taskId);
      if (!managesTask(me(db).id, t)) forbidden();
      const granted = body.decision === 'APPROVE' ? e.requestedMinutes : body.decision === 'PARTIAL' ? body.grantedMinutes ?? 0 : 0;
      Object.assign(e, { status: body.decision === 'APPROVE' ? 'APPROVED' : body.decision === 'PARTIAL' ? 'PARTIALLY_APPROVED' : 'REJECTED', grantedMinutes: granted || null, decidedById: me(db).id, decidedAt: nowIso(), decisionNote: body.note ?? null });
      if (granted) {
        t.deadline = new Date(new Date(t.deadline).getTime() + granted * 60_000).toISOString();
        e.newDeadline = t.deadline;
        history(db, t.id, 'DEADLINE_CHANGED');
      }
      history(db, t.id, 'EXTENSION_DECIDED');
      notify(db, e.requestedById, 'TASK_EXTENSION_DECIDED', t);
      touch(t);
      return extensionDto(db, e);
    }),
    cancel: op((db, id: string) => {
      const e = db.extensions.find((x) => x.id === id && x.status === 'PENDING' && x.requestedById === me(db).id) ?? notFound();
      e.status = 'CANCELLED';
      history(db, e.taskId, 'EXTENSION_CANCELLED');
      touch(db.tasks.find((t) => t.id === e.taskId)!);
      return extensionDto(db, e);
    }),
  },
  documents: {
    categories: op((db): DocumentCategoryDto[] => db.categories),
    list: op((db, projectId: string, query?: { q?: string; categoryId?: string; source?: string; departmentId?: string; taskId?: string; sort?: string; page?: number; pageSize?: number }) => {
      projectOr404(db, projectId);
      const q = query?.q?.trim().toLowerCase();
      let items = visibleDocs(db, projectId).filter(
        (d) => (!query?.categoryId || d.categoryId === query.categoryId) && (!query?.source || d.source === query.source) && (!query?.taskId || d.taskId === query.taskId) && (!q || tx(d.title).toLowerCase().includes(q) || d.fileName.toLowerCase().includes(q)),
      );
      const sort = query?.sort ?? '-created';
      items = items.sort((a, b) => (sort === 'title' ? tx(a.title).localeCompare(tx(b.title)) : sort === 'created' ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)));
      return paginate(
        items.map((d) => docDto(db, d)),
        query?.page ?? 1,
        query?.pageSize ?? 24,
      );
    }),
    get: op((db, id: string) => docDto(db, db.documents.find((d) => d.id === id) ?? notFound())),
    requestUpload: op((db, projectId: string, body: { title: string; description?: string | null; categoryId: string; visibility?: string; fileName: string; contentType: string; sizeBytes: number }) => {
      projectOr404(db, projectId);
      const d = { id: newId('doc'), projectId, title: text(body.title, 'title'), description: body.description ?? null, categoryId: body.categoryId, source: 'MANUAL' as const, visibility: (body.visibility ?? 'PROJECT_MEMBERS') as Db['documents'][number]['visibility'], fileName: body.fileName, contentType: body.contentType, sizeBytes: body.sizeBytes, uploadedById: me(db).id, taskId: null, submissionId: null, departmentId: null, createdAt: nowIso(), confirmed: false };
      db.documents.push(d);
      return { documentId: d.id, uploadUrl: `demo-upload:${d.id}`, method: 'PUT' as const, headers: { 'Content-Type': body.contentType }, expiresIn: 300 };
    }),
    confirm: op((db, id: string) => {
      const d = db.documents.find((x) => x.id === id) ?? notFound();
      d.confirmed = true;
      return docDto(db, d);
    }),
    update: op((db, id: string, body: { title?: string; description?: string | null; categoryId?: string; visibility?: string }) => {
      const d = db.documents.find((x) => x.id === id) ?? notFound();
      Object.assign(d, Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined)));
      return docDto(db, d);
    }),
    archive: op((db, id: string) => {
      const d = db.documents.find((x) => x.id === id) ?? notFound();
      d.archived = true;
    }),
    downloadUrl: op((db, id: string, _preview = false): DownloadUrlResponse & { inline?: boolean } => {
      const d = db.documents.find((x) => x.id === id) ?? notFound();
      return { url: urlFor(d.id, () => placeholderFile(d.fileName, d.contentType, tx(d.art?.label ?? d.title), d.art?.hue ?? 38)), expiresIn: 300, inline: true };
    }),
  },
  personalTasks: {
    list: op((db, query?: { status?: 'OPEN' | 'DONE'; q?: string; page?: number; pageSize?: number }) => {
      const q = query?.q?.trim().toLowerCase();
      const items = db.personal
        .filter((p) => p.userId === me(db).id && (!query?.status || p.status === query.status) && (!q || tx(p.title).toLowerCase().includes(q)))
        .sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'));
      return paginate(items.map(personalDto), query?.page ?? 1, query?.pageSize ?? 50);
    }),
    create: op((db, body: { title: string; notes?: string | null; dueAt?: string | null; priority?: string }) => {
      const p = { id: newId('pt'), userId: me(db).id, title: text(body.title, 'title'), notes: body.notes ?? null, dueAt: body.dueAt ?? null, priority: (body.priority ?? 'MEDIUM') as Db['personal'][number]['priority'], status: 'OPEN' as const, completedAt: null, createdAt: nowIso(), updatedAt: nowIso() };
      db.personal.push(p);
      return personalDto(p);
    }),
    update: op((db, id: string, body: { title?: string; notes?: string | null; dueAt?: string | null; priority?: string }) => {
      const p = personalOr404(db, id);
      Object.assign(p, Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined)), { updatedAt: nowIso() });
      return personalDto(p);
    }),
    complete: op((db, id: string) => {
      const p = personalOr404(db, id);
      Object.assign(p, { status: 'DONE', completedAt: nowIso(), updatedAt: nowIso() });
      return personalDto(p);
    }),
    reopen: op((db, id: string) => {
      const p = personalOr404(db, id);
      Object.assign(p, { status: 'OPEN', completedAt: null, updatedAt: nowIso() });
      return personalDto(p);
    }),
    remove: op((db, id: string) => {
      const p = personalOr404(db, id);
      db.personal = db.personal.filter((x) => x !== p);
    }),
  },
  reports: {
    request: op((db, body: Record<string, unknown> & { type: 'TASK' | 'EMPLOYEE' | 'PROJECTS' }) => {
      const u = me(db);
      const includesRatings = body.type !== 'TASK' && isManagerUser(db, u.id) && body.userId !== u.id;
      const r = { id: newId('rp'), userId: u.id, type: body.type, params: body, includesRatings, locale: (body.locale === 'en' ? 'en' : 'ar') as 'ar' | 'en', createdAt: nowIso() };
      db.reports.push(r);
      setTimeout(() => {
        const d = getDb();
        d.notifications.push({ id: newId('n'), userId: u.id, type: 'REPORT_READY', taskId: null, projectId: null, actorId: null, readAt: null, createdAt: nowIso() });
        save();
      }, 4200);
      return reportDto(r);
    }),
    get: op((db, id: string) => reportDto(db.reports.find((r) => r.id === id && r.userId === me(db).id) ?? notFound())),
    mine: op((db) => db.reports.filter((r) => r.userId === me(db).id).map(reportDto).reverse()),
    downloadUrl: op((db, id: string): DownloadUrlResponse => {
      const r = db.reports.find((x) => x.id === id && x.userId === me(db).id) ?? notFound();
      return { url: urlFor(r.id, () => reportHtml(db, r, me(db).id)), expiresIn: 300 };
    }),
  },
  attachments: {
    confirm: op((db, id: string) => {
      const a = db.attachments.find((x) => x.id === id) ?? notFound();
      a.confirmed = true;
      return attachmentDto(db, a.id)!;
    }),
    downloadUrl: op((db, id: string, _preview = false): DownloadUrlResponse & { inline?: boolean } => {
      const a = db.attachments.find((x) => x.id === id) ?? notFound();
      taskOr404(db, a.taskId);
      return { url: urlFor(a.id, () => placeholderFile(a.fileName, a.contentType, tx(a.art?.label ?? a.fileName), a.art?.hue ?? 38)), expiresIn: 300, inline: true };
    }),
  },
  performance: {
    employees: op((db, projectId?: string) => {
      const u = me(db);
      return managedAssignees(db, u.id, projectId)
        .map((id) => perfFor(db, u.id, id, projectId))
        .sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0));
    }),
    employee: op((db, userId: string, projectId?: string): EmployeePerformanceDetailDto => {
      const u = me(db);
      if (!managedAssignees(db, u.id).includes(userId)) return notFound();
      const scope = db.tasks.filter((t) => t.assigneeId === userId && managesTask(u.id, t) && (!projectId || t.projectId === projectId));
      return {
        ...perfFor(db, u.id, userId, projectId),
        ratings: db.ratings
          .filter((r) => scope.some((t) => t.id === r.taskId && t.status === 'COMPLETED'))
          .map((r) => {
            const t = scope.find((x) => x.id === r.taskId)!;
            return { taskId: t.id, taskTitle: tx(t.title), projectId: t.projectId, projectName: tx(db.projects.find((p) => p.id === t.projectId)?.name), stars: r.stars, feedback: r.feedback ? tx(r.feedback) : null, ratedBy: summary(db, r.ratedById), completedAt: t.completedAt, completedLate: t.completedLate, ratedAt: r.updatedAt };
          })
          .sort((a, b) => b.ratedAt.localeCompare(a.ratedAt)),
        history: db.ratingRevisions
          .filter((h) => scope.some((t) => t.id === h.taskId))
          .map((h) => ({ id: h.id, taskId: h.taskId, taskTitle: tx(scope.find((t) => t.id === h.taskId)!.title), changedBy: summary(db, h.changedById), previousStars: h.previousStars, newStars: h.newStars, previousFeedback: h.previousFeedback ? tx(h.previousFeedback) : null, newFeedback: h.newFeedback ? tx(h.newFeedback) : null, createdAt: h.createdAt }))
          .reverse(),
        projects: db.members
          .filter((m) => m.userId === userId && visibleProjects(db).some((p) => p.id === m.projectId))
          .map((m) => ({ id: m.projectId, name: tx(db.projects.find((p) => p.id === m.projectId)?.name), role: m.role, removed: !!m.removed })),
        departments: userDepts(db, userId),
      };
    }),
  },
  notifications: {
    list: op((db, query?: { unreadOnly?: boolean; page?: number; pageSize?: number }) => {
      const items = db.notifications
        .filter((n) => n.userId === me(db).id && (!query?.unreadOnly || !n.readAt))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((n): NotificationDto => ({ id: n.id, type: n.type, ...notificationText(db, n), taskId: n.taskId, projectId: n.projectId, readAt: n.readAt, createdAt: n.createdAt }));
      return paginate(items, query?.page ?? 1, query?.pageSize ?? 30);
    }),
    unreadCount: op((db) => ({ count: db.notifications.filter((n) => n.userId === me(db).id && !n.readAt && n.createdAt <= nowIso()).length })),
    markRead: op((db, id: string) => {
      const n = db.notifications.find((x) => x.id === id && x.userId === me(db).id);
      if (n && !n.readAt) n.readAt = nowIso();
    }),
    markAllRead: op((db) => {
      for (const n of db.notifications) if (n.userId === me(db).id && !n.readAt) n.readAt = nowIso();
    }),
  },
  push: {
    vapidPublicKey: op(() => ({ enabled: true, publicKey: 'demo' })),
    status: op((db): PushStatusDto => ({
      enabled: true,
      vapidPublicKey: 'demo',
      subscriptions: db.pushEnabled[me(db).id]
        ? [{ id: 'push_demo', platform: 'DESKTOP', device: 'Demo browser', isActive: true, endpointHash: 'demo', createdAt: nowIso(), lastUsedAt: nowIso(), deactivationReason: null, lastDelivery: { status: 'SENT', statusCode: 201, at: nowIso() } }]
        : [],
    })),
    subscribe: op((db, _body: unknown) => {
      db.pushEnabled[me(db).id] = true;
      return { id: 'push_demo', endpointHash: 'demo' };
    }),
    unsubscribe: op((db, _body: unknown) => {
      db.pushEnabled[me(db).id] = false;
    }),
    test: op((db) => {
      db.notifications.push({ id: newId('n'), userId: me(db).id, type: 'PUSH_TEST', taskId: null, projectId: null, actorId: null, readAt: null, createdAt: nowIso() });
      return { queued: true, subscriptions: 1 };
    }),
  },
  dashboard: {
    get: op((db): DashboardDto => {
      const u = me(db);
      const manager = isManagerUser(db, u.id);
      const scope = db.tasks.filter((t) => (manager ? managesTask(u.id, t) || t.assigneeId === u.id : t.assigneeId === u.id));
      const open = scope.filter((t) => t.status !== 'COMPLETED');
      const now = Date.now();
      const visible = db.tasks.filter((t) => canSee(db, u.id, t));
      const recentActivity: ActivityDto[] = db.history
        .filter((h) => visible.some((t) => t.id === h.taskId))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 8)
        .map((h) => {
          const t = db.tasks.find((x) => x.id === h.taskId)!;
          return { id: h.id, action: h.action, actorName: h.actorId ? tx(userById(db, h.actorId)?.name) : null, taskId: t.id, taskTitle: tx(t.title), projectName: tx(db.projects.find((p) => p.id === t.projectId)?.name), createdAt: h.createdAt };
        });
      const dto: DashboardDto = {
        role: u.role,
        totals: {
          projects: u.role === 'ADMIN' ? db.projects.length : manager ? db.members.filter((m) => m.userId === u.id && m.role === 'MANAGER' && !m.removed).length : db.members.filter((m) => m.userId === u.id && !m.removed).length,
          activeTasks: open.length,
          completedTasks: scope.length - open.length,
          overdueTasks: open.filter((t) => time(db, t).overdue).length,
          dueSoonTasks: open.filter((t) => {
            const d = new Date(t.deadline).getTime();
            return d > now && d - now < 24 * H;
          }).length,
          awaitingRating: scope.filter((t) => t.status === 'COMPLETED' && managesTask(u.id, t) && t.assigneeId !== u.id && !db.ratings.some((r) => r.taskId === t.id)).length,
          inProgressTasks: open.filter((t) => t.status === 'IN_PROGRESS').length,
          pendingReviewTasks: open.filter((t) => t.status === 'PENDING_REVIEW').length,
          toReview: db.submissions.filter((s) => s.status === 'PENDING' && s.reviewerId === u.id).length,
          rejectedSubmissions: db.tasks.filter((t) => rejectedForMe(db, u.id, t)).length,
          incomingTransfers: db.transfers.filter((t) => t.status === 'PENDING' && t.toId === u.id).length,
          ...(u.role === 'ADMIN' ? { employees: db.users.filter((x) => x.isActive).length, departments: db.departments.filter((d) => d.isActive).length } : {}),
        },
        upcoming: open
          .sort((a, b) => a.deadline.localeCompare(b.deadline))
          .slice(0, 6)
          .map((t) => taskDto(db, t, u.id)),
        recentActivity,
      };
      if (manager) {
        const people = managedAssignees(db, u.id);
        dto.performance = people.map((id) => perfFor(db, u.id, id)).sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0));
        dto.workload = people
          .map((id) => {
            const mine = db.tasks.filter((t) => t.assigneeId === id && managesTask(u.id, t) && t.status !== 'COMPLETED');
            return { employee: summary(db, id), open: mine.length, overdue: mine.filter((t) => time(db, t).overdue).length, pendingReview: mine.filter((t) => t.status === 'PENDING_REVIEW').length };
          })
          .filter((w) => w.open > 0)
          .sort((a, b) => b.open - a.open);
      }
      return dto;
    }),
  },
  company: {
    settings: op((db): CompanySettingsDto => ({ id: db.company.id, name: tx(db.company.name), timezone: db.company.timezone, reminderOffsetsMinutes: db.company.reminderOffsetsMinutes })),
    updateSettings: op((db, body: { name?: string; timezone?: string; reminderOffsetsMinutes?: number[] }): CompanySettingsDto => {
      if (body.name) db.company.name = body.name;
      if (body.timezone) db.company.timezone = body.timezone;
      if (body.reminderOffsetsMinutes) db.company.reminderOffsetsMinutes = body.reminderOffsetsMinutes;
      return { id: db.company.id, name: tx(db.company.name), timezone: db.company.timezone, reminderOffsetsMinutes: db.company.reminderOffsetsMinutes };
    }),
  },
};

export type ApiClient = typeof api;

// ------------------------------------------------------------------ demo session
export const demoSession = {
  current: () => getDb().currentUserId,
  signIn: (userId: string) => {
    const db = getDb();
    db.currentUserId = userId;
    save();
  },
  signOut: () => {
    const db = getDb();
    db.currentUserId = null;
    save();
  },
};
