// Pictures of Starlight, and of Christmas lights, the hanging star and lanterns lighting the tree
// at night (it only takes pictures, not part of the test suite); run it with a config that matches
// *.shots.ts. The pictures go to e2e/screenshots/starlight-*.png and e2e/screenshots/night-*.png.
import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { duringTheEvent } from './event';

/** Christmas lights up on the first account's tree (as Menu → Decorations would leave them). */
const hangLights = (page: Page, style: 'string' | 'sticks', effect = 'breathe') =>
  page.addInitScript(
    ([style, effect]) =>
      localStorage.setItem('rooted.lights.v1.e2e-user-0', JSON.stringify({ on: true, style, effect, colors: ['#ff3b30', '#ffcc00', '#34c759', '#0a84ff'] })),
    [style, effect],
  );

for (const [name, size, tree] of [
  ['desktop', { width: 1280, height: 800 }, 'oak'],
  ['phone', { width: 390, height: 844 }, 'sakura'],
  ['pine', { width: 1280, height: 800 }, 'pine'],
] as const) {
  test(`starlight ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0, tree }]);
    await page.goto(`/?hour=14&star=now&tree=${tree}`);
    await expect(page.locator('.starb-btn.is-shining')).toBeVisible();
    await page.waitForTimeout(4500);
    await page.locator('.hero').screenshot({ path: `e2e/screenshots/starlight-${name}.png` });
  });
}

for (const [name, style, tree, effect, still] of [
  ['string', 'string', 'oak', 'breathe', false],
  ['pine', 'string', 'pine', 'breathe', false],
  ['sticks', 'sticks', 'oak', 'breathe', true],
  ['sticks-fade', 'sticks', 'oak', 'fade', false],
  ['sticks-willow', 'sticks', 'willow', 'blink', true],
  ['sticks-pine', 'sticks', 'pine', 'fade', false],
] as const) {
  test(`christmas lights at night: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    if (still) await page.emulateMedia({ reducedMotion: 'reduce' }); // shining steadily
    await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0, tree }]);
    await hangLights(page, style, effect);
    await page.goto(`/?hour=21&tree=${tree}`);
    await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
    await page.waitForTimeout(3000);
    await page.locator('.hero').screenshot({ path: `e2e/screenshots/night-lights-${name}.png` });
  });
}

/** A hanging decoration on the first account's tree (as Menu → Decorations would leave it). */
const hangOrnament = (page: Page, kind: 'star' | 'lanterns') =>
  page.addInitScript(
    (kind) =>
      localStorage.setItem(
        'rooted.decor.v1.e2e-user-0',
        JSON.stringify({ star: kind === 'star', canes: false, lanterns: kind === 'lanterns', snowman: false, gifts: false, snowfield: false }),
      ),
    kind,
  );

for (const [kind, tree] of [
  ['star', 'oak'],
  ['lanterns', 'oak'],
  ['star', 'pine'],
  ['lanterns', 'sakura'],
] as const) {
  test(`${kind} decoration at night on a ${tree}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0, tree }]);
    await hangOrnament(page, kind);
    await page.goto(`/?hour=21&tree=${tree}`);
    await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
    await page.waitForTimeout(3000);
    await page.locator('.hero').screenshot({ path: `e2e/screenshots/night-${kind}-${tree}.png` });
  });
}

test('starlight with christmas lights', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await hangLights(page, 'string');
  await page.goto('/?hour=14&star=now');
  await expect(page.locator('.starb-btn.is-shining')).toBeVisible();
  await page.waitForTimeout(4500);
  await page.locator('.hero').screenshot({ path: 'e2e/screenshots/starlight-lights.png' });
});

test('starlight waiting, phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date(Date.UTC(2026, 11, 1, 0, 30)) }); // 40 minutes before the next star
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=14&star=clock');
  await expect(page.locator('.starb-btn')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.locator('.hero').screenshot({ path: 'e2e/screenshots/starlight-waiting-phone.png' });
});

// ---------- the pictures in Starlight's update notice (copies live in src/assets/updates/) ----------

const UPDATE = 'e2e/screenshots/starlight-update';

test.describe('update pictures', () => {
  test.beforeEach(({ page }) => duringTheEvent(page)); // the Christmas look: snow and the garland

  for (const [name, tree] of [
    ['starlight-tree', 'oak'],
    ['starlight-sky', 'pine'],
  ] as const)
    test(name, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0, tree }]);
      await page.goto(`/?hour=14&star=now&tree=${tree}`);
      await expect(page.locator('.starb-btn.is-shining')).toBeVisible();
      await page.waitForTimeout(4500);
      await page.getByRole('region', { name: 'Your tree' }).screenshot({ path: `${UPDATE}/${name}.png` });
    });

  test('starlight-note', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
    await page.goto('/?hour=14&star=now');
    const composer = page.locator('form.composer');
    await composer.getByLabel('Subject').fill('Sunday service');
    await composer.getByLabel('Note').fill('We prayed and read the Bible together at church, and I thanked God for my family.');
    await expect(composer.locator('.star-tag')).toBeVisible();
    await page.waitForTimeout(800);
    await composer.screenshot({ path: `${UPDATE}/starlight-note.png` });
  });

  for (const [name, tree, lights, ornament] of [
    ['xmas-night-sticks', 'oak', 'sticks', null],
    ['xmas-night-star', 'pine', null, 'star'],
    ['xmas-night-lanterns', 'sakura', null, 'lanterns'],
  ] as const)
    test(name, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      if (lights) await page.emulateMedia({ reducedMotion: 'reduce' }); // every stick shining
      await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0, tree }]);
      if (lights) await hangLights(page, lights);
      if (ornament) await hangOrnament(page, ornament);
      await page.goto(`/?hour=21&tree=${tree}`);
      await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
      await page.waitForTimeout(3000);
      await page.getByRole('region', { name: 'Your tree' }).screenshot({ path: `${UPDATE}/${name}.png` });
    });

  // not for the notice: the notice itself, and Starlight's section in the Christmas event, to look at
  test('the update notice', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
    await page.addInitScript(() => {
      const db = JSON.parse(localStorage.getItem('rooted.v2')!);
      db.released = ['christmas_event', 'starlight'];
      localStorage.setItem('rooted.v2', JSON.stringify(db));
      localStorage.setItem('rooted.christmasReveal.e2e-user-0', '2026-christmas-reveal');
    });
    await page.goto('/?hour=12');
    const notice = page.getByRole('dialog', { name: 'What’s new in Rooted' });
    await expect(notice.locator('.scroll-update-title').first()).toHaveText('Starlight: a Christmas star over your tree');
    await page.waitForTimeout(2000); // it unrolls, and the pictures load
    await notice.screenshot({ path: `${UPDATE}/notice-top.png` });
    await notice.getByRole('heading', { name: 'Your decorations light up the night' }).scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await notice.screenshot({ path: `${UPDATE}/notice-decorations.png` });
  });

  // not for the notice: Starlight's section in the Christmas event, to look at
  test('starlight in the christmas event', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
    await page.goto('/?hour=14&star=now');
    await page.getByRole('button', { name: 'All Christmas items and tasks' }).click();
    const section = page.getByRole('region', { name: 'Starlight' });
    await expect(section).toBeVisible();
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await section.screenshot({ path: `${UPDATE}/event-section.png` });
  });
});

// ---------- on phones: the corner button, its panel, its section in the event, its notice ----------

const PHONE = 'e2e/screenshots/starlight-phone';

test.describe('phones', () => {
  test.beforeEach(({ page }) => duringTheEvent(page));
  for (const [name, size] of [
    ['390', { width: 390, height: 844 }],
    ['360', { width: 360, height: 740 }],
    ['375', { width: 375, height: 667 }],
    ['320', { width: 320, height: 568 }],
  ] as const) {
    for (const shining of [false, true])
      test(`${name}: corner and panel, ${shining ? 'shining' : 'waiting'}`, async ({ browser }) => {
        const page = await browser.newPage({ viewport: size, isMobile: true, hasTouch: true });
        await page.clock.setFixedTime(shining ? new Date(2026, 11, 5, 12, 0) : new Date(Date.UTC(2026, 11, 1, 0, 30)));
        await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
        await page.goto(`/?hour=14&star=${shining ? 'now' : 'clock'}`);
        const btn = page.getByRole('button', { name: /^Starlight: / });
        await expect(btn).toBeVisible();
        await page.waitForTimeout(1200);
        await page.screenshot({ path: `${PHONE}/${name}-${shining ? 'shining' : 'waiting'}-corner.png` });
        await btn.click();
        await expect(page.getByRole('dialog', { name: 'Starlight' })).toBeVisible();
        await page.waitForTimeout(500);
        await page.screenshot({ path: `${PHONE}/${name}-${shining ? 'shining' : 'waiting'}-panel.png` });
        await page.close();
      });

    test(`${name}: event section and update notice`, async ({ browser }) => {
      const page = await browser.newPage({ viewport: size, isMobile: true, hasTouch: true });
      await page.clock.setFixedTime(new Date(2026, 11, 5, 12, 0));
      await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
      await page.goto('/?hour=14&star=now');
      await page.getByRole('button', { name: 'All Christmas items and tasks' }).click();
      const section = page.getByRole('region', { name: 'Starlight' });
      await section.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${PHONE}/${name}-event-section.png` });
      await page.keyboard.press('Escape');
      await page.evaluate(() => {
        const db = JSON.parse(localStorage.getItem('rooted.v2')!);
        db.released = ['starlight'];
        localStorage.setItem('rooted.v2', JSON.stringify(db));
        localStorage.removeItem('rooted.updatesSeen');
      });
      await page.reload();
      const notice = page.getByRole('dialog', { name: 'What’s new in Rooted' });
      await expect(notice).toBeVisible();
      await page.waitForTimeout(1800);
      await page.screenshot({ path: `${PHONE}/${name}-notice.png` });
      await page.close();
    });
  }
});

