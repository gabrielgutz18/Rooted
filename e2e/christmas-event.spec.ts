// The Christmas event (src/lib/event.ts, src/components/ChristmasEvent.tsx): members win the
// Christmas items by tasks (log in on a few days, or write many faith notes a day). The admin
// tries it out from Menu → More → Christmas event, where the "Release everything" button gives
// every member the event, the decorations, the covers and the update notice at once (it asks
// first). Once it's out, it replaces the teaser and opens by itself once for each member, then
// the update notice about it. A member has an item once it's released AND they've won it AND
// claimed it (the red dot on the tasks button beside the greeting, then Claim).

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { duringTheEvent, faithNotes } from './event';
import { UPDATES_READ } from './storage';

const SHOTS = 'e2e/screenshots/christmas-event';
test.describe.configure({ timeout: 120_000 });

const side = (page: Page) => page.locator('#side-menu');
const nav = (page: Page) => side(page).getByRole('navigation');
const board = (page: Page) => page.getByRole('dialog', { name: 'Christmas has come to Rooted' });
const adminBox = (page: Page) => board(page).getByRole('region', { name: /Release the Christmas event/ });

function failOnErrors(page: Page) {
  page.on('pageerror', (err) => {
    throw err;
  });
}

async function openMore(page: Page) {
  const more = nav(page).getByRole('button', { name: /^More/ });
  if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click();
}

async function openEvent(page: Page) {
  await openMore(page);
  await page.getByRole('button', { name: 'Christmas event' }).click();
  await expect(board(page)).toBeVisible();
}

/** Trial mode keeps every account in this browser: switch to another one, as if they signed in. */
async function signInAs(page: Page, id: string) {
  await page.evaluate((who) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.session = who;
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  }, id);
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
}

test('the admin tries the event out; nothing is released until they say so', async ({ page }) => {
  failOnErrors(page);
  await duringTheEvent(page); // before seed(), so its notes fall in December
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }, // the admin, signed in
    { name: 'Joy', streak: 1, lastNoteDaysAgo: 0, session: false },
  ]);
  await page.goto('/?hour=21');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  // nothing opens by itself: it isn't out
  await page.waitForTimeout(800);
  await expect(board(page)).toHaveCount(0);

  await openEvent(page);
  const ev = board(page);
  await expect(ev.getByText('Testing · only you can see this')).toBeVisible();
  await expect(adminBox(page).getByRole('status')).toHaveText(/^Not released/);
  // every task, easiest first, each with the items it wins
  await expect(ev.locator('.xev-task')).toHaveCount(11);
  await expect(ev.locator('.xev-task-name').first()).toHaveText('Log in on 1 day');
  await expect(ev.locator('.xev-task-name').nth(9)).toHaveText('Log in on 7 days and write 1 Sunday Service note');
  await expect(ev.locator('.xev-task').nth(9).locator('.xev-item-name')).toHaveText(['David and Goliath', 'Jesus and the candy canes']);
  // and its second round
  await expect(ev.locator('.xev-task-name').last()).toHaveText('Log in on 14 days and write 2 Sunday Service notes');
  await expect(ev.locator('.xev-task').last()).toContainText('Northern lights');
  await expect(ev.locator('.xev-task').last()).toContainText('Holy Bible');
  await expect(ev.locator('.xev-item')).toHaveCount(18);
  await expect(ev.locator('.xev-task').first()).toContainText('Snowy plain');
  // Grace's notes on 3 days of the event count as 3 days logged in
  await expect(ev.locator('.xev-tally')).toContainText('Days you’ve logged in: 3');
  await expect(ev.locator('.xev-task', { hasText: 'Log in on 1 day' })).toHaveClass(/is-done/);
  await expect(ev.locator('.xev-task', { hasText: 'Log in on 5 days' }).locator('.xev-task-state')).toHaveText('3 of 5 days');
  await expect(ev.locator('.xev-task', { hasText: 'Log in on 5 days' }).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '3');

  // the button asks first; Cancel leaves everything as it was
  await adminBox(page).getByRole('button', { name: 'Release everything…' }).click();
  await expect(adminBox(page)).toContainText('This gives every member, at once');
  await page.waitForTimeout(1500);
  await ev.screenshot({ path: `${SHOTS}/1-admin-asks.png` });
  await adminBox(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(adminBox(page).getByRole('status')).toHaveText(/^Not released/);
  await page.keyboard.press('Escape');
  await expect(board(page)).toHaveCount(0);

  // Joy, a member, still has only the teaser (and no buttons beside the greeting)
  await signInAs(page, 'e2e-user-1');
  await page.waitForTimeout(800);
  await expect(board(page)).toHaveCount(0);
  await expect(page.locator('.evb')).toHaveCount(0);
  await openMore(page);
  await expect(page.getByRole('button', { name: 'Christmas special' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Christmas event' })).toHaveCount(0);
});

test('released: each member sees the event once, then its update; items come by their tasks; taken back, it all goes', async ({ page }) => {
  failOnErrors(page);
  await duringTheEvent(page); // before seed(), so its notes fall in December
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }, // the admin, signed in
    { name: 'Joy', streak: 2, lastNoteDaysAgo: 0, session: false },
    { name: 'Ben', streak: 1, lastNoteDaysAgo: 0, session: false },
  ]);
  await faithNotes(page, 1, 2); // Joy: 3 faith notes today
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();

  await openEvent(page);
  await adminBox(page).getByRole('button', { name: 'Release everything…' }).click();
  await adminBox(page).getByRole('button', { name: 'Release to everyone' }).click();
  await expect(adminBox(page).getByRole('status')).toHaveText(/^Released to everyone/);
  await expect(board(page).getByText('Testing · only you can see this')).toHaveCount(0);
  await expect(adminBox(page).getByRole('button', { name: 'Take everything back…' })).toBeVisible();
  await page.keyboard.press('Escape');
  // the admin is shown the new updates too, at the newest one released with the event
  const updates = page.getByRole('dialog', { name: 'What’s new in Rooted' });
  const titles = updates.locator('.scroll-update-title');
  await expect(updates).toBeVisible();
  await expect(titles.filter({ hasText: 'The Christmas event goes on' })).toBeInViewport();
  await expect(titles.filter({ hasText: 'Starlight: a big star over your tree' })).toBeVisible();
  await expect(titles.filter({ hasText: 'Christmas in Rooted' })).toBeVisible();
  await page.keyboard.press('Escape');

  // Joy, on her own phone (where the newest update she's read is the one before): the event opens
  // by itself (no admin button, no "testing"), with her progress
  await page.evaluate((id) => localStorage.setItem('rooted.updatesSeen', id), UPDATES_READ);
  await signInAs(page, 'e2e-user-1');
  const ev = board(page);
  await expect(ev).toBeVisible();
  await expect(ev.getByRole('region', { name: /Release/ })).toHaveCount(0);
  await expect(ev.getByText('Testing · only you can see this')).toHaveCount(0);
  await expect(ev.locator('.xev-tally')).toContainText('Days you’ve logged in: 2');
  await expect(ev.locator('.xev-tally')).toContainText('Faith notes today: 3');
  await expect(ev.locator('.xev-task', { hasText: 'Log in on 2 days' })).toHaveClass(/is-done/);
  await expect(ev.locator('.xev-task', { hasText: 'Write 3 faith notes in one day' })).toHaveClass(/is-done/);
  // done, but nothing is hers until she claims it
  await expect(ev.locator('.xev-task', { hasText: 'Log in on 2 days' }).locator('.xev-task-state')).toHaveText('Done · ready to claim');
  await expect(ev.getByRole('button', { name: 'Claim: Log in on 2 days' })).toBeVisible();
  await expect(ev.locator('.xev-task', { hasText: 'Write 5 faith notes in one day' }).locator('.xev-today')).toHaveText('Today: 3 of 5 notes');
  await page.waitForTimeout(1800); // the items light up
  await ev.screenshot({ path: `${SHOTS}/2-member-revealed.png` });
  await ev.getByRole('button', { name: 'Close' }).first().click();
  // then the updates about it
  await expect(updates).toBeVisible();
  await expect(titles.filter({ hasText: 'The Christmas event goes on' })).toBeInViewport();
  await expect(titles.filter({ hasText: 'Starlight: a big star over your tree' })).toBeVisible();
  await expect(titles.filter({ hasText: 'Christmas in Rooted' })).toBeVisible();
  await page.keyboard.press('Escape');

  // once only: not again after a reload, and the menu has the event in place of the teaser
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.waitForTimeout(800);
  await expect(board(page)).toHaveCount(0);
  await expect(updates).toHaveCount(0);
  await openMore(page);
  await expect(page.getByRole('button', { name: 'Christmas special' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Christmas event' })).toBeVisible();

  // nothing claimed yet: Decorations and Profile customization aren't "Soon" any more, and
  // Decorations takes her to the event, where they're won
  await expect(nav(page).locator('.soon-tag')).toHaveCount(0);
  const decoLink = nav(page).getByRole('button', { name: /^Decorations/ });
  await expect(decoLink.locator('.soon-new')).toHaveText('New');
  await decoLink.click();
  await expect(board(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(board(page)).toHaveCount(0);

  // her 3 finished tasks wait for her: a red dot on the tasks button beside the greeting
  const tasksBtn = page.getByRole('button', { name: /^Your Christmas tasks/ });
  await expect(tasksBtn).toHaveAccessibleName('Your Christmas tasks: 3 ready to claim');
  await expect(page.locator('.evb-dot')).toHaveText('3');
  await tasksBtn.click();
  const tasks = page.getByRole('dialog', { name: 'Your Christmas tasks' });
  await tasks.getByRole('button', { name: 'Claim: Log in on 1 day' }).click();
  await expect(tasks.getByRole('status')).toContainText('Snowy plain and Christmas balls: yours now.');
  await expect(page.locator('.evb-dot')).toHaveText('2');
  await tasks.getByRole('button', { name: 'Claim: Log in on 2 days' }).click();
  await tasks.getByRole('button', { name: 'Claim: Write 3 faith notes in one day' }).click();
  await expect(page.locator('.evb-dot')).toHaveCount(0);
  await expect(tasksBtn).toHaveAccessibleName('Your Christmas tasks');
  await expect(tasks.locator('.evb-task.is-claimed')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(tasks).toHaveCount(0);

  // her decorations: the ones she has claimed (balls, candy canes, the snowman, the snowy plain), not
  // the lights
  await decoLink.click();
  const decor = page.getByRole('region', { name: 'Decorations' });
  await expect(decor.getByRole('tab')).toHaveCount(4);
  await expect(decor.getByRole('tab', { name: /^Snowman/ })).toBeVisible();
  await expect(decor.getByRole('tab', { name: /^Snowy plain/ })).toBeVisible();
  await expect(decor.getByRole('tab', { name: /^Christmas lights/ })).toHaveCount(0);
  await decor.getByRole('button', { name: /Back/ }).click();

  // her covers: Gifts is hers; the rest are locked, each with its task
  await nav(page).getByRole('button', { name: /^Profile customization/ }).click();
  const custom = page.getByRole('region', { name: 'Profile customization' });
  await expect(custom.getByRole('radio', { name: /^Gifts/ })).toBeEnabled();
  await expect(custom.getByRole('radio', { name: /^David and Goliath/ })).toBeDisabled();
  await expect(custom.locator('.custom-tile', { hasText: 'David and Goliath' }).locator('.custom-task')).toHaveText(
    /^Locked: Log in on 7 days and write 1 Sunday Service note · \d of 7 days$/,
  );
  await expect(custom.locator('.custom-tile', { hasText: 'Jesus and the candy canes' }).locator('.custom-task')).toHaveText(
    /^Locked: Log in on 7 days and write 1 Sunday Service note · \d of 7 days$/,
  );
  for (const name of ['Northern lights', 'Holy Bible'])
    await expect(custom.locator('.custom-tile', { hasText: name }).locator('.custom-task')).toHaveText(
      /^Locked: Log in on 14 days and write 2 Sunday Service notes · \d of 14 days$/,
    );
  await expect(custom.locator('.custom-tile.is-locked')).toHaveCount(9);
  await custom.locator('.custom-tile', { hasText: 'Gifts' }).click();
  await expect(custom.locator('.cover-card canvas')).toHaveAttribute('data-cover', 'gifts');
  await page.waitForTimeout(800);
  await side(page).screenshot({ path: `${SHOTS}/3-member-covers.png` });

  // Ben signs in for the first time since: the event opens by itself for him too (it's once per
  // member; the update notice is once per phone, and this one has shown it)
  await signInAs(page, 'e2e-user-2');
  await expect(board(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(board(page)).toHaveCount(0);

  // the admin takes it all back: Joy is back to the teaser, and her decorations are gone
  await signInAs(page, 'e2e-user-0');
  await openEvent(page);
  await adminBox(page).getByRole('button', { name: 'Take everything back…' }).click();
  await adminBox(page).getByRole('button', { name: 'Take it all back' }).click();
  await expect(adminBox(page).getByRole('status')).toHaveText(/^Not released/);
  await signInAs(page, 'e2e-user-1');
  await page.waitForTimeout(800);
  await expect(board(page)).toHaveCount(0);
  await expect(page.locator('.evb')).toHaveCount(0);
  await openMore(page);
  await expect(page.getByRole('button', { name: 'Christmas special' })).toBeVisible();
  await nav(page).getByRole('button', { name: /^Decorations/ }).click();
  await expect(page.getByRole('button', { name: 'Christmas decorations' })).toHaveCount(0);
});

test('in Tagalog, on a phone', async ({ page }) => {
  failOnErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
  await duringTheEvent(page);
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=12');
  await page.locator('.menu-btn').click();
  await expect(side(page)).toHaveClass(/is-open/);
  await nav(page).getByRole('button', { name: /^Iba pa/ }).click();
  await page.getByRole('button', { name: 'Pamaskong event' }).click();
  const ev = page.getByRole('dialog', { name: 'Dumating na ang Pasko sa Rooted' });
  await expect(ev).toBeVisible();
  await expect(ev.getByRole('button', { name: 'Ilabas lahat…' })).toBeVisible();
  await expect(ev.locator('.xev-task-name').first()).toHaveText('Mag-log in sa 1 araw');
  await expect(ev.locator('.xev-task', { hasText: 'Mag-log in sa 5 araw' }).locator('.xev-task-state')).toHaveText('3 sa 5 araw');
  // nothing wider than the phone
  const width = await ev.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(width).toBeLessThanOrEqual(0);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/4-phone-tagalog.png` });
});
