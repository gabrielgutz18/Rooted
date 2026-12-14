// Contact the developer (src/components/Support.tsx), in trial mode: a member writes, the admin
// sees it waiting in Admin · messages, replies, and the member reads the reply.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

/** Trial mode keeps everyone in this browser: sign in as someone else by changing the session. */
async function signInAs(page: Page, id: string) {
  await page.evaluate((who) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.session = who;
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  }, id);
  await page.reload();
}
/** A menu item in the More folder (which stays open once opened, even after a reload). */
async function openItem(page: Page, name: RegExp) {
  const item = page.getByRole('button', { name });
  if (!(await item.isVisible())) await page.getByRole('button', { name: 'More' }).click();
  await item.click();
}
const ADMIN = 'e2e-user-0';
const MEMBER = 'e2e-user-1';

test('a member messages the developer; the admin reads it and replies; the member reads the reply', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, [
    { name: 'Grace', streak: 2, lastNoteDaysAgo: 1, session: false },
    { name: 'Juan', streak: 2, lastNoteDaysAgo: 1 },
  ]);
  await page.goto('/');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();

  // the member writes
  await openItem(page, /^Contact developer/);
  const chat = page.locator('section.support');
  await expect(chat.getByRole('heading', { name: 'Contact developer' })).toBeVisible();
  await expect(chat.getByText('No messages yet.')).toBeVisible();
  await chat.getByPlaceholder('Write a message…').fill('I lost my recovery key, can you help?');
  await chat.getByRole('button', { name: 'Send' }).click();
  await expect(chat.locator('.chat-msg.is-mine')).toContainText('I lost my recovery key, can you help?');
  await expect(chat.getByPlaceholder('Write a message…')).toHaveValue('');

  // the admin sees one waiting, and nothing else in the menu says "Contact developer"
  await signInAs(page, ADMIN);
  await expect(page.getByRole('button', { name: /^Contact developer/ })).toHaveCount(0);
  await openItem(page, /^Admin · messages/);
  await expect(page.getByRole('button', { name: /^Admin · messages\s*1$/ })).toBeVisible();
  const inbox = page.locator('section.support');
  await expect(inbox.getByText('Pick a conversation.')).toBeVisible();
  await inbox.getByRole('button', { name: /Juan/ }).click();
  await expect(inbox.locator('.chat-msg')).toContainText('I lost my recovery key, can you help?');
  // opening it marks it read
  await expect(page.getByRole('button', { name: /^Admin · messages$/ })).toBeVisible();
  await inbox.getByPlaceholder('Reply to Juan…').fill('Yes, I sent it. Check your unlock screen.');
  await inbox.getByRole('button', { name: 'Send' }).click();
  await expect(inbox.locator('.chat-msg.is-mine')).toContainText('Yes, I sent it.');

  // the member has one reply waiting, and reads it
  await signInAs(page, MEMBER);
  await expect(page.getByRole('button', { name: /^Contact developer\s*1$/ })).toBeAttached();
  await openItem(page, /^Contact developer/);
  await expect(chat.locator('.chat-msg:not(.is-mine)')).toContainText('Yes, I sent it. Check your unlock screen.');
  await expect(chat.locator('.chat-msg:not(.is-mine) .chat-who')).toContainText('Developer');
  await expect(page.getByRole('button', { name: /^Contact developer$/ })).toBeVisible();
});

test('an empty message is not sent', async ({ page }) => {
  await seed(page, [
    { name: 'Grace', streak: 2, lastNoteDaysAgo: 1, session: false },
    { name: 'Juan', streak: 2, lastNoteDaysAgo: 1 },
  ]);
  await page.goto('/');
  await openItem(page, /^Contact developer/);
  const chat = page.locator('section.support');
  await chat.getByPlaceholder('Write a message…').fill('   ');
  await expect(chat.getByRole('button', { name: 'Send' })).toBeDisabled();
});
