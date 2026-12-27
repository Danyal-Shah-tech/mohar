import { randomInt, randomUUID } from 'node:crypto';

import { expect, test as base, type Page } from '@playwright/test';

import { phones } from './files.ts';

// Sign-in allows only a few tries per network address, so every visitor in these tests gets their own.
// (On Vercel this header is set by Vercel and can't be faked.)
const ownAddress = () => ({ 'x-forwarded-for': `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}` });
const test = base.extend({ extraHTTPHeaders: ({}, provide) => provide(ownAddress()) });

test.skip(!process.env.DATABASE_URL, 'accounts need a database');

const password = 'a long enough password';
const newEmail = () => `${randomUUID()}@example.com`;

async function createAccount(page: Page, email: string) {
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Password').fill(password);
  await dialog.getByRole('button', { name: 'Create account' }).click();
}

test('save a report, find it again after signing out, then delete everything', async ({ page }) => {
  const email = newEmail();
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles(phones);
  await page.getByRole('button', { name: 'Save this report' }).click();
  await createAccount(page, email); // the report is still there after signing up
  await page.getByRole('link', { name: 'Saved. Open it' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('my-shop');
  await expect(page.locator('.hero .card')).toContainText('Uzma Raza');

  await page.getByRole('link', { name: 'My reports', exact: true }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await page.goto('/reports');
  await expect(page.getByText('Sign in to see the reports you saved.')).toBeVisible();

  await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Password').fill('the wrong password');
  await dialog.locator('button[type=submit]').click();
  await expect(dialog.getByRole('alert')).toHaveText("That email and password don't match.");
  await dialog.getByLabel('Password').fill(password);
  await dialog.locator('button[type=submit]').click();
  await expect(page.getByRole('link', { name: /my-shop/ })).toContainText('1 drifting away');

  await page.getByRole('button', { name: 'Delete my-shop' }).click();
  await page.getByRole('button', { name: 'Delete report' }).click();
  await expect(page.getByText('Nothing saved yet.')).toBeVisible();

  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByLabel('Your password').fill(password);
  await page.getByRole('dialog').getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Every customer has a stamp card');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test("nobody can open, copy or delete someone else's report", async ({ page, browser, baseURL }) => {
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles(phones);
  await page.getByRole('button', { name: 'Save this report' }).click();
  await createAccount(page, newEmail());
  const address = await page.getByRole('link', { name: 'Saved. Open it' }).getAttribute('href');

  const stranger = await browser.newPage({ baseURL, extraHTTPHeaders: ownAddress() });
  await stranger.goto(address!);
  await expect(stranger.getByText('Sign in with the account that saved this report')).toBeVisible();
  await stranger.getByRole('main').getByRole('button', { name: 'Sign in' }).click();
  await createAccount(stranger, newEmail());
  await expect(stranger.getByRole('heading', { level: 1 })).toHaveText('This card is blank.');
  const refused = await stranger.evaluate(async (path) => (await fetch(`/api${path}`, { method: 'DELETE' })).status, address!);
  expect(refused).toBe(404);

  await page.goto(address!);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('my-shop');
});

test('the save address checks who is asking and what they send', async ({ page, request }) => {
  expect((await request.post('/api/reports', { data: {} })).status()).toBe(403); // no Origin: not from a page
  await page.goto('/');
  const post = (body: unknown) => page.evaluate(async (data) => (await fetch('/api/reports', { method: 'POST', body: JSON.stringify(data) })).status, body);
  expect(await post({})).toBe(401);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await createAccount(page, newEmail());
  await expect(page).toHaveURL(/\/reports$/);
  expect(await post({ name: 'x', report: { version: 1, customers: 'no' } })).toBe(400);
});

test('guessing passwords is slowed down', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await dialog.getByLabel('Email').fill(newEmail());
  for (const guess of ['first guess', 'second guess', 'third guess', 'fourth guess']) {
    await dialog.getByLabel('Password').fill(guess);
    await dialog.locator('button[type=submit]').click();
    await expect(dialog.locator('button[type=submit]')).toBeEnabled();
  }
  await expect(dialog.getByRole('alert')).toContainText('Too many tries.');
});

test('a short password is stopped before it is sent', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByLabel('Email').fill(newEmail());
  await dialog.getByLabel('Password').fill('short');
  await dialog.getByRole('button', { name: 'Create account' }).click();
  await expect(dialog.getByRole('heading', { name: 'Create your account' })).toBeVisible();
});
