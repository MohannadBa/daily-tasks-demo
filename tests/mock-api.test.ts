/**
 * Business rules of the in-browser demo API (runs in Node: the demo database stays in memory).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { api, demoSession } from '@/lib/mock/api';
import { getDb, resetDemo, setMockLocale } from '@/lib/mock/db';

const MANAGER = 'u_noura';
const EMPLOYEE = 'u_abdullah';
const ADMIN = 'u_admin';
const as = (id: string) => demoSession.signIn(id);
const inDays = (d: number) => new Date(Date.now() + d * 86400_000).toISOString();

beforeEach(() => {
  resetDemo();
  setMockLocale('en');
});

describe('seed data', () => {
  it('looks like a company in use', () => {
    const db = getDb();
    expect(db.users.length).toBeGreaterThanOrEqual(12);
    expect(db.departments.length).toBeGreaterThanOrEqual(6);
    expect(db.projects.length).toBe(5);
    expect(db.tasks.length).toBeGreaterThanOrEqual(35);
    const statuses = new Set(db.tasks.map((t) => t.status));
    expect(statuses).toEqual(new Set(['ASSIGNED', 'IN_PROGRESS', 'PENDING_REVIEW', 'COMPLETED']));
  });

  it('is fully bilingual', async () => {
    as(EMPLOYEE);
    setMockLocale('ar');
    const ar = await api.tasks.list({ pageSize: 100 });
    setMockLocale('en');
    const en = await api.tasks.list({ pageSize: 100 });
    expect(ar.items[0]!.title).not.toBe(en.items[0]!.title);
    expect(/[؀-ۿ]/.test(ar.items[0]!.title)).toBe(true);
    expect(/[؀-ۿ]/.test(en.items[0]!.title)).toBe(false);
  });

  it('has something to do for every persona', async () => {
    as(MANAGER);
    const m = await api.dashboard.get();
    expect(m.totals.toReview).toBeGreaterThan(0);
    expect(m.totals.awaitingRating).toBeGreaterThan(0);
    expect(m.performance!.length).toBeGreaterThan(0);
    as(EMPLOYEE);
    const e = await api.dashboard.get();
    expect(e.totals.activeTasks).toBeGreaterThan(0);
    expect(e.totals.rejectedSubmissions).toBeGreaterThan(0);
    expect((await api.notifications.unreadCount()).count).toBeGreaterThan(0);
  });
});

describe('visibility & privacy', () => {
  it('employees see only their own tasks and never ratings', async () => {
    as(EMPLOYEE);
    const list = await api.tasks.list({ pageSize: 200 });
    const db = getDb();
    for (const t of list.items) {
      const raw = db.tasks.find((x) => x.id === t.id)!;
      const involved = raw.assigneeId === EMPLOYEE || db.transfers.some((tr) => tr.taskId === t.id && (tr.fromId === EMPLOYEE || tr.toId === EMPLOYEE));
      expect(involved).toBe(true);
      expect(t.rating).toBeUndefined();
    }
    const rated = db.ratings.find((r) => r.employeeId === EMPLOYEE)!;
    await expect(api.tasks.getRating(rated.taskId)).rejects.toMatchObject({ status: 404 });
    expect(await api.performance.employees()).toEqual([]);
  });

  it('managers of the same project do not see each other’s tasks', async () => {
    as('u_faisal');
    const list = await api.tasks.list({ projectId: 'p_yasmin', pageSize: 200 });
    expect(list.items.every((t) => t.createdBy.id === 'u_faisal' || t.approver.id === 'u_faisal')).toBe(true);
    const nourasTask = getDb().tasks.find((t) => t.projectId === 'p_yasmin' && t.createdById === MANAGER)!;
    await expect(api.tasks.get(nourasTask.id)).rejects.toMatchObject({ status: 404 });
  });

  it('personal tasks are owner-only', async () => {
    as(EMPLOYEE);
    const p = await api.personalTasks.create({ title: 'Private note' });
    as(MANAGER);
    expect((await api.personalTasks.list()).items.some((x) => x.id === p.id)).toBe(false);
    await expect(api.personalTasks.complete(p.id)).rejects.toMatchObject({ status: 404 });
  });
});

describe('task workflow', () => {
  it('create → start → submit → reject → resubmit → approve → rate', async () => {
    as(MANAGER);
    const created = await api.tasks.create({ projectId: 'p_tower', departmentId: 'dep_eng', assigneeId: EMPLOYEE, title: 'Inspect formwork', description: 'Level 9', deadline: inDays(3), priority: 'HIGH' });
    expect(created.status).toBe('ASSIGNED');

    as(EMPLOYEE);
    expect((await api.notifications.list()).items[0]!.type).toBe('TASK_ASSIGNED');
    let t = await api.tasks.start(created.id);
    expect(t.status).toBe('IN_PROGRESS');
    await expect(api.tasks.submit(created.id, { comment: '   ' })).rejects.toMatchObject({ status: 400 });
    await api.tasks.submit(created.id, { comment: 'Done, see photos' });
    t = await api.tasks.get(created.id);
    expect(t.status).toBe('PENDING_REVIEW');
    expect(t.time.paused).toBe(true);
    expect(t.permissions.canWithdraw).toBe(true);

    as(MANAGER);
    const inbox = await api.reviews.inbox();
    const item = inbox.find((i) => i.task.id === created.id)!;
    await api.submissions.reject(item.submission.id, { reason: 'Missing level 9 photos' });
    await expect(api.submissions.approve(item.submission.id)).rejects.toMatchObject({ status: 409 });

    as(EMPLOYEE);
    expect((await api.tasks.list({ view: 'rejected' })).items.some((x) => x.id === created.id)).toBe(true);
    await api.tasks.submit(created.id, { comment: 'Photos added' });

    as(MANAGER);
    const again = (await api.reviews.inbox()).find((i) => i.task.id === created.id)!;
    await api.submissions.approve(again.submission.id);
    t = await api.tasks.get(created.id);
    expect(t.status).toBe('COMPLETED');
    expect(t.completedLate).toBe(false);
    expect(t.permissions.canRate).toBe(true);
    await api.tasks.rate(created.id, { stars: 4, feedback: 'Good' });
    expect((await api.tasks.get(created.id)).rating?.stars).toBe(4);

    as(EMPLOYEE);
    const mine = await api.tasks.get(created.id);
    expect(mine.rating).toBeUndefined();
    expect(mine.status).toBe('COMPLETED');
  });

  it('only the approver can decide; admin has no company-wide task access', async () => {
    as(MANAGER);
    const sub = (await api.reviews.inbox())[0]!.submission;
    as(EMPLOYEE);
    await expect(api.submissions.approve(sub.id)).rejects.toBeTruthy();
    as(ADMIN);
    await expect(api.submissions.approve(sub.id)).rejects.toMatchObject({ status: 404 });
    as(MANAGER);
    expect((await api.submissions.approve(sub.id)).status).toBe('APPROVED');
  });

  it('delegation: delegate submits → delegator forwards → approver approves', async () => {
    as(EMPLOYEE);
    const item = (await api.reviews.inbox()).find((i) => i.submission.stage === 'DELEGATOR')!;
    expect(item.submission.submittedBy.id).toBe('u_turki');
    await api.submissions.forward(item.submission.id, { note: 'Looks right' });
    as('u_faisal');
    const fwd = (await api.reviews.inbox()).find((i) => i.task.id === item.task.id)!;
    expect(fwd.submission.stage).toBe('MANAGER');
    await api.submissions.approve(fwd.submission.id);
    expect((await api.tasks.get(item.task.id)).status).toBe('COMPLETED');
  });

  it('transfers: request, accept and the new assignee works on it', async () => {
    as(EMPLOYEE);
    const t = (await api.tasks.list({ view: 'active', pageSize: 100 })).items.find((x) => x.status === 'IN_PROGRESS' && !x.pending.submissionId && !x.pending.transferId)!;
    const candidates = await api.tasks.transferCandidates(t.id);
    expect(candidates.length).toBeGreaterThan(0);
    const to = candidates[0]!;
    await api.tasks.requestTransfer(t.id, { toUserId: to.id, reason: 'On site all week' });
    as(to.id);
    const incoming = await api.transfers.incoming();
    await api.transfers.accept(incoming.find((x) => x.task.id === t.id)!.id);
    const after = await api.tasks.get(t.id);
    expect(after.assignee.id).toBe(to.id);
    expect(after.permissions.canSubmit).toBe(true);
  });

  it('extensions: partial approval moves the deadline', async () => {
    as(MANAGER);
    const t = (await api.tasks.list({ pageSize: 200 })).items.find((x) => x.pending.extensionId)!;
    const before = new Date(t.deadline).getTime();
    await api.extensions.decide(t.pending.extensionId!, { decision: 'PARTIAL', grantedMinutes: 600 });
    const after = await api.tasks.get(t.id);
    expect(new Date(after.deadline).getTime() - before).toBe(600 * 60_000);
    expect(after.pendingExtension).toBeNull();
  });

  it('reopen starts a new cycle and flags the rating for review', async () => {
    as(MANAGER);
    const t = (await api.tasks.list({ view: 'completed', pageSize: 100 })).items.find((x) => x.rating)!;
    const r = await api.tasks.reopen(t.id, { reason: 'Client asked for changes', deadline: inDays(2) });
    expect(r.status).toBe('IN_PROGRESS');
    expect(r.currentCycle).toBe(2);
    expect(r.rating?.needsReview).toBe(true);
  });
});

describe('administration & extras', () => {
  it('admin provisions a user once with a show-once password', async () => {
    as(ADMIN);
    const u = await api.users.invite({ email: 'new.hire@dailytasks.demo', name: 'New Hire', role: 'EMPLOYEE', passwordDelivery: 'SHOW_ONCE', departments: [{ departmentId: 'dep_hr' }] });
    expect(u.temporaryPassword).toBeTruthy();
    expect((await api.users.get(u.id)).departments?.[0]?.id).toBe('dep_hr');
    await expect(api.users.invite({ email: 'new.hire@dailytasks.demo', name: 'Dup', role: 'EMPLOYEE' })).rejects.toMatchObject({ status: 409 });
    as(MANAGER);
    await expect(api.users.invite({ email: 'x@dailytasks.demo', name: 'X', role: 'EMPLOYEE' })).rejects.toMatchObject({ status: 403 });
  });

  it('departments can be created and deactivated', async () => {
    as(ADMIN);
    const d = await api.departments.create({ code: 'LEGAL', nameAr: 'الشؤون القانونية', nameEn: 'Legal' });
    await api.departments.update(d.id, { isActive: false });
    expect((await api.departments.list()).some((x) => x.id === d.id)).toBe(false);
    expect((await api.departments.list({ includeInactive: true })).some((x) => x.id === d.id)).toBe(true);
  });

  it('reports become ready and include ratings only for managers', async () => {
    as(MANAGER);
    const job = await api.reports.request({ type: 'EMPLOYEE', userId: EMPLOYEE });
    expect(job.status).toBe('QUEUED');
    expect(job.includesRatings).toBe(true);
    as(EMPLOYEE);
    const own = await api.reports.request({ type: 'EMPLOYEE', userId: EMPLOYEE });
    expect(own.includesRatings).toBe(false);
  });

  it('personal tasks: create, complete, reopen, delete', async () => {
    as(EMPLOYEE);
    const p = await api.personalTasks.create({ title: 'Call the supplier', priority: 'HIGH' });
    expect((await api.personalTasks.complete(p.id)).status).toBe('DONE');
    expect((await api.personalTasks.reopen(p.id)).status).toBe('OPEN');
    await api.personalTasks.remove(p.id);
    expect((await api.personalTasks.list()).items.some((x) => x.id === p.id)).toBe(false);
  });

  it('notifications can be marked read', async () => {
    as(EMPLOYEE);
    expect((await api.notifications.unreadCount()).count).toBeGreaterThan(0);
    await api.notifications.markAllRead();
    expect((await api.notifications.unreadCount()).count).toBe(0);
  });
});
