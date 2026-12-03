import { randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'UTC' });

test('a planned workout can be started, resumed, logged, swapped, and reopened from history', async ({ page }) => {
  test.skip(process.env.IFIT_E2E_SIGNUP !== '1', 'Requires a disposable Supabase project with email confirmation off.');
  test.setTimeout(60_000);

  const username = `workout-${randomUUID()}`;
  const password = randomUUID();
  const routine = 'Browser test workout';

  await page.goto('/signup');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/routines/new');
  await page.getByLabel('Routine name').fill(routine);
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('button', { name: /Barbell Bench Press/ }).click();
  await page.getByRole('button', { name: 'Save routine' }).click();
  await page.getByRole('link', { name: 'Schedule it' }).click();
  await page.getByRole('button', { name: 'Plan workout' }).click();
  await expect(page.getByRole('region', { name: 'Upcoming' }).getByText(routine, { exact: true })).toBeVisible();

  await page.goto('/');
  await page.getByRole('button', { name: /^Start\s*:/ }).click();
  await expect(page).toHaveURL(/\/workout\//);
  const bench = page.getByRole('article', { name: 'Barbell Bench Press' });
  await bench.getByRole('button', { name: 'Form & cues' }).click();
  await expect(bench.getByRole('heading', { name: /form check/i })).toBeVisible();
  await bench.getByRole('button', { name: 'Back to workout' }).click();
  await bench.getByLabel('Actual reps').fill('8');
  await bench.getByLabel(/Total load/).fill('40');
  await bench.getByRole('button', { name: 'Complete set' }).click();
  await expect(bench.getByRole('list', { name: 'Saved sets' })).toContainText('8 reps');
  await page.getByRole('button', { name: 'Pause rest' }).click();
  await expect(page.getByRole('button', { name: 'Resume rest' })).toBeVisible();

  await page.goto('/');
  await page.getByRole('link', { name: 'Resume workout' }).click();
  await expect(page.getByRole('button', { name: 'Resume rest' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume rest' }).click();
  await page.getByRole('button', { name: '+30 seconds' }).click();
  await page.getByRole('button', { name: 'Skip rest' }).click();
  await expect(page.getByRole('region', { name: 'Rest timer' })).toHaveCount(0);
  await bench.getByRole('button', { name: 'Machine taken?' }).click();
  await bench.getByRole('button', { name: /Push-Up/ }).click();
  await bench.getByRole('button', { name: 'Use Push-Up' }).click();
  await expect(page.getByRole('article', { name: 'Push-Up', exact: true })).toBeVisible();
  await expect(bench.getByRole('list', { name: 'Saved sets' })).toContainText('8 reps');

  await page.getByRole('button', { name: 'Finish workout' }).click();
  await page.getByRole('button', { name: 'Save workout' }).click();
  await expect(page.getByText(/Workout complete/)).toBeVisible();
  await page.getByRole('link', { name: 'Workout history', exact: true }).click();
  await page.getByRole('link', { name: new RegExp(routine) }).click();
  await bench.getByRole('button', { name: 'Edit set 1' }).click();
  await bench.getByLabel('Actual reps').fill('9');
  await bench.getByRole('button', { name: 'Save correction' }).click();
  await expect(bench.getByRole('list', { name: 'Saved sets' })).toContainText('9 reps');
  await page.reload();
  await expect(bench.getByRole('list', { name: 'Saved sets' })).toContainText('9 reps');

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login(?:\?|$)/);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('link', { name: 'History', exact: true })).toBeVisible();
});
