// The bars on the Christmas tasks beside the tree (src/components/EventButtons.tsx, taskMeters in
// src/lib/event.ts): a faith-notes task fills with today's faith notes as they're written, and one
// that needs several days has a second bar for the days. A login task counts its days. The task
// that wins David and Goliath and Jesus also asks for a Sunday Service note (a faith note written on
// a Sunday), with a bar of its own, and so does its second round (14 days and 2 Sundays in all),
// which wins the northern lights and the Holy Bible.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { duringTheEvent, faithNotes } from './event';

const SHOTS = 'e2e/screenshots/event-meters';
const SUNDAY_TASK = 'Log in on 7 days and write 1 Sunday Service note';
const SECOND_ROUND = 'Log in on 14 days and write 2 Sunday Service notes';
/** The day after the event's first Sunday (6 December 2026), at noon: 7 days of the event so far. */
const MONDAY = new Date(2026, 11, 7, 12, 0);

const tasksBtn = (page: Page) => page.getByRole('button', { name: /^Your Christmas tasks/ });
const tasksPanel = (page: Page) => page.getByRole('dialog', { name: 'Your Christmas tasks' });
const task = (page: Page, name: string) => tasksPanel(page).locator('.evb-task').filter({ has: page.getByText(name, { exact: true }) });

function failOnErrors(page: Page) {
  page.on('pageerror', (err) => {
    throw err;
  });
}

async function open(page: Page, width = 1280) {
  failOnErrors(page);
  await page.setViewportSize({ width, height: 900 });
  await duringTheEvent(page);
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]); // the admin
  await faithNotes(page, 0, 2); // two more faith notes today
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await tasksBtn(page).click();
  await expect(tasksPanel(page)).toBeVisible();
}

test('faith-notes tasks fill with today’s notes; the ones over several days have a bar for the days too', async ({ page }) => {
  await open(page);
  const p = tasksPanel(page);
  const tally = await p.locator('.evb-tally span').nth(1).textContent();
  const today = Number(tally!.match(/\d+/)![0]); // the seed's note today, if it's a faith note, and the two more
  expect(today).toBeGreaterThanOrEqual(2);
  expect(today).toBeLessThan(5);

  // 3 in one day: one bar, today's notes (it isn't done yet unless today already has 3)
  const three = task(page, 'Write 3 faith notes in one day');
  if (today < 3) {
    await expect(three.locator('.evb-meter')).toHaveCount(1);
    await expect(three.locator('.evb-meter.is-today')).toHaveText(`Faith notes today${today} of 3`);
    await expect(three.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(today));
  }

  // 5 in one day: today's notes, partly full
  const five = task(page, 'Write 5 faith notes in one day');
  await expect(five.locator('.evb-meter')).toHaveCount(1);
  await expect(five.locator('.evb-meter.is-today')).toHaveText(`Faith notes today${today} of 5`);
  const fill = await five.locator('.evb-bar > span').evaluate((s) => (s as HTMLElement).style.width);
  expect(parseFloat(fill)).toBeCloseTo((100 * today) / 5, 1);

  // 7 a day on 2 days: two bars, today's notes and the days with 7
  const seven = task(page, 'Write 7 faith notes a day on 2 days');
  await expect(seven.locator('.evb-meter')).toHaveCount(2);
  await expect(seven.locator('.evb-meter.is-today')).toHaveText(`Faith notes today${today} of 7`);
  await expect(seven.locator('.evb-meter.is-days')).toHaveText('Days with 7 notes0 of 2');
  await expect(seven.getByRole('progressbar', { name: /Faith notes today/ })).toHaveAttribute('aria-valuenow', String(today));
  await expect(seven.getByRole('progressbar', { name: /Days with 7 notes/ })).toHaveAttribute('aria-valuenow', '0');

  // a login task: one bar, its days
  const login = task(page, 'Log in on 5 days');
  await expect(login.locator('.evb-meter')).toHaveCount(1);
  await expect(login.locator('.evb-meter.is-days')).toHaveText(/^Days logged in\d of 5$/);

  // 7 days and a Sunday Service note: two bars, the days and the Sunday (today is a Saturday)
  const sunday = task(page, SUNDAY_TASK);
  await expect(sunday.locator('.evb-meter')).toHaveCount(2);
  await expect(sunday.locator('.evb-meter.is-days')).toHaveText(/^Days logged in\d of 7$/);
  await expect(sunday.locator('.evb-meter.is-sundays')).toHaveText('Sunday Service note0 of 1');
  await expect(sunday.locator('.evb-item')).toHaveCount(2); // its two covers

  // the panel never scrolls sideways
  expect(await p.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await page.waitForTimeout(300);
  await p.screenshot({ path: `${SHOTS}/1-desktop.png` });
  await seven.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await p.screenshot({ path: `${SHOTS}/1-desktop-two-bars.png` });
});

/**
 * Grace (the admin) with a note on each of the event's first 7 days; the Sunday's has these points.
 * `weeks` 2: the first 14 days, to Monday the 14th, the same points on both Sundays.
 */
async function openAfterSunday(page: Page, sundayPoints: number, weeks = 1) {
  failOnErrors(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await duringTheEvent(page, new Date(MONDAY.getTime() + (weeks - 1) * 7 * 864e5));
  // newest day first: Monday, Sunday, then back to the Tuesday (the event began on one)
  const week = [20, sundayPoints, 20, 20, 20, 20, 20];
  await seed(page, [{ name: 'Grace', streak: 7 * weeks, lastNoteDaysAgo: 0, notePoints: Array(weeks).fill(week).flat() }]);
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await tasksBtn(page).click();
  await expect(tasksPanel(page)).toBeVisible();
}

test('7 days logged in but no faith note on the Sunday: the Sunday Service task isn’t done', async ({ page }) => {
  await openAfterSunday(page, 2); // a quick hello on the Sunday: a day logged in, not a faith note
  const t = task(page, SUNDAY_TASK);
  await expect(t.locator('.evb-meter.is-days')).toHaveText('Days logged in7 of 7');
  await expect(t.locator('.evb-meter.is-sundays')).toHaveText('Sunday Service note0 of 1');
  await expect(t.getByRole('progressbar', { name: /: Sunday Service note$/ })).toHaveAttribute('aria-valuenow', '0');
  await expect(t).not.toHaveClass(/is-ready/);
  await expect(t.getByRole('button', { name: /^Claim/ })).toHaveCount(0);
  await t.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await tasksPanel(page).screenshot({ path: `${SHOTS}/3-sunday-not-yet.png` });
});

test('7 days logged in and a faith note on the Sunday: Claim wins David and Jesus; the second round is half done, with nothing to claim', async ({ page }) => {
  await openAfterSunday(page, 20);
  const t = task(page, SUNDAY_TASK);
  await expect(t).toHaveClass(/is-ready/);
  await t.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await tasksPanel(page).screenshot({ path: `${SHOTS}/4-sunday-ready.png` });
  await t.getByRole('button', { name: `Claim: ${SUNDAY_TASK}` }).click();
  const status = tasksPanel(page).getByRole('status');
  await expect(status).toContainText('David and Goliath and Jesus and the candy canes: yours now.');
  await expect(t).toHaveClass(/is-claimed/);

  // the northern lights and the Holy Bible ask for the same again
  const second = task(page, SECOND_ROUND);
  await expect(second.locator('.evb-item')).toHaveCount(2);
  await expect(second.locator('.evb-meter.is-days')).toHaveText('Days logged in7 of 14');
  await expect(second.locator('.evb-meter.is-sundays')).toHaveText('Sunday Service notes1 of 2');
  await expect(second).not.toHaveClass(/is-ready|is-claimed/);
  await expect(second.getByRole('button', { name: /^Claim/ })).toHaveCount(0);
  await second.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await tasksPanel(page).screenshot({ path: `${SHOTS}/5-second-round.png` });
});

test('the second round: 14 days logged in and a faith note on 2 Sundays wins the northern lights and the Holy Bible', async ({ page }) => {
  await openAfterSunday(page, 20, 2);
  const t = task(page, SECOND_ROUND);
  await expect(t).toHaveClass(/is-ready/);
  await t.getByRole('button', { name: `Claim: ${SECOND_ROUND}` }).click();
  await expect(tasksPanel(page).getByRole('status')).toContainText('Northern lights and Holy Bible: yours now.');
  await expect(t).toHaveClass(/is-claimed/);
  await expect(task(page, SUNDAY_TASK)).toHaveClass(/is-ready/); // the first round's two wait for their own Claim
});

test('on a phone, the bars fit and the panel doesn’t scroll sideways', async ({ page }) => {
  await open(page, 390);
  const p = tasksPanel(page);
  await expect(task(page, 'Write 7 faith notes a day on 2 days').locator('.evb-meter')).toHaveCount(2);
  expect(await p.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await page.waitForTimeout(300);
  await p.screenshot({ path: `${SHOTS}/2-phone.png` });
});
