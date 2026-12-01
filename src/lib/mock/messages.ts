import type { NotificationType } from '@/types';
import { type Db, type DbNotification, getMockLocale, tx } from './db';

type Msg = { en: [string, string]; ar: [string, string] };

/** Notification texts ({actor} / {task} placeholders), in the spirit of the worker's messages. */
const messages: Record<NotificationType, Msg> = {
  TASK_ASSIGNED: { en: ['New task assigned', '{actor} assigned you "{task}"'], ar: ['مهمة جديدة', 'أسند إليك {actor} المهمة «{task}»'] },
  TASK_UPDATED: { en: ['Task updated', '{actor} updated "{task}"'], ar: ['تحديث على مهمة', 'حدّث {actor} المهمة «{task}»'] },
  TASK_REASSIGNED: { en: ['Task reassigned', '"{task}" was reassigned to a colleague'], ar: ['إعادة إسناد', 'أُعيد إسناد المهمة «{task}» إلى زميل'] },
  TASK_COMMENT_ADDED: { en: ['New reply', '{actor} replied on "{task}"'], ar: ['رد جديد', 'أضاف {actor} رداً على «{task}»'] },
  TASK_COMPLETED: { en: ['Task completed', '"{task}" was completed'], ar: ['اكتملت مهمة', 'اكتملت المهمة «{task}»'] },
  TASK_OVERDUE: { en: ['Task overdue', '"{task}" passed its deadline'], ar: ['مهمة متأخرة', 'تجاوزت المهمة «{task}» موعدها النهائي'] },
  TASK_DEADLINE_APPROACHING: { en: ['Deadline approaching', '"{task}" is due within 24 hours'], ar: ['اقتراب الموعد النهائي', 'موعد المهمة «{task}» خلال 24 ساعة'] },
  TASK_REOPENED: { en: ['Task reopened', '{actor} reopened "{task}"'], ar: ['إعادة فتح مهمة', 'أعاد {actor} فتح المهمة «{task}»'] },
  PUSH_TEST: { en: ['Test notification', 'Notifications are working on this device.'], ar: ['إشعار تجريبي', 'الإشعارات تعمل على هذا الجهاز.'] },
  TASK_SUBMITTED: { en: ['Work submitted for review', '{actor} submitted "{task}" for your decision'], ar: ['عمل بانتظار مراجعتك', 'سلّم {actor} المهمة «{task}» بانتظار قرارك'] },
  TASK_SUBMISSION_FORWARDED: { en: ['Forwarded for approval', '{actor} forwarded "{task}" for your approval'], ar: ['محال للاعتماد', 'أحال {actor} المهمة «{task}» لاعتمادك'] },
  TASK_APPROVED: { en: ['Work approved', '{actor} approved "{task}"'], ar: ['تم اعتماد العمل', 'اعتمد {actor} المهمة «{task}»'] },
  TASK_REJECTED: { en: ['Submission rejected', '{actor} sent "{task}" back with comments'], ar: ['تم رفض التسليم', 'أعاد {actor} المهمة «{task}» مع ملاحظات'] },
  TASK_RETURNED: { en: ['Work returned', '{actor} returned "{task}" to you'], ar: ['إعادة العمل', 'أعاد {actor} المهمة «{task}» إليك'] },
  TASK_TRANSFER_REQUESTED: { en: ['Transfer request', '{actor} wants to transfer "{task}" to you'], ar: ['طلب تحويل', 'يرغب {actor} في تحويل المهمة «{task}» إليك'] },
  TASK_TRANSFER_ACCEPTED: { en: ['Transfer accepted', '{actor} accepted "{task}"'], ar: ['قُبل التحويل', 'قبِل {actor} المهمة «{task}»'] },
  TASK_TRANSFER_DECLINED: { en: ['Transfer declined', '{actor} declined "{task}"'], ar: ['رُفض التحويل', 'اعتذر {actor} عن المهمة «{task}»'] },
  TASK_EXTENSION_REQUESTED: { en: ['Extension requested', '{actor} asked for more time on "{task}"'], ar: ['طلب تمديد', 'طلب {actor} وقتاً إضافياً للمهمة «{task}»'] },
  TASK_EXTENSION_DECIDED: { en: ['Extension decided', '{actor} decided on your extension for "{task}"'], ar: ['قرار التمديد', 'اتخذ {actor} قراراً بشأن تمديد «{task}»'] },
  DOCUMENT_REGISTERED: { en: ['Document added', 'A new document was added to the project'], ar: ['مستند جديد', 'أُضيف مستند جديد إلى المشروع'] },
  USER_CREATED: { en: ['Welcome', 'Your account is ready.'], ar: ['مرحباً بك', 'حسابك جاهز.'] },
  PASSWORD_CHANGE_REQUIRED: { en: ['Password change required', 'Please choose a new password.'], ar: ['يلزم تغيير كلمة المرور', 'يرجى اختيار كلمة مرور جديدة.'] },
  REPORT_READY: { en: ['Report ready', 'Your report is ready to download.'], ar: ['التقرير جاهز', 'تقريرك جاهز للتنزيل.'] },
};

export function notificationText(db: Db, n: DbNotification): { title: string; body: string } {
  const lang = getMockLocale();
  const [title, body] = messages[n.type][lang];
  const task = db.tasks.find((t) => t.id === n.taskId);
  const actor = db.users.find((u) => u.id === n.actorId);
  return { title, body: body.replace('{actor}', tx(actor?.name) || (lang === 'ar' ? 'النظام' : 'System')).replace('{task}', tx(task?.title)) };
}
