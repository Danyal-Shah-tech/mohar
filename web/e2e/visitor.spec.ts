import { readFile } from 'node:fs/promises';

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { eitherWay, firstWeek, notOrders, phones, unclear } from './files.ts';

const problems: string[] = [];
test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && !/Failed to load resource/.test(message.text()) && problems.push(message.text()));
  await page.goto('/');
});
test.afterEach(() => expect(problems).toEqual([]));

const upload = (page: Page, file: Parameters<ReturnType<Page['locator']>['setInputFiles']>[0]) => page.locator('input[type=file]').setInputFiles(file);
const card = (page: Page) => page.locator('.hero .card');

test('the sample shop shows who has gone quiet', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Every customer has a stamp card');
  await expect(card(page)).toContainText('Uzma Raza');
  await expect(card(page)).toContainText('4 visits missed.');
  await expect(card(page).locator('.stamp')).toHaveCount(15);
  await expect(card(page).locator('.missed')).toHaveCount(4);
  await expect(page.locator('.list h2')).toContainText('25 good customers have missed their usual visits');
});

test('nothing sticks out sideways', async ({ page }) => {
  const [content, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(content).toBeLessThanOrEqual(screen);
});

test('screen readers, keyboards and low vision are looked after', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const check = async () => (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`);
  expect(await check()).toEqual([]);
  await page.locator('tbody button').first().click();
  expect(await check()).toEqual([]);
  await page.keyboard.press('Escape');
  await upload(page, unclear);
  await expect(page.getByRole('dialog', { name: 'Your order file' })).toContainText('Which column is which?');
  expect(await check()).toEqual([]);
});

test('meet other customers and change the stamp', async ({ page }) => {
  await page.getByRole('group', { name: 'Whose card to show' }).getByRole('button').nth(3).click();
  await expect(card(page)).toHaveClass(/card-new/);
  await page.getByRole('button', { name: 'Scissors' }).click();
  await expect(card(page).locator('.stamp').first()).toHaveCSS('mask-image', /scissors-1\.webp/);
  await page.reload();
  await expect(card(page).locator('.stamp').first()).toHaveCSS('mask-image', /scissors-1\.webp/);
});

test('a message can be switched to Roman Urdu, edited and sent', async ({ page }) => {
  const box = card(page).getByRole('textbox');
  await expect(box).toHaveValue(/^Hi Uzma, it's been a while!/);
  await card(page).getByRole('button', { name: 'Roman Urdu' }).click();
  await expect(box).toHaveValue(/^Assalam o alaikum Uzma!/);
  await box.fill('Chai ready hai & fresh!');
  await expect(card(page).getByRole('link', { name: 'Open in WhatsApp' })).toHaveAttribute('href', 'https://wa.me/?text=Chai%20ready%20hai%20%26%20fresh!');
});

test('find a customer and open their card', async ({ page }) => {
  await page.getByRole('searchbox', { name: 'Find a customer' }).fill('hafsa aw');
  await expect(page.locator('.list h2')).toContainText('1 customer found');
  await page.getByRole('button', { name: 'Hafsa Awan' }).click();
  const dialog = page.getByRole('dialog', { name: 'Stamp card for Hafsa Awan' });
  await expect(dialog).toContainText('visits missed');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.getByRole('searchbox').fill('zzz');
  await expect(page.getByText('Nobody by that name.')).toBeVisible();
});

test('groups, sorting and more rows', async ({ page }) => {
  await page.getByRole('button', { name: /^Regulars/ }).click();
  await expect(page.locator('.list h2')).toContainText('192 regulars keep coming back');
  await page.getByRole('combobox', { name: 'Sort by' }).selectOption('Name');
  await expect(page.locator('tbody th').first()).toHaveText(/^A/);
  await page.getByRole('button', { name: 'Show 25 more' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(31);
});

test('the download holds every drifting customer', async ({ page }) => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download all 25' }).click()]);
  expect(file.suggestedFilename()).toBe('mohar-drifting-away.csv');
  const rows = (await readFile((await file.path())!, 'utf8')).trim().split('\r\n');
  expect(rows).toHaveLength(26);
  expect(rows[1]).toContain('Uzma Raza,,Drifting away,15,18,2026-10-05,83,4,63270,64310,');
});

test('uploading the sample file gives the same report as the page', async ({ page }) => {
  await upload(page, 'public/sample-orders.csv');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^25\s+good customers have gone quiet\.$/);
  await expect(page.locator('.hero-copy')).toContainText('sample-orders.csv');
  await expect(card(page)).toContainText('Uzma Raza');
});

test("a shop's own file, with phone numbers and gaps", async ({ page }) => {
  await upload(page, phones);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('One good customer has gone quiet.');
  await expect(card(page)).toContainText(/4\s+visits missed/);
  await expect(card(page).getByRole('link', { name: 'Open in WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/923000000001\?text=/);
  await expect(page.locator('.notes')).toContainText(/Left out: 1\s+order without a clear date; 1\s+walk-in sale worth Rs\s+250/);
  await page.getByRole('button', { name: /^Everyone/ }).click();
  await expect(page.locator('tbody').getByText('<b>Hina</b> & Co')).toBeVisible();
  await page.getByRole('button', { name: 'go back to the sample' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Every customer has a stamp card');
});

test('a shop in its first week is told only what its file can show', async ({ page }) => {
  await upload(page, firstWeek);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nobody comes regularly right now.');
  await expect(page.locator('#money h2')).toHaveText(['No regulars yet. Most of your sales come from first visits.', 'Nobody in this file has come back a second time yet.']);
});

test('unclear columns are asked about', async ({ page }) => {
  await upload(page, unclear);
  const dialog = page.getByRole('dialog', { name: 'Your order file' });
  await expect(dialog).toContainText('Which column is which?');
  await expect(dialog.getByLabel('Customer')).toHaveValue('1');
  await dialog.getByRole('button', { name: 'Stamp the cards' }).click();
  await expect(page.locator('.hero-copy')).toContainText('unclear.csv');
  await page.getByRole('button', { name: 'Change the columns' }).click();
  await expect(dialog).toContainText('Change the columns');
});

test('dates that could be read two ways can be flipped', async ({ page }) => {
  await upload(page, eitherWay);
  await expect(page.locator('.hero-copy')).toContainText('3 Apr 2026');
  await page.getByRole('button', { name: 'Read them as month/day/year' }).click();
  await expect(page.locator('.hero-copy')).toContainText('4 Mar 2026');
});

test('a file that is not a table gets a clear answer and a second chance', async ({ page }) => {
  await upload(page, notOrders);
  const dialog = page.getByRole('dialog', { name: 'Your order file' });
  await expect(dialog.getByRole('alert')).toContainText("This isn't a spreadsheet.");
  await upload(page, phones);
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('One good customer has gone quiet.');
});

test('a file that is too big never leaves the computer', async ({ page }) => {
  let sent = false;
  page.on('request', (request) => (sent ||= request.method() === 'POST'));
  await upload(page, { name: 'huge.csv', mimeType: 'text/csv', buffer: Buffer.alloc(4_000_001, 'a') });
  await expect(page.getByRole('alert').filter({ hasText: 'over 4 MB' })).toBeVisible();
  expect(sent).toBe(false);
});

test('a page that does not exist', async ({ page }) => {
  await page.goto('/nothing-here');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This card is blank.');
});
