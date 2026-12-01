# المهام اليومية · Daily Tasks — Demo

**Live demo:** https://mohannadba.github.io/alrasiyat-tasks-demo/

نسخة تجريبية تفاعلية ومستقلة من منصة **المهام اليومية** لإدارة المهام — بنفس التصميم والألوان للنظام الأصلي، تعمل بالكامل داخل المتصفح ببيانات وهمية.

An interactive, standalone demo of the **Daily Tasks** management platform — same UI, colours and responsive layout as the production system, running entirely in the browser on fictional data.

> ⚠️ All people, projects, tasks and files in this demo are invented. There is no backend, no database, no API call and no connection to the real system. Everything you change is stored only in your browser (`localStorage`) and can be wiped with **Reset demo data**.

## Try it

| Account | What to try |
| --- | --- |
| **Project manager** — Noura | Review inbox → approve/reject, create & assign tasks, decide an extension request, rate completed work, employee performance, reports |
| **Employee** — Abdullah | Start a task, reply with photos, submit for approval, see a rejected submission and resubmit, review a delegated task, personal to-dos |
| **Admin** — Khalid | Accounts, departments, projects |

Any password works. The language toggle switches Arabic (RTL, default) ↔ English. Try it on a phone: the layout switches to the mobile app shell with the bottom tab bar.

## Features

Task management · clear responsibilities (one assignee, one approver) · departments · sub-assignments & delegation (transfers with delegator review) · progress tracking & time accounting · approvals & deadline extensions · notifications · private performance ratings · printable reports · documents center · personal tasks — see the in-app **Features / المميزات** page.

## How it works

- The UI (`src/app`, `src/components`, `src/app/globals.css`) is taken from the production web app so the look and behaviour are identical.
- `src/lib/mock/` replaces the HTTP API client with an in-browser implementation of the same interface: seed data (`seed.ts`), business rules (`api.ts`: task visibility, private ratings, approval workflow, delegation, extensions, time accounting), notification texts and generated placeholder files/reports.
- Static export (`next build` → `out/`), deployed to GitHub Pages by `.github/workflows/pages.yml`.

## Run locally

```bash
pnpm install
pnpm dev            # http://localhost:3005
pnpm build && pnpm start   # serve the static export
pnpm test           # business-rule tests of the mock API (Vitest)
pnpm test:e2e       # browser tests against the static build (Playwright + installed Chrome)
```

Stack: Next.js 15 · React 19 · TypeScript · Tailwind CSS 4 · TanStack Query · lucide-react.
