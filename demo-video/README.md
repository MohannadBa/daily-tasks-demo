# Daily Tasks — product demo video (mobile, Arabic)

| File | What it is |
| --- | --- |
| `daily-tasks-demo-final.mp4` | Edited demo for LinkedIn: **1080×1920 (9:16), 30 fps, H.264, 73.8 s** |
| `daily-tasks-demo-raw.mp4` | Unedited screen recording of the same session: 1080×1920, 30 fps, 132.8 s |
| `thumbnail.png` | Opening title card (usable as a post thumbnail) |
| `tools/` | Scripts used to record and edit (Playwright + ffmpeg) |

Recorded against the live demo https://mohannadba.github.io/daily-tasks-demo/ in its default Arabic (RTL) UI,
in a 432×768 phone viewport rendered natively at 2.5× pixel density (Chromium `--force-device-scale-factor=2.5`), so every frame is a true 1080×1920 capture — no upscaling (mobile app shell with bottom tab bar). The demo stores
everything in the browser's `localStorage`; the recording started from freshly reset sample data, and no
application code or deployment was touched.

## Scenes (final video)

| Time | Caption | What happens (all real app actions) |
| --- | --- | --- |
| 0:00 | **نظام إدارة المهام اليومية** | Opening title |
| 0:03 | ١ لوحة متابعة المهام | Manager (نورة القحطاني) dashboard: KPI cards (assigned 11, waiting for review 2, completed 9…), upcoming deadlines, employee performance & workload |
| 0:10 | ٢ إنشاء المهام وإسنادها | **New task**: project برج الأعمال التجاري, department الإدارة الهندسية, assignee عبدالله الحربي, title *فحص الأنظمة الكهربائية – المبنى أ*, description, deadline 8 Dec 2026 14:00, priority **عالية** → Create. Toast “تم إنشاء المهمة وإشعار الموظف.” and the new task page |
| 0:26 | ٣ تنفيذ الموظف للمهام | Switch to the employee account (role picker), employee dashboard, **notifications** (“مهمة جديدة — أسند إليك نورة القحطاني…”), open the task from the notification: priority, deadline, description |
| 0:36 | ٤ إنجاز المهمة ومراجعتها | **Start task** (“بدأ العمل”), *تسليم العمل* tab, completion comment typed, **إرسال للاعتماد** → status “بانتظار الاعتماد” |
| 0:46 | ٤ إنجاز المهمة ومراجعتها | Switch back to the manager, dashboard (waiting for review 3), **review inbox** shows the submission + comment, open task, **اعتماد** → “تم اعتماد المهمة”, status مكتملة, time accounting “أُنجزت في الوقت” |
| 0:59 | ٥ متابعة الأداء | Private **5-star performance rating** saved, dashboard now shows **مكتملة 10**, completed-tasks list with the new task on top (مكتملة, ★★★★★) |
| 1:10 | **تحويل التحديات الواقعية إلى حلول برمجية عملية** | Closing title |

Edits: waiting time after page transitions, account-switch loading skeletons and the app's brief “جارِ التحميل…” loading states were cut; typing and
long hovers are sped up (1.15×–2.6×); 0.3 s cross-fades at cuts, 0.5 s fades to/from title cards. Tap
indicator (finger dot + ripple) is an overlay drawn during recording; the app UI is otherwise unchanged.
Edited from a lossless intermediate; final encode x264 CRF 10. Title/caption cards use the app's own font (IBM Plex Sans Arabic) and colours.

## Not shown / limitations

- Native `<select>` and date pickers don't render a popup in headless Chromium, so dropdown values change
  in place (after a visible tap) rather than through an open picker; no on-screen keyboard is shown.
- “Push notification to the phone” is not demonstrated — the demo has no backend; the in-app notification
  list is shown instead.
- File attachments, rejection/resubmission, extensions, transfers, reports and the admin role exist in the
  demo but were left out to keep the video within 45–75 s.

## Reproduce

```bash
node tools/mrecord.js rec/m1     # records frames + scene markers (Playwright + CDP screencast)
python3 tools/assemble_raw.py rec/m1   # frames → constant-30fps raw.mp4
node tools/gfx.js                # renders title/caption PNGs (needs fonts/plex.css with the app's woff2s)
python3 tools/build.py           # cuts, speed ramps, captions, titles → out/final.mp4
```
