import { expect, test, type Page } from '@playwright/test';

/** English UI for stable selectors; the Arabic default is covered by the RTL test. */
async function signIn(page: Page, role: 'Project manager' | 'Employee' | 'Admin', locale: 'en' | 'ar' = 'en') {
  await page.goto('/login/');
  await page.evaluate(() => localStorage.setItem('dt_locale', 'en'));
  await page.reload();
  await page.getByRole('button', { name: new RegExp(`^${role}`) }).click();
  await expect(page).toHaveURL(/\/$/);
  if (locale === 'ar') await page.evaluate(() => localStorage.setItem('dt_locale', 'ar'));
}

test.beforeEach(async ({ page }) => {
  await page.goto('/login/');
  await page.evaluate(() => localStorage.clear());
});

test('defaults to Arabic RTL and the original brand', async ({ page }) => {
  await page.goto('/login/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'تسجيل الدخول إلى المهام اليومية' })).toBeVisible();
  const primary = await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).evaluate((b) => getComputedStyle(b).backgroundColor);
  expect(primary).toBe('rgb(143, 107, 45)'); // brand-600
});

test('full task lifecycle across manager and employee', async ({ page }) => {
  const title = `E2E formwork check ${Date.now()}`;
  await signIn(page, 'Project manager');
  await page.goto('/tasks/new/');
  await page.getByLabel('Project').selectOption('p_tower');
  await page.getByLabel('Department').selectOption('dep_eng');
  await page.getByLabel('Assign to').selectOption('u_abdullah');
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Description').fill('Created by the e2e test');
  await page.getByLabel('Deadline').fill('2030-01-15T12:00');
  await page.getByRole('button', { name: 'Create task' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  // Employee: start, attach a file, submit
  await page.getByRole('button', { name: 'Switch account' }).click();
  await page.getByRole('button', { name: /^Employee/ }).click();
  await page.goto('/tasks/');
  await page.getByRole('link', { name: title }).first().click();
  await page.getByRole('button', { name: 'Start task' }).click();
  await expect(page.getByText('Work started')).toBeVisible();
  await page.getByRole('tab', { name: 'Submit completion' }).click();
  await page.getByLabel('Completion comment').fill('Formwork checked, photo attached.');
  await page.locator('input[type=file]').last().setInputFiles({ name: 'site-photo.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') });
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await expect(page.getByText('Submitted for approval').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Preview site-photo.png' }).first()).toBeVisible();

  // Manager: approve from the review inbox, then rate privately
  await page.getByRole('button', { name: 'Switch account' }).click();
  await page.getByRole('button', { name: /^Project manager/ }).click();
  await page.goto('/reviews/');
  const card = page.locator('article, li, section').filter({ hasText: title }).first();
  await card.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Task approved')).toBeVisible();
  await page.goto('/tasks/?view=completed');
  await page.getByRole('link', { name: title }).first().click();
  await page.getByRole('radio', { name: '5 stars' }).click();
  await page.getByRole('button', { name: 'Save rating' }).click();
  await expect(page.getByText('Rating saved')).toBeVisible();

  // Employee never sees the rating
  await page.getByRole('button', { name: 'Switch account' }).click();
  await page.getByRole('button', { name: /^Employee/ }).click();
  await page.goto('/tasks/?view=completed');
  await page.getByRole('link', { name: title }).first().click();
  await expect(page.getByText('Completed').first()).toBeVisible();
  await expect(page.getByRole('radio', { name: '5 stars' })).toHaveCount(0);
  await expect(page.getByText('Performance rating')).toHaveCount(0);
});

test('reports are generated and open as a document', async ({ page, context }) => {
  await signIn(page, 'Project manager');
  await page.goto('/reports/');
  await expect(page.getByText(/Ready/).first()).toBeVisible();
  const popup = context.waitForEvent('page');
  await page.getByRole('button', { name: /Download|Open/ }).first().click();
  const report = await popup;
  await expect(report.locator('table')).toBeVisible();
});

test('personal tasks: add, complete', async ({ page }) => {
  await signIn(page, 'Employee');
  await page.goto('/personal/');
  await page.getByRole('button', { name: 'New personal task' }).first().click();
  await page.getByLabel('Title').fill('Buy safety boots');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Personal task added')).toBeVisible();
  await expect(page.getByText('Buy safety boots')).toBeVisible();
});

test('features page lists every key feature', async ({ page }) => {
  await page.goto('/features/');
  await page.evaluate(() => localStorage.setItem('dt_locale', 'en'));
  await page.reload();
  for (const name of ['Task management', 'Clear responsibilities', 'Departments', 'Sub-assignments & delegation', 'Progress tracking', 'Approvals', 'Notifications', 'Performance measurement', 'Reports']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
});

test('reset restores the sample data', async ({ page }) => {
  await signIn(page, 'Project manager');
  const count = () => page.evaluate(() => JSON.parse(localStorage.getItem('dailytasks-demo:v2')!).personal.length);
  const before = await count();
  await page.goto('/personal/');
  await page.getByRole('button', { name: 'New personal task' }).first().click();
  await page.getByLabel('Title').fill('Temporary');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Personal task added')).toBeVisible();
  expect(await count()).toBe(before + 1);
  await page.getByRole('button', { name: 'Reset demo data' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByText('Demo data restored')).toBeVisible();
  expect(await count()).toBe(before);
});

test('no horizontal overflow and no errors on any page @mobile', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const locale of ['ar', 'en'] as const) {
    for (const role of ['Project manager', 'Employee', 'Admin'] as const) {
      await signIn(page, role, locale);
      for (const path of ['/', '/tasks/', '/reviews/', '/projects/', '/projects/view/?id=p_tower', '/transfers/', '/personal/', '/documents/', '/employees/', '/departments/', '/reports/', '/features/', '/notifications/', '/users/', '/settings/', '/settings/notifications/']) {
        await page.goto(path);
        await page.waitForTimeout(700);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${locale} ${role} ${path}`).toBeLessThanOrEqual(1);
      }
    }
  }
  expect(errors).toEqual([]);
});
