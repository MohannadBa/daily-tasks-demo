/**
 * In-browser demo database. Everything lives in localStorage — there is no server, no network
 * call and no real data. `resetDemo()` re-creates the seed with dates relative to "now".
 */
import type {
  DocumentSource,
  DocumentVisibility,
  ExtensionStatus,
  NotificationType,
  ProjectRole,
  ProjectStatus,
  ReviewStage,
  SubmissionStatus,
  TaskHistoryAction,
  TaskPriority,
  TaskStatus,
  TransferStatus,
  UserRole,
} from '@/types';
import { buildSeed } from './seed';

/** Localised text: seeded content exists in both languages, user-typed content is a plain string. */
export type L = string | { ar: string; en: string };

let mockLocale: 'ar' | 'en' = 'ar';
export const setMockLocale = (l: 'ar' | 'en') => {
  mockLocale = l;
};
export const getMockLocale = () => mockLocale;
export const tx = (l: L | null | undefined): string => (l == null ? '' : typeof l === 'string' ? l : l[mockLocale]);

export interface DbUser {
  id: string;
  name: L;
  email: string;
  role: UserRole;
  locale: 'ar' | 'en';
  isActive: boolean;
  createdAt: string;
  departments: Array<{ departmentId: string; isPrimary: boolean }>;
  title?: L;
}
export interface DbDepartment {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  isActive: boolean;
  sortOrder: number;
}
export interface DbProject {
  id: string;
  name: L;
  description: L | null;
  status: ProjectStatus;
  createdAt: string;
}
export interface DbMember {
  projectId: string;
  userId: string;
  role: ProjectRole;
  joinedAt: string;
  removed?: boolean;
}
export interface DbTask {
  id: string;
  projectId: string;
  departmentId: string;
  title: L;
  description: L;
  deadline: string;
  originalDeadline: string;
  priority: TaskPriority;
  status: TaskStatus;
  assigneeId: string;
  createdById: string;
  approverId: string;
  startedAt: string | null;
  completedAt: string | null;
  completedLate: boolean | null;
  reopenCount: number;
  cycle: number;
  cycleStartedAt: string;
  createdAt: string;
  updatedAt: string;
}
export interface DbComment {
  id: string;
  taskId: string;
  authorId: string;
  body: L;
  isCompletionNote: boolean;
  createdAt: string;
}
export interface DbAttachment {
  id: string;
  taskId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedById: string;
  commentId: string | null;
  createdAt: string;
  confirmed: boolean;
  /** Seeded placeholder artwork (no real files ship with the demo). */
  art?: { label: L; hue: number };
}
export interface DbHistory {
  id: string;
  taskId: string;
  action: TaskHistoryAction;
  actorId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}
export interface DbSubmission {
  id: string;
  taskId: string;
  cycleNo: number;
  stage: ReviewStage;
  status: SubmissionStatus;
  submittedById: string;
  reviewerId: string;
  commentId: string;
  forwardedFromId: string | null;
  decidedById: string | null;
  decidedAt: string | null;
  decisionReason: L | null;
  decidedAsAdmin: boolean;
  createdAt: string;
}
export interface DbTransfer {
  id: string;
  taskId: string;
  cycleNo: number;
  fromId: string;
  toId: string;
  reason: L;
  status: TransferStatus;
  depth: number;
  requestedAt: string;
  respondedAt: string | null;
  responseNote: L | null;
  closedAt: string | null;
}
export interface DbExtension {
  id: string;
  taskId: string;
  cycleNo: number;
  requestedById: string;
  reason: L;
  requestedMinutes: number;
  status: ExtensionStatus;
  grantedMinutes: number | null;
  previousDeadline: string;
  newDeadline: string | null;
  decidedById: string | null;
  decidedAt: string | null;
  decisionNote: L | null;
  createdAt: string;
}
export interface DbRating {
  taskId: string;
  stars: number;
  feedback: L | null;
  employeeId: string;
  ratedById: string;
  needsReview: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface DbRatingRevision {
  id: string;
  taskId: string;
  changedById: string;
  previousStars: number | null;
  newStars: number;
  previousFeedback: L | null;
  newFeedback: L | null;
  createdAt: string;
}
export interface DbNotification {
  id: string;
  userId: string;
  type: NotificationType;
  taskId: string | null;
  projectId: string | null;
  actorId: string | null;
  readAt: string | null;
  createdAt: string;
}
export interface DbPersonal {
  id: string;
  userId: string;
  title: L;
  notes: L | null;
  dueAt: string | null;
  priority: TaskPriority;
  status: 'OPEN' | 'DONE';
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface DbCategory {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
}
export interface DbDocument {
  id: string;
  projectId: string;
  title: L;
  description: L | null;
  categoryId: string;
  source: DocumentSource;
  visibility: DocumentVisibility;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedById: string;
  taskId: string | null;
  submissionId: string | null;
  departmentId: string | null;
  createdAt: string;
  archived?: boolean;
  confirmed: boolean;
  art?: { label: L; hue: number };
}
export interface DbReport {
  id: string;
  userId: string;
  type: 'TASK' | 'EMPLOYEE' | 'PROJECTS';
  params: Record<string, unknown>;
  includesRatings: boolean;
  locale: 'ar' | 'en';
  createdAt: string;
}
export interface DbAudit {
  id: string;
  userId: string;
  action: string;
  actorId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface Db {
  version: number;
  seededAt: string;
  currentUserId: string | null;
  company: { id: string; name: L; timezone: string; reminderOffsetsMinutes: number[] };
  users: DbUser[];
  departments: DbDepartment[];
  projects: DbProject[];
  members: DbMember[];
  tasks: DbTask[];
  comments: DbComment[];
  attachments: DbAttachment[];
  commentAttachments: Record<string, string[]>;
  history: DbHistory[];
  submissions: DbSubmission[];
  transfers: DbTransfer[];
  extensions: DbExtension[];
  ratings: DbRating[];
  ratingRevisions: DbRatingRevision[];
  notifications: DbNotification[];
  personal: DbPersonal[];
  categories: DbCategory[];
  documents: DbDocument[];
  reports: DbReport[];
  audit: DbAudit[];
  pushEnabled: Record<string, boolean>;
}

const KEY = 'dailytasks-demo:v2';
const VERSION = 2;
let db: Db | null = null;

export function getDb(): Db {
  if (db) return db;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Db;
        if (parsed.version === VERSION) {
          db = parsed;
          return db;
        }
      }
    } catch {
      /* corrupted storage: re-seed */
    }
  }
  db = buildSeed(Date.now());
  save();
  return db;
}

export function save() {
  if (!db || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* storage full / private mode: the demo keeps working in memory */
  }
}

/** Throws away every change and restores the original demo data (keeps the signed-in persona). */
export function resetDemo() {
  const who = db?.currentUserId ?? null;
  db = buildSeed(Date.now());
  db.currentUserId = who;
  save();
}

let seq = 0;
export const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const nowIso = () => new Date().toISOString();
