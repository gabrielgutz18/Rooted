// One interface, two homes for the data:
//  - cloud: Supabase (accounts, sync, friends on any device)
//  - local: this browser only (works with zero setup, good for trying things out)

import type { PostgrestError } from '@supabase/supabase-js';
import { storedUser, supabase } from './supabase';
import { dayKey, dayStats, type DayStat } from './growth';
import { dayOf as localDay } from './streak';
import { POURS_A_DAY, POUR_DAYS, TREE_SHOWS, type PourResult, type Refused, type WaterState } from './watering';
import * as vault from './vault';
import { isAvatarValue } from './avatars';
import { isCoverId } from './covers';
import { emptyDesk, readDesk, type Desk } from './folders';
import { isOffline, withTimeout } from './outbox';
import { BAD_USERNAME, USERNAME_DOMAIN, isValidUsername, loginEmail, normalizeUsername, usernameEmail } from './username';
import { BAD_NAME, cleanName } from './names';
import { BAD_CHURCH, cleanChurch } from './church';
import { isRelease, type Release } from './releases';
import type { BlockedWord } from './profanity';
import { FILE_WORDS } from './blocked-words-file';
import { TASKS, daysFrom, dayOf, eventOn, isEventItem, noProgress, wonBy, type EventDay, type EventProgress, type EventTask } from './event';

export interface Profile {
  id: string;
  display_name: string;
  is_admin: boolean;
  points: number;
  entry_count: number;
  last_entry_at: string | null;
  created_at: string;
  tree?: string | null; // which kind of tree they grow; null until they choose
  /** What they sign in with. null: an older account that hasn't picked one yet (or the admin). */
  username?: string | null;
  /** Their profile icon (src/lib/avatars.ts); null until they choose, undefined before that update. */
  avatar?: string | null;
  /** Their profile cover (src/lib/covers.ts); null for none, undefined before that update. */
  cover?: string | null;
  /** What's showing on their tree, for friends who visit (src/lib/shared-decor.ts); null for nothing, undefined before that update. */
  decor?: unknown;
  /** The church they go to (src/lib/church.ts); null for none, undefined before that update. */
  church?: string | null;
}

export interface AdminUser extends Profile {
  /** The admin's sign-in email, or the email a member used before picking a username. */
  email: string | null;
}

export interface Entry {
  id: string;
  subject: string;
  note: string;
  points: number;
  tags: string[];
  created_at: string; // set automatically when saved
  pending?: boolean; // written offline, still waiting on this device to upload
  locked?: boolean; // locked with a note key this account no longer has: can't be opened
}

/**
 * Whether this device can read your notes. Notes are encrypted in the browser, so a new
 * device (or one that was signed out) needs the password once to unlock them.
 */
export type NoteLock =
  | { open: true; recoveryKey: string | null } // recoveryKey: just made, show it once
  | { open: false; hasKey: boolean | null; problem: string | null }; // hasKey null: couldn't check (offline)

export type EntryInput = Pick<Entry, 'subject' | 'note' | 'points' | 'tags'>;

/**
 * The one note someone pinned to their profile to share it. Every signed-in member can read it
 * (it shows under their tree), so it is a readable copy: the note in their diary stays locked.
 * Its points and date always come from the note itself.
 */
export interface SharedNote {
  entry_id: string;
  subject: string;
  note: string;
  tags: string[];
  points: number;
  written_at: string; // when the note was written
  shared_at: string; // when it was pinned
}

/** What editing a note can change. Its date and the growth it earned stay as they were. */
export type EntryEdit = Pick<Entry, 'subject' | 'note' | 'tags'>;

/**
 * The id a note was given on the device (so uploading it twice saves it once) and, for
 * notes written offline, when it was written. Without created_at the server's clock is used.
 */
export interface KeepAs {
  id: string;
  created_at?: string;
}

/** Someone tried to save a note with blocked words (src/lib/profanity.ts). Only the admin sees these. */
export interface WordReport {
  id: string;
  user_id: string;
  display_name: string;
  username: string | null;
  subject: string;
  note: string;
  words: string[];
  status: 'open' | 'banned' | 'dismissed';
  created_at: string;
  /** banned right now */
  banned: boolean;
}

/** A banned member asking the admin to look again. */
export interface BanAppeal {
  id: string;
  user_id: string;
  display_name: string;
  username: string | null;
  message: string;
  words: string[];
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
  decided_at: string | null;
  /** still banned right now */
  banned: boolean;
}

/** Your own ban: the words it was for, and your latest appeal since. */
export interface MyBan {
  words: string[];
  banned_at: string;
  appeal: Pick<BanAppeal, 'message' | 'status' | 'created_at' | 'decided_at'> | null;
  /** how many more appeals this ban takes */
  appealsLeft: number;
}

/** A member asking the admin to send their recovery key back (20261214000000_recovery_backup_and_support.sql). */
export interface RecoveryRequest {
  id: string;
  user_id: string;
  status: 'pending' | 'sent' | 'declined';
  created_at: string;
  decided_at: string | null;
  /** for the admin's list */
  display_name?: string;
  username?: string | null;
}

/** One message in a member's conversation with the admin ("Contact developer"). */
export interface SupportMessage {
  id: string;
  /** whose conversation it is (also on the admin's replies) */
  member_id: string;
  from_admin: boolean;
  body: string;
  created_at: string;
  read_at: string | null;
}

/** For the admin's inbox: one member's conversation. */
export interface SupportThread {
  member_id: string;
  display_name: string;
  username: string | null;
  last: SupportMessage;
  /** messages from the member the admin hasn't read */
  unread: number;
}

export const NEEDS_SUPPORT =
  'Recovery requests and messages need the latest database update (supabase/migrations/20261214000000_recovery_backup_and_support.sql). Run it in the SQL Editor.';
const SUPPORT_LIMIT = 2000;
export const BAD_MESSAGE = 'Write a message, up to 2000 characters.';

/** Appeals one ban takes (the database holds the same number: 20261202000000_moderation.sql). */
export const APPEALS_PER_BAN = 3;

export interface Backend {
  mode: 'cloud' | 'local';
  getUserId(): Promise<string | null>;
  onAuth(cb: (userId: string | null) => void): () => void;
  /** Returns needsConfirm=true when Supabase is still set to require email confirmation. */
  signUp(a: { username: string; password: string }): Promise<{ needsConfirm: boolean }>;
  /** `login` is a username, or an email (the admin, and members who haven't picked a username yet). */
  signIn(a: { login: string; password: string }): Promise<void>;
  signOut(): Promise<void>;
  /** An older email account picks its username; from then on it signs in with that. */
  chooseUsername(username: string): Promise<void>;
  /**
   * Swap your username for another, like a handle: the new one signs in from now on and the
   * old one is free for anyone. A display name that was just the old username follows it.
   */
  changeUsername(username: string): Promise<{ username: string; display_name: string }>;
  /** Whether a (valid) username is free, someone else's, or already yours. */
  usernameStatus(username: string): Promise<'available' | 'taken' | 'yours'>;
  /** The email this account signs in with, or null when it signs in with a username. Works offline. */
  signInEmail(): Promise<string | null>;
  /** Forgot password: the recovery key sets a new one, signs in and reopens the notes. */
  resetPassword(a: { username: string; recoveryKey: string; password: string }): Promise<void>;
  /** Admin only: gives a member a new random password, returned to pass on to them. */
  adminResetPassword(userId: string): Promise<string>;
  profile(id: string): Promise<Profile>;
  listProfiles(): Promise<Profile[]>;
  setTree(tree: string): Promise<void>;
  /** Your profile icon (one of src/lib/avatars.ts), or null for none. */
  setAvatar(avatar: string | null): Promise<void>;
  /** Your name, the one friends see (src/lib/names.ts); returns it as saved. Sign-in stays the same. */
  setName(name: string): Promise<string>;
  /** The church you go to, which friends see (src/lib/church.ts); returns it as saved, null for none (left empty). */
  setChurch(church: string): Promise<string | null>;
  /** Your profile cover (one of src/lib/covers.ts), or null for none. Throws NEEDS_COVERS before that database update. */
  setCover(cover: string | null): Promise<void>;
  /** What's showing on your tree, for friends who visit (src/lib/shared-decor.ts), or null. Throws NEEDS_DECOR before that database update. */
  setDecor(decor: Record<string, unknown> | null): Promise<void>;
  listEntries(): Promise<Entry[]>;
  addEntry(input: EntryInput, keep?: KeepAs): Promise<Entry>;
  /** Rewrites a saved note's subject, note and tags (locked again with the same key). */
  editEntry(id: string, edit: EntryEdit): Promise<void>;
  removeEntry(id: string): Promise<void>;
  /** Per-day activity for anyone's tree — counts only, never their notes. */
  activity(userId: string): Promise<DayStat[]>;
  /** The note someone pinned to share, or null (also null before that database update). */
  sharedNote(userId: string): Promise<SharedNote | null>;
  /** Pin one of your notes (replacing any pinned before): a readable copy every member can see. */
  shareNote(entry: Entry): Promise<SharedNote>;
  /** Unpin: the readable copy is deleted. The note itself stays. */
  unshareNote(): Promise<void>;
  /** Your note folders, locked like notes. Empty until you make one (and before that database update). */
  desk(): Promise<Desk>;
  /** Saves all your note folders at once, locked like notes. */
  saveDesk(desk: Desk): Promise<void>;
  adminUsers(): Promise<AdminUser[]>;
  /** What the admin has released to everyone (src/lib/releases.ts). None before that database update. */
  released(): Promise<Release[]>;
  /** Your pours left today and how watered a tree is (src/lib/watering.ts); null when you can't water yet. */
  wateringState(tree: string): Promise<WaterState | null>;
  /** One pour on a friend's tree, or why it was refused. */
  water(tree: string): Promise<PourResult>;
  /** Tells the friend you watered them, if they have notifications on (src/lib/push.ts). Best effort. */
  notifyWatered(tree: string): Promise<void>;
  /** Notifications: the key a browser needs, and keeping this device's address. */
  pushKey(): Promise<string>;
  savePush(sub: PushSubscriptionJSON, lang: string): Promise<void>;
  /** Turns notifications off on this device, here and on the server. */
  forgetPush(): Promise<void>;
  /** Admin only: a notification to your own devices. How many got it. */
  testPush(): Promise<number>;
  /** Admin only: releases something being tried out to every member (`on`), or takes it back to the admin only. */
  setReleased(what: Release, on: boolean): Promise<void>;
  /** The Christmas event (src/lib/event.ts): today counts as a day logged in (during the event); returns the progress. Throws NEEDS_EVENT before that database update. */
  checkIn(): Promise<EventProgress>;
  /** The Christmas event's tasks, your days and the items you've claimed. Throws NEEDS_EVENT before that database update. */
  eventProgress(): Promise<EventProgress>;
  /** Claims a finished task's items (the database checks the task first); returns the progress. Throws NEEDS_CLAIMS before that database update. */
  claimTask(task: string): Promise<EventProgress>;
  /** Waits for a sign-in that is still unlocking, then says whether notes can be read here. */
  noteLock(): Promise<NoteLock>;
  /** Unlocks notes with the password (setting up encryption the first time; then a recovery key is returned). */
  unlock(password: string): Promise<{ recoveryKey: string | null }>;
  /** For a forgotten or reset password: unlocks with the recovery key, then locks again with `password`. */
  recover(recoveryKey: string, password: string): Promise<void>;
  /** Lost both password and recovery key: new key from now on; notes so far stay locked for good. */
  startOver(password: string): Promise<{ recoveryKey: string }>;
  /** A new recovery key (the old one stops working). */
  newRecoveryKey(password: string): Promise<string>;
  /** Your latest request for the admin to send your recovery key, or null. */
  myRecoveryRequest(): Promise<RecoveryRequest | null>;
  /** Ask the admin to send your recovery key back (once; asking again while it waits does nothing). */
  requestRecoveryKey(): Promise<void>;
  /** The recovery key the admin sent you, waiting to be used, or null. */
  deliveredRecoveryKey(): Promise<string | null>;
  /** Admin only: which members have a kept recovery key (ids, never the keys). */
  adminRecoveryBackups(): Promise<string[]>;
  /** Admin only: members' requests, waiting ones first. */
  adminRecoveryRequests(): Promise<RecoveryRequest[]>;
  /** Admin only: hands a member their kept key, readable only by them (it never reaches this screen). */
  adminSendRecoveryKey(userId: string): Promise<void>;
  adminDeclineRecovery(requestId: string): Promise<void>;
  /** Your conversation with the admin, oldest first; the admin passes whose. */
  supportMessages(memberId?: string): Promise<SupportMessage[]>;
  /** Writes to the admin; the admin passes whose conversation to reply in. */
  sendSupportMessage(body: string, memberId?: string): Promise<SupportMessage>;
  /** Admin only: every member's conversation, newest first. */
  supportThreads(): Promise<SupportThread[]>;
  /** Marks the other side's messages read (the admin passes whose conversation). */
  markSupportRead(memberId?: string): Promise<void>;
  /** Messages waiting to be read: the admin's replies for a member, every member's for the admin. */
  supportUnread(): Promise<number>;
  /** Tell the admin someone tried to save blocked words. Best effort: never throws. */
  reportWords(report: { subject: string; note: string; words: string[] }): Promise<void>;
  /** Whether you're banned. null: not banned (or the update isn't run yet). */
  myBan(): Promise<MyBan | null>;
  sendAppeal(message: string): Promise<void>;
  /** Admin only, like the rest below. */
  adminReports(): Promise<WordReport[]>;
  adminAppeals(): Promise<BanAppeal[]>;
  adminBan(userId: string, words: string[]): Promise<void>;
  adminUnban(userId: string): Promise<void>;
  dismissReport(id: string): Promise<void>;
  /** accept: lift the ban. Otherwise it stays. */
  decideAppeal(id: string, accept: boolean): Promise<void>;
  /** The words notes can't hold (src/lib/profanity.ts). Every member reads them; the admin changes them. */
  blockedWords(): Promise<BlockedWord[]>;
  addBlockedWord(word: BlockedWord): Promise<void>;
  removeBlockedWord(word: string): Promise<void>;
}

export const NEEDS_MODERATION = 'Reports and bans need the latest database update (supabase/migrations/20261202000000_moderation.sql). Run it in the SQL Editor.';
/** What saving says for a banned account (the app shows the banned screen instead). */
export const BANNED = 'This account is banned.';
const NOT_BANNED = 'You are not banned.';
const ADMIN_UNBANNABLE = "The admin can't be banned.";
const BAD_BLOCKED_WORD = 'A blocked word is 2–40 letters (a to z), with no spaces.';
/** A word for the blocked list: lowercase letters only, as the database holds them. */
function cleanWord(word: string): string {
  const w = word.trim().toLowerCase();
  if (!/^[a-z]{2,40}$/.test(w)) throw new Error(BAD_BLOCKED_WORD);
  return w;
}

const NEEDS_UPDATE =
  'Private notes need the latest database update (supabase/migrations/20261118000000_private_notes.sql) — ask the admin to run it.';
const NEEDS_ACCOUNT_SERVER =
  'Usernames need the latest server update (supabase/functions/account and 20261120000000_usernames.sql) — ask the admin to set it up.';
const NEEDS_SHARING =
  'Pinning a note needs the latest database update (supabase/migrations/20261122000000_shared_notes.sql) — ask the admin to run it.';
const NEEDS_FOLDERS = 'Folders need the latest database update (supabase/migrations/20261123000000_note_folders.sql) — ask the admin to run it.';
const NEEDS_RELEASES =
  'Giving it to everyone needs the latest database update (supabase/migrations/20261124000000_releases.sql). Run it in the SQL Editor.';
const NEEDS_WATERING = 'Watering and notifications need the latest database update (supabase/migrations/20261223000000_watering_and_notifications.sql). Run it in the SQL Editor.';
const NEEDS_PUSH = "Notifications aren't set up on the server yet. Ask the admin to deploy the push function.";
const NOT_PINNABLE = "That note can't be pinned yet — it's still waiting to upload.";
const NEEDS_AVATARS = 'Profile icons need the latest database update (supabase/migrations/20261121000000_avatars.sql) — ask the admin to run it.';
const NEEDS_AVATAR_FIX = 'Profile icons need a database fix (supabase/migrations/20261122000001_avatar_check_fix.sql) — ask the admin to run it.';
/** Thrown by setCover until the covers migration has been run (the cover can be kept on the device instead). */
export const NEEDS_COVERS = 'Profile covers need the latest database update (supabase/migrations/20261130000000_profile_covers.sql). Run it in the SQL Editor.';
const COVERS_NOT_OUT = "Profile covers aren't out yet.";
const COVER_NOT_OWNED = "That cover isn't yours yet.";
/** Thrown by setDecor until the shared decorations migration has been run (decorations then stay on your own tree). */
export const NEEDS_DECOR = 'Showing your decorations to friends needs the latest database update (supabase/migrations/20261201000004_shared_decorations.sql). Run it in the SQL Editor.';
const DECOR_NOT_OWNED = "That decoration isn't yours yet.";
/** Thrown by checkIn and eventProgress until the Christmas event's migration has been run. */
export const NEEDS_EVENT = 'The Christmas event needs the latest database update (supabase/migrations/20261201000000_christmas_event.sql). Run it in the SQL Editor.';

/** Thrown by claimTask until the claims migration has been run. */
export const NEEDS_CLAIMS = 'Claiming needs the latest database update (supabase/migrations/20261201000001_event_claims.sql). Run it in the SQL Editor.';
const TASK_NOT_DONE = "That task isn't done yet.";
const EVENT_ENDED = 'The Christmas event has ended. What you claimed is still yours.';

/** The database's answer from event_progress / check_in, checked. */
function readProgress(v: unknown): EventProgress {
  const o = (v ?? {}) as Record<string, unknown>;
  const str = (x: unknown, or: string) => (typeof x === 'string' ? x.slice(0, 10) : or);
  const base = noProgress();
  const tasks = Array.isArray(o.tasks)
    ? (o.tasks as Record<string, unknown>[])
        .map((t): EventTask => ({
          id: String(t.id),
          kind: t.kind === 'login' ? 'login' : 'notes',
          days: Number(t.days) || 1,
          notes: Number(t.notes) || 0,
          ...(Number(t.sundays) > 0 ? { sundays: Number(t.sundays) } : {}),
          rarity: t.rarity === 'legendary' ? 'legendary' : t.rarity === 'rare' ? 'rare' : 'common',
          items: Array.isArray(t.items) ? t.items.filter(isEventItem) : [],
        }))
    : TASKS;
  const days = Array.isArray(o.days)
    ? (o.days as Record<string, unknown>[]).map((d): EventDay => ({ day: str(d.day, ''), login: !!d.login, notes: Number(d.notes) || 0 }))
    : [];
  return {
    tasks: tasks.length ? tasks : TASKS,
    days,
    owned: Array.isArray(o.owned) ? o.owned.filter(isEventItem) : [],
    from: str(o.from, base.from),
    until: str(o.until, base.until),
    today: str(o.today, base.today),
  };
}
const NEEDS_NAMES = 'Changing your name needs the latest database update (supabase/migrations/20261122000003_real_names.sql) — ask the admin to run it.';
const NEEDS_CHURCH = 'Your church needs the latest database update (supabase/migrations/20261208000001_profile_church.sql) — ask the admin to run it.';
const TAKEN = 'That username is taken.';
const WRONG_LOGIN = 'Wrong username or password.';
const LOCKED_SUBJECT = 'locked'; // what the database holds in place of a locked note's subject

// ---------------- cloud ----------------

/** What a locked desk is bound to, so it can't be passed off as anything else. */
const deskLabel = (userId: string) => `rooted:desk:${userId}`;

const WRONG_PASSWORD = "That password doesn't open your notes. If it was changed or reset, use your recovery key instead.";

const messageOf = (err: unknown) =>
  err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : String(err);

/** Supabase Auth's wording assumes emails; members use usernames. */
function authError(err: { message: string; code?: string }): Error {
  if (err.code === 'user_already_exists' || err.code === 'email_exists' || /already (been )?registered/i.test(err.message)) return new Error(TAKEN);
  if (err.code === 'invalid_credentials' || /invalid login credentials/i.test(err.message)) return new Error(WRONG_LOGIN);
  return err instanceof Error ? err : new Error(err.message);
}

function cloud(): Backend {
  const sb = supabase!;
  const BASE = 'id, display_name, is_admin, points, entry_count, last_entry_at, created_at';
  // Newest columns first; each one is dropped while its migration hasn't been run yet.
  const COLS = [`${BASE}, tree, username, avatar, cover, decor, church`, `${BASE}, tree, username, avatar, cover, decor`, `${BASE}, tree, username, avatar, cover`, `${BASE}, tree, username, avatar`, `${BASE}, tree, username`, `${BASE}, tree`, BASE];
  let level = 0;
  const E = 'id, subject, note, points, tags, created_at, sealed';
  const K = 'salt, iterations, wrapped, recovery_salt, recovery';
  const S = 'entry_id, subject, note, tags, points, written_at, shared_at';
  const M = 'id, member_id, from_admin, body, created_at, read_at';
  /** Missing table or column (a migration that hasn't been run yet). */
  const missing = (e: PostgrestError) => ['42703', '42P01', 'PGRST204', 'PGRST205'].includes(e.code);
  type Row = Omit<Entry, 'pending' | 'locked'> & { sealed: string | null };

  /** Missing table or column: the private-notes migration hasn't been run yet. */
  const explain = (e: PostgrestError) => (['42703', '42P01', 'PGRST204', 'PGRST205'].includes(e.code) ? new Error(NEEDS_UPDATE) : e);

  /**
   * Who is signed in, without waiting on the network. Offline (or on a connection that
   * hangs) an expired sign-in can't be refreshed, so supabase-js reports none after ~30 s
   * of retrying; it is still kept on this device, so that one counts (see storedUser).
   */
  async function currentUser(): Promise<{ id: string; email?: string } | null> {
    if (navigator.onLine === false) return storedUser();
    try {
      const { data, error } = await withTimeout(sb.auth.getSession(), 5000);
      if (data.session) return data.session.user;
      // couldn't refresh for lack of a connection: storage still holds the sign-in
      if (error && (error.name === 'AuthRetryableFetchError' || isOffline(error))) return storedUser();
      return null;
    } catch {
      return storedUser(); // timed out
    }
  }

  async function me() {
    const user = await currentUser();
    if (!user) throw new Error('Not signed in');
    return user;
  }

  async function keyRow(userId: string): Promise<vault.KeyRow | null> {
    const { data, error } = await sb.from('note_keys').select(K).eq('user_id', userId).maybeSingle();
    if (error) throw explain(error);
    return data as vault.KeyRow | null;
  }

  async function saveKeyRow(userId: string, row: Partial<vault.KeyRow>, isNew: boolean) {
    const { error } = isNew
      ? await sb.from('note_keys').insert(row)
      : await sb.from('note_keys').update({ ...row, updated_at: new Date().toISOString() }).eq('user_id', userId);
    if (error) throw explain(error);
  }

  /** The note key must never be locked with a mistyped password, so check it with the account. */
  async function checkPassword(password: string) {
    const { email } = await me();
    if (!email) throw new Error('Not signed in');
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw /invalid login credentials/i.test(error.message) ? new Error("That isn't your password.") : error;
  }

  /**
   * With the (already checked) password in hand: open this person's note key and keep it on
   * this device, or make one the first time. Returns the new recovery key when one was made.
   */
  async function openKeys(userId: string, password: string, row?: vault.KeyRow | null): Promise<string | null> {
    const found = row === undefined ? await keyRow(userId) : row;
    if (found) {
      let key: CryptoKey;
      try {
        key = await vault.openWithPassword(userId, found, password);
      } catch {
        throw new Error(WRONG_PASSWORD);
      }
      await vault.rememberKey(userId, key);
      return null;
    }
    const made = await vault.createKeys(userId, password);
    const { error } = await sb.from('note_keys').insert(made.row);
    if (error) {
      // another device made one at the same moment: use that one
      const theirs = error.code === '23505' ? await keyRow(userId) : null;
      if (theirs) return openKeys(userId, password, theirs);
      throw explain(error);
    }
    await vault.rememberKey(userId, made.key);
    await saveResetCheck(userId, made.recoveryKey);
    return made.recoveryKey;
  }

  /**
   * Lets this recovery key reset a forgotten password (the server keeps a hash of a value made
   * from it). Best effort: the key itself is already saved, and failing here must not hide it.
   */
  async function saveResetCheck(userId: string, recoveryKey: string) {
    try {
      const check_hash = await vault.resetCheckHash(recoveryKey);
      const { error } = await sb.from('reset_checks').upsert({ user_id: userId, check_hash, updated_at: new Date().toISOString() });
      // the server only keeps a key that matches the reset check, so that goes first
      if (!error) await backupRecoveryKey(recoveryKey);
    } catch {
      /* offline, or the usernames migration isn't run yet */
    }
  }

  /**
   * Keeps a locked copy of this recovery key on the server, so the admin can send it back if
   * it's lost (supabase/functions/account). Best effort: never throws.
   */
  async function backupRecoveryKey(recoveryKey: string) {
    try {
      await account({ action: 'backup-recovery', code: recoveryKey });
    } catch {
      /* offline, the function isn't updated, or its secret isn't set */
    }
  }

  /** The key the admin sent has done its job: remove it. Best effort. */
  async function clearDelivery(userId: string) {
    try {
      await sb.from('recovery_deliveries').delete().eq('user_id', userId);
    } catch {
      /* it's cleared next time */
    }
  }

  /** The recovery key opens the note key; lock it again with `password` and keep it here. */
  async function reopenWithRecovery(userId: string, recoveryKey: string, password: string) {
    const row = await keyRow(userId);
    if (!row) throw new Error('This account has no note key yet — unlock with your password to set one up.');
    const { update, key } = await vault.openWithRecovery(userId, row, recoveryKey, password);
    await saveKeyRow(userId, update, false);
    await vault.rememberKey(userId, key);
  }

  /** Calls the `account` server function (anything that changes how someone signs in). */
  const account = <T>(body: Record<string, unknown>) => server<T>('account', body, NEEDS_ACCOUNT_SERVER);

  async function server<T>(name: string, body: Record<string, unknown>, notThere: string): Promise<T> {
    const { data, error } = await sb.functions.invoke(name, { body });
    if (!error) return data as T;
    const res = (error as { context?: unknown }).context;
    if (res instanceof Response) {
      if (res.status === 404) throw new Error(notThere);
      const said = (await res.json().catch(() => null)) as { error?: unknown } | null;
      if (said && typeof said.error === 'string') throw new Error(said.error);
    }
    // a function that isn't deployed looks like this in a browser: its 404 is blocked before the app sees it
    if (name === 'push' && navigator.onLine && (error as Error).name === 'FunctionsFetchError') throw new Error(notThere);
    throw error;
  }

  const noFunction = (e: PostgrestError) => missing(e) || e.code === 'PGRST202' || e.code === '42883';

  /** Turns notifications off in this browser and forgets its address on the server. */
  async function dropDevice() {
    if (!('serviceWorker' in navigator)) return;
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager?.getSubscription();
    if (!sub) return;
    // the browser first: even if the server can't be reached, nothing arrives here any more
    await sub.unsubscribe();
    const { error } = await sb.rpc('drop_push', { endpoint: sub.endpoint });
    if (error) throw error;
  }

  /** Right after signing in. If it can't unlock (offline, password was reset…) the app asks later. */
  async function openAfterSignIn(userId: string, password: string) {
    try {
      const code = await openKeys(userId, password);
      if (code) vault.offerRecoveryKey(userId, code);
    } catch {
      /* the unlock screen takes it from here */
    }
  }

  async function noteKey(): Promise<CryptoKey> {
    const key = await vault.deviceKey((await me()).id);
    if (!key) throw new Error('Your notes are locked on this device — unlock them with your password first.');
    return key;
  }

  async function openRow(key: CryptoKey, r: Row): Promise<Entry> {
    const { sealed, ...rest } = r;
    if (!sealed) return rest; // saved before notes were locked; lockOld() locks it
    try {
      return { ...rest, ...(await vault.unseal(key, r.id, sealed)) };
    } catch {
      return { ...rest, subject: 'Locked note', note: '', tags: [], locked: true };
    }
  }

  /** Notes saved before encryption existed: lock them now, one by one, in the background. */
  let locking = false;
  async function lockOld(key: CryptoKey, rows: Row[]) {
    if (locking) return;
    locking = true;
    try {
      for (const r of rows) {
        const sealed = await vault.seal(key, r.id, r);
        const { error } = await sb.from('entries').update({ subject: LOCKED_SUBJECT, note: '', tags: [], sealed }).eq('id', r.id).is('sealed', null);
        if (error) break; // tried again next time the notes load
      }
    } finally {
      locking = false;
    }
  }

  /**
   * Notes the admin left for this member (member_notices): the database can't write into a locked
   * diary, so they're locked here with this member's own key, saved as normal notes (on the day and
   * with the points the admin gave), and the waiting copy is removed. Never fails the notes loading.
   */
  async function deliverNotices(key: CryptoKey, have: Set<string>): Promise<Row[]> {
    const done: Row[] = [];
    try {
      const { data, error } = await sb.from('member_notices').select('id, subject, note, day, points').order('day');
      if (error || !data?.length) return done;
      for (const n of data as { id: string; subject: string; note: string; day: string; points: number }[]) {
        if (!have.has(n.id)) {
          const input = { subject: n.subject, note: n.note, points: n.points, tags: [] as string[] };
          const row = { id: n.id, points: n.points, subject: LOCKED_SUBJECT, note: '', tags: [], sealed: await vault.seal(key, n.id, input), created_at: n.day };
          const { data: saved, error: e } = await sb.from('entries').insert(row).select(E).single();
          if (e) {
            if (e.code !== '23505') continue; // tried again next time the notes load
          } else if (saved) {
            done.push(saved as Row);
          }
        }
        await sb.from('member_notices').delete().eq('id', n.id);
      }
    } catch {
      /* the notices migration isn't run, or the connection dropped */
    }
    return done;
  }

  // Until the tree-choice and usernames migrations have been run there are no `tree` and
  // `username` columns; fall back to the older columns so the app keeps working (everyone
  // shows as an oak, and nobody is asked for a username).
  async function profiles<T>(run: (cols: string) => PromiseLike<{ data: unknown; error: PostgrestError | null }>): Promise<T> {
    for (;;) {
      const { data, error } = await run(COLS[level]);
      if (error && level < COLS.length - 1 && (error.code === '42703' || /\b(tree|username|avatar|cover|decor|church)\b/.test(error.message))) {
        level++;
        continue;
      }
      if (error) throw error;
      return data as T;
    }
  }
  return {
    mode: 'cloud',
    async getUserId() {
      return (await currentUser())?.id ?? null;
    },
    onAuth(cb) {
      const { data } = sb.auth.onAuthStateChange((event, s) => {
        if (event === 'SIGNED_OUT') {
          void vault.forgetKeys(); // signed out (here, or the server ended the session): no keys left behind
          return cb(null);
        }
        // INITIAL_SESSION comes without a session when an expired sign-in couldn't be
        // refreshed offline. That isn't a sign-out: stay in, with the sign-in kept here.
        cb(s?.user.id ?? storedUser()?.id ?? null);
      });
      return () => data.subscription.unsubscribe();
    },
    // Sign-up and sign-in are the moments we have the password, so the note key is opened
    // (or made) then. The app waits for this before deciding whether notes are locked.
    // A username account's email is a stand-in that never receives mail (src/lib/username.ts).
    async signUp({ username, password }) {
      if (!isValidUsername(username)) throw new Error(BAD_USERNAME);
      return vault.whileUnlocking(async () => {
        const { data, error } = await sb.auth.signUp({
          email: usernameEmail(username),
          password,
          options: { data: { display_name: username.trim() } },
        });
        if (error) throw authError(error);
        if (data.session && data.user) await openAfterSignIn(data.user.id, password);
        return { needsConfirm: !data.session };
      });
    },
    async signIn({ login, password }) {
      await vault.whileUnlocking(async () => {
        const { data, error } = await sb.auth.signInWithPassword({ email: loginEmail(login), password });
        if (error) throw authError(error);
        await openAfterSignIn(data.user.id, password);
      });
    },
    async chooseUsername(username) {
      if (!isValidUsername(username)) throw new Error(BAD_USERNAME);
      await account({ action: 'choose-username', username: normalizeUsername(username) });
      // the session still carries the old email until it is refreshed
      await sb.auth.refreshSession();
    },
    async changeUsername(username) {
      if (!isValidUsername(username)) throw new Error(BAD_USERNAME);
      let done: { username: string; display_name: string };
      try {
        done = await account({ action: 'change-username', username: username.trim() });
      } catch (err) {
        // the account function deployed on the server is older than this feature
        if (messageOf(err) === 'Unknown action') throw new Error(NEEDS_ACCOUNT_SERVER);
        throw err;
      }
      // the session still carries the old stand-in email until it is refreshed
      await sb.auth.refreshSession();
      return done;
    },
    async usernameStatus(username) {
      const name = normalizeUsername(username);
      const { data, error } = await sb.from('profiles').select('id').eq('username', name).maybeSingle();
      if (error) throw error;
      if (!data) return 'available';
      return data.id === (await currentUser())?.id ? 'yours' : 'taken';
    },
    async signInEmail() {
      const email = (await currentUser())?.email;
      return email && !email.endsWith(`@${USERNAME_DOMAIN}`) ? email : null;
    },
    async resetPassword({ username, recoveryKey, password }) {
      if (!isValidUsername(username)) throw new Error("That username and recovery key don't match.");
      if (password.length < 6) throw new Error('Password should be at least 6 characters.');
      const check = await vault.resetCheck(recoveryKey);
      await account({ action: 'reset', username: normalizeUsername(username), check, password });
      await vault.whileUnlocking(async () => {
        const { data, error } = await sb.auth.signInWithPassword({ email: usernameEmail(username), password });
        if (error) throw authError(error);
        try {
          // the same key reopens the notes, locked from now on with the new password
          await reopenWithRecovery(data.user.id, recoveryKey, password);
          await backupRecoveryKey(recoveryKey);
        } catch {
          /* the unlock screen takes it from here */
        }
      });
    },
    async adminResetPassword(userId) {
      return (await account<{ password: string }>({ action: 'admin-reset', user_id: userId })).password;
    },
    async signOut() {
      // whoever uses this device next mustn't get this person's notifications
      await withTimeout(dropDevice(), 3000).catch(() => {});
      await vault.forgetKeys(); // the next person on this device can't open the notes
      // this device only, and it works offline (a global sign-out needs the server)
      await sb.auth.signOut({ scope: 'local' });
    },
    async profile(id) {
      return profiles<Profile>((cols) => sb.from('profiles').select(cols).eq('id', id).single());
    },
    async listProfiles() {
      return profiles<Profile[]>((cols) => sb.from('profiles').select(cols).order('points', { ascending: false }).limit(500));
    },
    async setTree(tree) {
      const { id } = await me();
      const { error } = await sb.from('profiles').update({ tree }).eq('id', id);
      if (error) {
        if (error.code === '42703' || /\btree\b/.test(error.message))
          throw new Error('Choosing a tree needs the latest database update (supabase/migrations) — ask the admin to run it.');
        throw error;
      }
    },
    async setAvatar(avatar) {
      if (avatar !== null && !isAvatarValue(avatar)) throw new Error('Unknown icon');
      const { id } = await me();
      const { error } = await sb.from('profiles').update({ avatar }).eq('id', id);
      if (error) {
        // the value already passed isAvatarValue, so a failed check means the database's check is out of date
        if (error.code === '23514' || /profiles_avatar_name/.test(error.message)) throw new Error(NEEDS_AVATAR_FIX);
        if (error.code === '42703' || /\bavatar\b/.test(error.message)) throw new Error(NEEDS_AVATARS);
        throw error;
      }
    },
    async setCover(cover) {
      if (cover !== null && !isCoverId(cover)) throw new Error('Unknown cover');
      const { id } = await me();
      const { error } = await sb.from('profiles').update({ cover }).eq('id', id);
      if (error) {
        if (error.code === '42703' || error.code === 'PGRST204' || /\bcover\b/.test(error.message)) throw new Error(NEEDS_COVERS);
        if (error.hint === 'covers_not_released') throw new Error(COVERS_NOT_OUT);
        if (error.hint === 'cover_not_owned') throw new Error(COVER_NOT_OWNED);
        throw error;
      }
    },
    async setDecor(decor) {
      const { id } = await me();
      const { error } = await sb.from('profiles').update({ decor }).eq('id', id);
      if (error) {
        if (error.code === '42703' || error.code === 'PGRST204' || /\bdecor\b/.test(error.message)) throw new Error(NEEDS_DECOR);
        if (error.hint === 'decor_not_owned' || error.hint === 'decor_unknown') throw new Error(DECOR_NOT_OWNED);
        throw error;
      }
    },
    async setName(raw) {
      const name = cleanName(raw);
      if (!name) throw new Error(BAD_NAME);
      const { id } = await me();
      const { error } = await sb.from('profiles').update({ display_name: name }).eq('id', id);
      if (error) {
        // members can't change the name until 20261122000003_real_names.sql grants it
        if (error.code === '42501' || /permission denied/i.test(error.message)) throw new Error(NEEDS_NAMES);
        if (error.code === '23514') throw new Error(BAD_NAME);
        throw error;
      }
      return name;
    },
    async setChurch(raw) {
      const church = cleanChurch(raw);
      const { id } = await me();
      const { error } = await sb.from('profiles').update({ church }).eq('id', id);
      if (error) {
        if (error.code === '23514') throw new Error(BAD_CHURCH);
        if (missing(error) || error.code === '42501') throw new Error(NEEDS_CHURCH);
        throw error;
      }
      return church;
    },
    async listEntries() {
      const key = await noteKey();
      const rows: Row[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from('entries').select(E).order('created_at', { ascending: false }).range(from, from + 999);
        if (error) throw explain(error);
        rows.push(...(data as Row[]));
        if (!data || data.length < 1000) break;
      }
      const old = rows.filter((r) => !r.sealed);
      if (old.length) void lockOld(key, old);
      const arrived = await deliverNotices(key, new Set(rows.map((r) => r.id)));
      if (arrived.length) rows.push(...arrived);
      return Promise.all(rows.sort((x, y) => y.created_at.localeCompare(x.created_at)).map((r) => openRow(key, r)));
    },
    async addEntry(input, keep) {
      const key = await noteKey();
      const id = keep?.id ?? crypto.randomUUID();
      // The database gets the points (the tree needs them) and the locked text — nothing readable.
      const row: Record<string, unknown> = {
        id,
        points: input.points,
        subject: LOCKED_SUBJECT,
        note: '',
        tags: [],
        sealed: await vault.seal(key, id, input),
      };
      if (keep?.created_at) row.created_at = keep.created_at;
      let { data, error } = await sb.from('entries').insert(row).select('id, points, created_at').single();
      // offline-notes migration not run: save it without the time it was written (becomes "now")
      if (error?.code === '42501' && row.created_at) {
        delete row.created_at;
        ({ data, error } = await sb.from('entries').insert(row).select('id, points, created_at').single());
      }
      // a note written while Jesus visited carries 3× (src/lib/visit.ts); until the database has
      // 20261122000002_blessed_notes.sql it still caps a note at 60, so keep the note with 60
      if (error?.code === '23514' && /points/.test(error.message) && Number(row.points) > 60) {
        row.points = 60;
        ({ data, error } = await sb.from('entries').insert(row).select('id, points, created_at').single());
      }
      if (!error) return { ...input, ...(data as Pick<Entry, 'id' | 'points' | 'created_at'>) };
      // already uploaded earlier (the reply got lost): fetch the saved copy instead
      if (error.code === '23505') {
        const { data: saved, error: e2 } = await sb.from('entries').select(E).eq('id', id).single();
        if (e2) throw explain(e2);
        return openRow(key, saved as Row);
      }
      throw explain(error);
    },
    async editEntry(id, edit) {
      const key = await noteKey();
      const sealed = await vault.seal(key, id, edit);
      // the database only ever sees the new locked text; points and the date can't change
      const { data, error } = await sb.from('entries').update({ subject: LOCKED_SUBJECT, note: '', tags: [], sealed }).eq('id', id).select('id');
      if (error) throw explain(error);
      if (!data?.length) throw new Error('That note is gone — it may have been deleted on another device.');
      // pinned to share? its readable copy follows the new words (best effort)
      try {
        const uid = (await me()).id;
        await sb.from('shared_notes').update({ subject: edit.subject, note: edit.note, tags: edit.tags }).eq('user_id', uid).eq('entry_id', id);
      } catch {
        /* the sharing migration isn't run, or the connection dropped */
      }
    },
    async removeEntry(id) {
      const { error } = await sb.from('entries').delete().eq('id', id);
      if (error) throw error;
    },
    async activity(userId) {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const { data, error } = await sb.rpc('activity_days', { target: userId, tz });
      if (error) throw error;
      return (data ?? []) as DayStat[];
    },
    async sharedNote(userId) {
      const { data, error } = await sb.from('shared_notes').select(S).eq('user_id', userId).maybeSingle();
      if (error) {
        if (missing(error)) return null; // nobody can have pinned one yet
        throw error;
      }
      return data as SharedNote | null;
    },
    async shareNote(entry) {
      if (entry.pending || entry.locked) throw new Error(NOT_PINNABLE);
      const { id } = await me();
      const { data, error } = await sb
        .from('shared_notes')
        .upsert({ user_id: id, entry_id: entry.id, subject: entry.subject, note: entry.note, tags: entry.tags }, { onConflict: 'user_id' })
        .select(S)
        .single();
      if (error) throw missing(error) ? new Error(NEEDS_SHARING) : error;
      return data as SharedNote;
    },
    async unshareNote() {
      const { id } = await me();
      const { error } = await sb.from('shared_notes').delete().eq('user_id', id);
      if (error && !missing(error)) throw error;
    },
    async desk() {
      const key = await noteKey();
      const { id } = await me();
      const { data, error } = await sb.from('note_desks').select('sealed').eq('user_id', id).maybeSingle();
      if (error) {
        if (missing(error)) return emptyDesk(); // nobody can have made a folder yet
        throw error;
      }
      if (!data) return emptyDesk();
      try {
        return readDesk(await vault.unsealData(key, deskLabel(id), (data as { sealed: string }).sealed));
      } catch {
        return emptyDesk(); // locked with a note key this account no longer has (it started over)
      }
    },
    async saveDesk(desk) {
      const key = await noteKey();
      const { id } = await me();
      // the database only ever sees locked text: not a folder's name, nor which note is in it
      const sealed = await vault.sealData(key, deskLabel(id), desk);
      const { error } = await sb.from('note_desks').upsert({ user_id: id, sealed }, { onConflict: 'user_id' });
      if (error) throw missing(error) ? new Error(NEEDS_FOLDERS) : error;
    },
    async adminUsers() {
      const { data, error } = await sb.rpc('admin_list_users');
      if (error) throw error;
      return (data ?? []) as AdminUser[];
    },
    async released() {
      const { data, error } = await sb.from('app_releases').select('key').eq('released', true);
      if (error) {
        if (missing(error)) return []; // nothing can have been released yet
        throw error;
      }
      return ((data ?? []) as { key: string }[]).map((r) => r.key).filter(isRelease);
    },
    async setReleased(what, on) {
      // only the admin may: the database's own rules check that, not just the app
      const { error } = await sb.from('app_releases').upsert({ key: what, released: on }, { onConflict: 'key' });
      if (error) throw missing(error) ? new Error(NEEDS_RELEASES) : error;
    },
    async wateringState(tree) {
      const { data, error } = await sb.rpc('watering_state', { target: tree });
      if (error) {
        if (noFunction(error)) return null;
        throw error;
      }
      return data as WaterState | null;
    },
    async water(tree) {
      const { data, error } = await sb.rpc('water_tree', { target: tree });
      if (error) throw noFunction(error) ? new Error(NEEDS_WATERING) : error;
      return data as PourResult;
    },
    async notifyWatered(tree) {
      await server('push', { action: 'watered', tree }, NEEDS_PUSH);
    },
    async pushKey() {
      return (await server<{ key: string }>('push', { action: 'key' }, NEEDS_PUSH)).key;
    },
    async savePush(sub, lang) {
      const { error } = await sb.rpc('save_push', { endpoint: sub.endpoint, p256dh: sub.keys?.p256dh, auth_key: sub.keys?.auth, lang });
      if (error) throw noFunction(error) ? new Error(NEEDS_WATERING) : error;
    },
    forgetPush: dropDevice,
    async testPush() {
      return (await server<{ sent: number }>('push', { action: 'test' }, NEEDS_PUSH)).sent;
    },
    async checkIn() {
      const { data, error } = await sb.rpc('check_in');
      if (error) throw missing(error) || error.code === 'PGRST202' || error.code === '42883' ? new Error(NEEDS_EVENT) : error;
      return readProgress(data);
    },
    async eventProgress() {
      const { data, error } = await sb.rpc('event_progress');
      if (error) throw missing(error) || error.code === 'PGRST202' || error.code === '42883' ? new Error(NEEDS_EVENT) : error;
      return readProgress(data);
    },
    async claimTask(task) {
      const { data, error } = await sb.rpc('claim_task', { task });
      if (error) {
        if (missing(error) || error.code === 'PGRST202' || error.code === '42883') throw new Error(NEEDS_CLAIMS);
        if (error.hint === 'task_not_done') throw new Error(TASK_NOT_DONE);
        if (error.hint === 'event_ended') throw new Error(EVENT_ENDED);
        throw error;
      }
      return readProgress(data);
    },
    async noteLock() {
      await vault.unlockSettled();
      const user = await currentUser();
      if (!user) return { open: false, hasKey: null, problem: null };
      if (await vault.deviceKey(user.id)) return { open: true, recoveryKey: vault.takeRecoveryKey(user.id) };
      try {
        return { open: false, hasKey: !!(await keyRow(user.id)), problem: null };
      } catch (err) {
        return { open: false, hasKey: null, problem: isOffline(err) ? null : messageOf(err) };
      }
    },
    async unlock(password) {
      const { id } = await me();
      const row = await keyRow(id);
      if (!row) await checkPassword(password); // first time: the key gets locked with this password
      return { recoveryKey: await openKeys(id, password, row) };
    },
    async recover(recoveryKey, password) {
      const { id } = await me();
      if (!(await keyRow(id))) throw new Error('This account has no note key yet — unlock with your password to set one up.');
      await checkPassword(password);
      await reopenWithRecovery(id, recoveryKey, password);
      await saveResetCheck(id, recoveryKey); // older keys: from now on this one resets the password too
      await clearDelivery(id);
    },
    async startOver(password) {
      const { id } = await me();
      await checkPassword(password);
      const row = await keyRow(id);
      const made = await vault.createKeys(id, password);
      await saveKeyRow(id, made.row, !row);
      await vault.rememberKey(id, made.key);
      await saveResetCheck(id, made.recoveryKey);
      return { recoveryKey: made.recoveryKey };
    },
    async newRecoveryKey(password) {
      const { id } = await me();
      const row = await keyRow(id);
      if (!row) throw new Error('Unlock your notes first.');
      let made: Awaited<ReturnType<typeof vault.replaceRecoveryKey>>;
      try {
        made = await vault.replaceRecoveryKey(id, row, password);
      } catch {
        throw new Error("That isn't the password your notes are locked with.");
      }
      await saveKeyRow(id, made.update, false);
      await saveResetCheck(id, made.recoveryKey); // the old key stops resetting the password too
      return made.recoveryKey;
    },
    async myRecoveryRequest() {
      const { id } = await me();
      const { data, error } = await sb
        .from('recovery_requests')
        .select('id, user_id, status, created_at, decided_at')
        .eq('user_id', id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) {
        if (missing(error)) return null;
        throw error;
      }
      return (data as RecoveryRequest | null) ?? null;
    },
    async requestRecoveryKey() {
      const { id } = await me();
      const { error } = await sb.from('recovery_requests').insert({ user_id: id });
      if (error && error.code !== '23505') throw missing(error) ? new Error(NEEDS_SUPPORT) : error; // 23505: already waiting
    },
    async deliveredRecoveryKey() {
      const { id } = await me();
      const { data, error } = await sb.from('recovery_deliveries').select('code').eq('user_id', id).maybeSingle();
      if (error) {
        if (missing(error)) return null;
        throw error;
      }
      return (data as { code: string } | null)?.code ?? null;
    },
    async adminRecoveryBackups() {
      return (await account<{ users: string[] }>({ action: 'admin-backups' })).users;
    },
    async adminRecoveryRequests() {
      const { data, error } = await sb
        .from('recovery_requests')
        .select('id, user_id, status, created_at, decided_at, profiles(display_name, username)')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw missing(error) ? new Error(NEEDS_SUPPORT) : error;
      type R = RecoveryRequest & { profiles: { display_name: string; username: string | null } | null };
      const all = ((data ?? []) as unknown as R[]).map(({ profiles: p, ...r }) => ({ ...r, display_name: p?.display_name ?? '—', username: p?.username ?? null }));
      return [...all.filter((r) => r.status === 'pending'), ...all.filter((r) => r.status !== 'pending')];
    },
    async adminSendRecoveryKey(userId) {
      await account({ action: 'admin-send-recovery', user_id: userId });
    },
    async adminDeclineRecovery(requestId) {
      const { error } = await sb
        .from('recovery_requests')
        .update({ status: 'declined', decided_at: new Date().toISOString() })
        .eq('id', requestId)
        .eq('status', 'pending');
      if (error) throw missing(error) ? new Error(NEEDS_SUPPORT) : error;
    },
    async supportMessages(memberId) {
      const who = memberId ?? (await me()).id;
      const { data, error } = await sb
        .from('support_messages')
        .select(M)
        .eq('member_id', who)
        .order('created_at', { ascending: true })
        .limit(500);
      if (error) throw missing(error) ? new Error(NEEDS_SUPPORT) : error;
      return (data ?? []) as SupportMessage[];
    },
    async sendSupportMessage(body, memberId) {
      const text = body.trim();
      if (!text || text.length > SUPPORT_LIMIT) throw new Error(BAD_MESSAGE);
      const row = memberId ? { member_id: memberId, from_admin: true, body: text } : { member_id: (await me()).id, from_admin: false, body: text };
      const { data, error } = await sb.from('support_messages').insert(row).select(M).single();
      if (error) throw missing(error) ? new Error(NEEDS_SUPPORT) : error;
      return data as SupportMessage;
    },
    async supportThreads() {
      const { data, error } = await sb
        .from('support_messages')
        .select(`${M}, profiles(display_name, username)`)
        .order('created_at', { ascending: false })
        .limit(2000);
      if (error) throw missing(error) ? new Error(NEEDS_SUPPORT) : error;
      type R = SupportMessage & { profiles: { display_name: string; username: string | null } | null };
      return threadsOf(((data ?? []) as unknown as R[]).map(({ profiles: p, ...m }) => ({ ...m, display_name: p?.display_name ?? '—', username: p?.username ?? null })));
    },
    async markSupportRead(memberId) {
      const who = memberId ?? (await me()).id;
      const { error } = await sb
        .from('support_messages')
        .update({ read_at: new Date().toISOString() })
        .eq('member_id', who)
        .eq('from_admin', !memberId) // a member reads the admin's replies; the admin reads the member's
        .is('read_at', null);
      if (error && !missing(error)) throw error;
    },
    async supportUnread() {
      const user = await me();
      const { data: p } = await sb.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
      const admin = !!(p as { is_admin?: boolean } | null)?.is_admin;
      let q = sb.from('support_messages').select('id', { count: 'exact', head: true }).is('read_at', null).eq('from_admin', !admin);
      if (!admin) q = q.eq('member_id', user.id);
      const { count, error } = await q;
      if (error) return 0; // before the update: nothing waiting
      return count ?? 0;
    },
    async reportWords({ subject, note, words }) {
      try {
        await sb.from('word_reports').insert({ subject: subject.slice(0, 200), note: note.slice(0, 20000), words: words.slice(0, 20) });
      } catch {
        /* offline, or the update isn't run: the note is refused anyway */
      }
    },
    async myBan() {
      const { id } = await me();
      const { data, error } = await sb.from('bans').select('words, banned_at').eq('user_id', id).maybeSingle();
      if (error) {
        if (missing(error)) return null;
        throw error;
      }
      if (!data) return null;
      const ban = data as { words: string[]; banned_at: string };
      const { data: rows } = await sb
        .from('ban_appeals')
        .select('message, status, created_at, decided_at')
        .eq('user_id', id)
        .gte('created_at', ban.banned_at)
        .order('created_at', { ascending: false });
      const appeals = (rows ?? []) as MyBan['appeal'][];
      return { ...ban, appeal: appeals[0] ?? null, appealsLeft: Math.max(0, APPEALS_PER_BAN - appeals.length) };
    },
    async sendAppeal(message) {
      const { error } = await sb.from('ban_appeals').insert({ message: message.trim() });
      if (error) throw missing(error) ? new Error(NEEDS_MODERATION) : error;
    },
    async adminReports() {
      const { data, error } = await sb.rpc('admin_word_reports');
      if (error) throw error.code === 'PGRST202' || error.code === '42883' || missing(error) ? new Error(NEEDS_MODERATION) : error;
      return (data ?? []) as WordReport[];
    },
    async adminAppeals() {
      const { data, error } = await sb.rpc('admin_ban_appeals');
      if (error) throw error.code === 'PGRST202' || error.code === '42883' || missing(error) ? new Error(NEEDS_MODERATION) : error;
      return (data ?? []) as BanAppeal[];
    },
    async adminBan(userId, words) {
      const { error } = await sb.rpc('admin_ban', { target: userId, banned_words: words });
      if (error) throw error.code === 'PGRST202' || error.code === '42883' ? new Error(NEEDS_MODERATION) : error;
    },
    async adminUnban(userId) {
      const { error } = await sb.rpc('admin_unban', { target: userId });
      if (error) throw error.code === 'PGRST202' || error.code === '42883' ? new Error(NEEDS_MODERATION) : error;
    },
    async dismissReport(id) {
      const { error } = await sb.rpc('admin_dismiss_report', { report: id });
      if (error) throw error.code === 'PGRST202' || error.code === '42883' ? new Error(NEEDS_MODERATION) : error;
    },
    async decideAppeal(id, accept) {
      const { error } = await sb.rpc('admin_decide_appeal', { appeal: id, accept });
      if (error) throw error.code === 'PGRST202' || error.code === '42883' ? new Error(NEEDS_MODERATION) : error;
    },
    async blockedWords() {
      const { data, error } = await sb.from('blocked_words').select('word, anywhere').order('word');
      if (error) throw missing(error) ? new Error(NEEDS_MODERATION) : error;
      return (data ?? []) as BlockedWord[];
    },
    async addBlockedWord({ word, anywhere }) {
      const w = cleanWord(word);
      const { error } = await sb.from('blocked_words').upsert({ word: w, anywhere }, { onConflict: 'word' });
      if (error) throw missing(error) ? new Error(NEEDS_MODERATION) : error;
    },
    async removeBlockedWord(word) {
      const { error } = await sb.from('blocked_words').delete().eq('word', word);
      if (error) throw missing(error) ? new Error(NEEDS_MODERATION) : error;
    },
  };
}

/** Messages (newest first, with the member's name) grouped into conversations, newest first. */
function threadsOf(rows: (SupportMessage & { display_name: string; username: string | null })[]): SupportThread[] {
  const out = new Map<string, SupportThread>();
  for (const { display_name, username, ...m } of rows) {
    const t = out.get(m.member_id) ?? { member_id: m.member_id, display_name, username, last: m, unread: 0 };
    if (!m.from_admin && !m.read_at) t.unread++;
    out.set(m.member_id, t);
  }
  return [...out.values()];
}

// ---------------- local ----------------

interface LocalDB {
  users: { id: string; name: string; username?: string | null; email?: string; is_admin: boolean; created_at: string; tree?: string | null; avatar?: string | null; cover?: string | null; decor?: unknown; church?: string | null }[];
  entries: (Entry & { user_id: string })[];
  session: string | null;
  /** each person's pinned note, by user id */
  shared?: Record<string, SharedNote>;
  /** each person's note folders, by user id */
  desks?: Record<string, Desk>;
  /** what the admin has released to everyone */
  released?: Release[];
  /** the Christmas event: each person's days logged in (YYYY-MM-DD), by user id */
  checkIns?: Record<string, string[]>;
  /** notes the admin left for someone, delivered into their diary when they open the app */
  notices?: { id: string; user_id: string; subject: string; note: string; day: string; points: number }[];
  /** the Christmas event: the items each person has claimed, by user id */
  owned?: Record<string, string[]>;
  /** blocked words someone tried to save, for the admin */
  reports?: Omit<WordReport, 'display_name' | 'username' | 'banned'>[];
  /** who is banned, by user id */
  bans?: Record<string, { words: string[]; banned_at: string }>;
  appeals?: Omit<BanAppeal, 'display_name' | 'username' | 'banned'>[];
  /** the admin's changes to the blocked words (until then, src/lib/blocked-words.local.json) */
  blockedWords?: BlockedWord[];
  /** pours on friends' trees, oldest first */
  waterings?: { giver: string; tree: string; at: string }[];
  /** members' conversations with the admin, oldest first */
  support?: SupportMessage[];
}

const KEY = 'rooted.v2';

/** Trial mode's Christmas event progress, from the device's notes, check-ins and claims. */
function localProgress(db: LocalDB, id: string): EventProgress {
  const days = daysFrom(db.entries.filter((e) => e.user_id === id), db.checkIns?.[id] ?? []);
  return { ...noProgress(), days, owned: (db.owned?.[id] ?? []).filter(isEventItem) };
}

function local(): Backend {
  const listeners = new Set<(id: string | null) => void>();
  const read = (): LocalDB => {
    try {
      const db = JSON.parse(localStorage.getItem(KEY) ?? 'null') as LocalDB | null;
      if (db && Array.isArray(db.users) && Array.isArray(db.entries)) return db;
    } catch {
      /* fall through */
    }
    return { users: [], entries: [], session: null };
  };
  const write = (db: LocalDB) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
      throw new Error('Could not save in this browser (storage is full or blocked).');
    }
  };
  const uid = () => crypto.randomUUID();
  const toProfile = (db: LocalDB, u: LocalDB['users'][number]): Profile => {
    const mine = db.entries.filter((e) => e.user_id === u.id);
    return {
      id: u.id, display_name: u.name, is_admin: u.is_admin, created_at: u.created_at, tree: u.tree ?? null, username: u.username ?? null, avatar: u.avatar ?? null, cover: u.cover ?? null, decor: u.decor ?? null, church: u.church ?? null,
      points: mine.reduce((s, e) => s + e.points, 0), entry_count: mine.length,
      last_entry_at: mine.map((e) => e.created_at).sort().pop() ?? null,
    };
  };
  const me = (db: LocalDB) => {
    if (!db.session) throw new Error('Not signed in');
    return db.session;
  };
  // watering (src/lib/watering.ts), counted as the database does
  const waterOut = (db: LocalDB) => !!db.released?.includes('watering') || !!db.users.find((u) => u.id === db.session)?.is_admin;
  const waterState = (db: LocalDB, tree: string): WaterState => {
    const id = me(db), all = db.waterings ?? [];
    const since = new Date(Date.now() - POUR_DAYS * 86400000).toISOString();
    const live = all.filter((w) => w.tree === tree && w.at > since);
    const givers = [...new Set(live.map((w) => w.giver).reverse())];
    return {
      left: Math.max(0, POURS_A_DAY - all.filter((w) => w.giver === id && localDay(w.at) === dayKey(new Date())).length),
      level: Math.min(TREE_SHOWS, live.length),
      by: tree === id ? givers.map((g) => db.users.find((u) => u.id === g)?.name ?? '—') : [],
    };
  };
  const setSession = (db: LocalDB, id: string | null) => {
    db.session = id;
    write(db);
    listeners.forEach((l) => l(id));
  };
  /** Signed in and not banned: who it is. */
  const writer = (db: LocalDB) => {
    const id = me(db);
    if (db.bans?.[id]) throw new Error(BANNED);
    return id;
  };
  const admin = (db: LocalDB) => {
    if (!db.users.find((u) => u.id === db.session)?.is_admin) throw new Error('Admins only');
  };
  const who = (db: LocalDB, id: string) => {
    const u = db.users.find((x) => x.id === id);
    return { display_name: u?.name ?? '—', username: u?.username ?? null, banned: !!db.bans?.[id] };
  };
  return {
    mode: 'local',
    async getUserId() {
      const db = read();
      return db.users.some((u) => u.id === db.session) ? db.session : null;
    },
    onAuth(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async signUp({ username }) {
      if (!isValidUsername(username)) throw new Error(BAD_USERNAME);
      const db = read();
      const name = normalizeUsername(username);
      if (db.users.some((u) => u.username === name)) throw new Error(TAKEN);
      const user = { id: uid(), name: username.trim(), username: name, is_admin: db.users.length === 0, created_at: new Date().toISOString() };
      db.users.push(user);
      setSession(db, user.id);
      return { needsConfirm: false };
    },
    async signIn({ login }) {
      const db = read();
      const user = login.includes('@')
        ? db.users.find((u) => u.email === login.trim().toLowerCase()) // trial accounts made before usernames
        : db.users.find((u) => u.username === normalizeUsername(login));
      if (!user) throw new Error('No account with that username in this browser.');
      setSession(db, user.id);
    },
    async chooseUsername(username) {
      if (!isValidUsername(username)) throw new Error(BAD_USERNAME);
      const db = read();
      const name = normalizeUsername(username);
      const user = db.users.find((u) => u.id === me(db));
      if (!user) throw new Error('Not signed in');
      if (db.users.some((u) => u.username === name && u.id !== user.id)) throw new Error(TAKEN);
      user.username = name;
      write(db);
    },
    async changeUsername(username) {
      if (!isValidUsername(username)) throw new Error(BAD_USERNAME);
      const db = read();
      const name = normalizeUsername(username);
      const user = db.users.find((u) => u.id === me(db));
      if (!user) throw new Error('Not signed in');
      if (!user.username) throw new Error('Pick a username first.');
      if (user.username === name) throw new Error("That's already your username.");
      if (db.users.some((u) => u.username === name)) throw new Error(TAKEN);
      if (user.name.trim().toLowerCase() === user.username) user.name = username.trim();
      user.username = name;
      write(db);
      return { username: name, display_name: user.name };
    },
    async usernameStatus(username) {
      const db = read();
      const owner = db.users.find((u) => u.username === normalizeUsername(username));
      return !owner ? 'available' : owner.id === db.session ? 'yours' : 'taken';
    },
    async signInEmail() {
      const db = read();
      const user = db.users.find((u) => u.id === db.session);
      return user && !user.username ? (user.email ?? null) : null;
    },
    async resetPassword() {
      throw new Error('Trial mode keeps notes in this browser only.');
    },
    async adminResetPassword() {
      throw new Error('Trial mode keeps notes in this browser only.');
    },
    async signOut() {
      setSession(read(), null);
    },
    async profile(id) {
      const db = read();
      const u = db.users.find((x) => x.id === id);
      if (!u) throw new Error('Profile not found');
      return toProfile(db, u);
    },
    async listProfiles() {
      const db = read();
      return db.users.map((u) => toProfile(db, u)).sort((a, b) => b.points - a.points);
    },
    async setTree(tree) {
      const db = read();
      const user = db.users.find((u) => u.id === me(db));
      if (!user) throw new Error('Not signed in');
      user.tree = tree;
      write(db);
    },
    async setAvatar(avatar) {
      if (avatar !== null && !isAvatarValue(avatar)) throw new Error('Unknown icon');
      const db = read();
      const user = db.users.find((u) => u.id === me(db));
      if (!user) throw new Error('Not signed in');
      user.avatar = avatar;
      write(db);
    },
    async setCover(cover) {
      if (cover !== null && !isCoverId(cover)) throw new Error('Unknown cover');
      const db = read();
      const user = db.users.find((u) => u.id === me(db));
      if (!user) throw new Error('Not signed in');
      user.cover = cover;
      write(db);
    },
    async setDecor(decor) {
      const db = read();
      const user = db.users.find((u) => u.id === me(db));
      if (!user) throw new Error('Not signed in');
      user.decor = decor;
      write(db);
    },
    async setName(raw) {
      const name = cleanName(raw);
      if (!name) throw new Error(BAD_NAME);
      const db = read();
      const user = db.users.find((u) => u.id === me(db));
      if (!user) throw new Error('Not signed in');
      user.name = name;
      write(db);
      return name;
    },
    async setChurch(raw) {
      const church = cleanChurch(raw);
      const db = read();
      const user = db.users.find((u) => u.id === me(db));
      if (!user) throw new Error('Not signed in');
      user.church = church;
      write(db);
      return church;
    },
    async listEntries() {
      const db = read();
      const id = me(db);
      const waiting = (db.notices ?? []).filter((n) => n.user_id === id);
      if (waiting.length) {
        for (const n of waiting) db.entries.push({ id: n.id, user_id: id, subject: n.subject, note: n.note, points: n.points, tags: [], created_at: n.day });
        db.notices = (db.notices ?? []).filter((n) => n.user_id !== id);
        write(db);
      }
      return db.entries
        .filter((e) => e.user_id === id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(({ user_id: _u, ...e }) => e);
    },
    async addEntry(input, keep) {
      const db = read();
      const entry = { ...input, id: keep?.id ?? uid(), created_at: keep?.created_at ?? new Date().toISOString() };
      db.entries.push({ ...entry, user_id: writer(db) });
      write(db);
      return entry;
    },
    async editEntry(id, edit) {
      const db = read();
      const owner = writer(db);
      const entry = db.entries.find((e) => e.id === id && e.user_id === owner);
      if (!entry) throw new Error('That note is gone.');
      Object.assign(entry, { subject: edit.subject, note: edit.note, tags: edit.tags });
      const pin = db.shared?.[owner];
      if (pin?.entry_id === id) Object.assign(pin, { subject: edit.subject, note: edit.note, tags: edit.tags });
      write(db);
    },
    async removeEntry(id) {
      const db = read();
      const owner = me(db);
      db.entries = db.entries.filter((e) => !(e.id === id && e.user_id === owner));
      if (db.shared?.[owner]?.entry_id === id) delete db.shared[owner]; // its pin goes with it
      write(db);
    },
    async activity(userId) {
      return dayStats(read().entries.filter((e) => e.user_id === userId));
    },
    async sharedNote(userId) {
      const db = read();
      const pin = db.shared?.[userId];
      return pin && db.entries.some((e) => e.id === pin.entry_id && e.user_id === userId) ? pin : null;
    },
    async shareNote(entry) {
      const db = read();
      const owner = writer(db);
      const saved = db.entries.find((e) => e.id === entry.id && e.user_id === owner);
      if (!saved) throw new Error('You can only pin your own notes.');
      const before = db.shared?.[owner];
      const pin: SharedNote = {
        entry_id: saved.id,
        subject: entry.subject,
        note: entry.note,
        tags: entry.tags,
        points: saved.points,
        written_at: saved.created_at,
        shared_at: before?.entry_id === saved.id ? before.shared_at : new Date().toISOString(),
      };
      db.shared = { ...db.shared, [owner]: pin };
      write(db);
      return pin;
    },
    async unshareNote() {
      const db = read();
      const owner = me(db);
      if (db.shared) delete db.shared[owner];
      write(db);
    },
    async desk() {
      const db = read();
      return readDesk(db.desks?.[me(db)]);
    },
    async saveDesk(desk) {
      const db = read();
      db.desks = { ...db.desks, [writer(db)]: desk };
      write(db);
    },
    async adminUsers() {
      const db = read();
      if (!db.users.find((u) => u.id === db.session)?.is_admin) throw new Error('Admins only');
      return db.users.map((u) => ({ ...toProfile(db, u), email: u.email ?? null }));
    },
    async released() {
      return (read().released ?? []).filter(isRelease);
    },
    async setReleased(what, on) {
      const db = read();
      if (!db.users.find((u) => u.id === db.session)?.is_admin) throw new Error('Admins only');
      const rest = (db.released ?? []).filter((r) => r !== what);
      db.released = on ? [...rest, what] : rest;
      write(db);
    },
    async wateringState(tree) {
      const db = read();
      return waterOut(db) ? waterState(db, tree) : null;
    },
    async water(tree) {
      const db = read();
      const id = writer(db);
      if (!waterOut(db)) throw new Error("Watering isn't out yet.");
      const friend = db.users.find((u) => u.id === tree);
      const now = waterState(db, tree);
      const refused: Refused | null = !friend || tree === id || db.bans?.[tree] ? 'no' : !now.left ? 'spent' : null;
      if (refused) return { ...now, refused };
      db.waterings = [...(db.waterings ?? []), { giver: id, tree, at: new Date().toISOString() }];
      write(db);
      return { ...waterState(db, tree), refused };
    },
    async notifyWatered() {},
    async pushKey() {
      throw new Error(NEEDS_PUSH);
    },
    async savePush() {},
    async forgetPush() {},
    async testPush() {
      return 0;
    },
    // Trial mode counts the Christmas event on the device: the days it was opened, and its notes.
    async checkIn() {
      const db = read();
      const id = me(db);
      const today = dayOf(new Date());
      const mine = db.checkIns?.[id] ?? [];
      if (eventOn() && !db.released?.includes('christmas_ended') && !mine.includes(today)) {
        db.checkIns = { ...db.checkIns, [id]: [...mine, today] };
        write(db);
      }
      return localProgress(read(), id);
    },
    async eventProgress() {
      const db = read();
      return localProgress(db, me(db));
    },
    async claimTask(task) {
      const db = read();
      const id = me(db);
      const t = TASKS.find((x) => x.id === task);
      if (!t) throw new Error("There's no such task.");
      if (db.released?.includes('christmas_ended')) throw new Error(EVENT_ENDED);
      const p = localProgress(db, id);
      if (!wonBy([t], p.days).length) throw new Error(TASK_NOT_DONE);
      db.owned = { ...db.owned, [id]: [...new Set([...p.owned, ...t.items])] };
      write(db);
      return localProgress(read(), id);
    },
    // Trial mode never sends notes anywhere, so there is nothing to lock.
    async noteLock() {
      return { open: true, recoveryKey: null };
    },
    async unlock() {
      return { recoveryKey: null };
    },
    async recover() {},
    async startOver() {
      throw new Error('Trial mode keeps notes in this browser only.');
    },
    async newRecoveryKey() {
      throw new Error('Trial mode keeps notes in this browser only.');
    },
    // Trial mode keeps no recovery keys (notes never leave this browser).
    async myRecoveryRequest() {
      return null;
    },
    async requestRecoveryKey() {
      throw new Error('Trial mode keeps notes in this browser only.');
    },
    async deliveredRecoveryKey() {
      return null;
    },
    async adminRecoveryBackups() {
      return [];
    },
    async adminRecoveryRequests() {
      return [];
    },
    async adminSendRecoveryKey() {
      throw new Error('Trial mode keeps notes in this browser only.');
    },
    async adminDeclineRecovery() {},
    async supportMessages(memberId) {
      const db = read();
      if (memberId) admin(db);
      const who = memberId ?? me(db);
      return (db.support ?? []).filter((m) => m.member_id === who);
    },
    async sendSupportMessage(body, memberId) {
      const db = read();
      if (memberId) admin(db);
      const text = body.trim();
      if (!text || text.length > SUPPORT_LIMIT) throw new Error(BAD_MESSAGE);
      const msg: SupportMessage = { id: uid(), member_id: memberId ?? me(db), from_admin: !!memberId, body: text, created_at: new Date().toISOString(), read_at: null };
      db.support = [...(db.support ?? []), msg];
      write(db);
      return msg;
    },
    async supportThreads() {
      const db = read();
      admin(db);
      return threadsOf(
        [...(db.support ?? [])].reverse().map((m) => {
          const w = who(db, m.member_id);
          return { ...m, display_name: w.display_name, username: w.username };
        }),
      );
    },
    async markSupportRead(memberId) {
      const db = read();
      if (memberId) admin(db);
      const whose = memberId ?? me(db);
      const now = new Date().toISOString();
      for (const m of db.support ?? []) if (m.member_id === whose && m.from_admin === !memberId && !m.read_at) m.read_at = now;
      write(db);
    },
    async supportUnread() {
      const db = read();
      const id = me(db);
      const isAdmin = !!db.users.find((u) => u.id === id)?.is_admin;
      return (db.support ?? []).filter((m) => !m.read_at && (isAdmin ? !m.from_admin : m.member_id === id && m.from_admin)).length;
    },
    async reportWords({ subject, note, words }) {
      try {
        const db = read();
        const user_id = me(db);
        db.reports = [
          { id: uid(), user_id, subject: subject.slice(0, 200), note: note.slice(0, 20000), words: words.slice(0, 20), status: 'open' as const, created_at: new Date().toISOString() },
          ...(db.reports ?? []),
        ].slice(0, 300);
        write(db);
      } catch {
        /* the note is refused anyway */
      }
    },
    async myBan() {
      const db = read();
      const id = me(db);
      const ban = db.bans?.[id];
      if (!ban) return null;
      const mine = (db.appeals ?? []).filter((a) => a.user_id === id && a.created_at >= ban.banned_at);
      const last = mine[0];
      return {
        ...ban,
        appeal: last ? { message: last.message, status: last.status, created_at: last.created_at, decided_at: last.decided_at } : null,
        appealsLeft: Math.max(0, APPEALS_PER_BAN - mine.length),
      };
    },
    async sendAppeal(message) {
      const db = read();
      const id = me(db);
      const ban = db.bans?.[id];
      if (!ban) throw new Error(NOT_BANNED);
      const mine = (db.appeals ?? []).filter((a) => a.user_id === id && a.created_at >= ban.banned_at);
      if (mine.some((a) => a.status === 'pending')) throw new Error('Your appeal is already waiting for the admin.');
      if (mine.length >= APPEALS_PER_BAN) throw new Error('You have sent the most appeals for this ban.');
      const text = message.trim().slice(0, 1000);
      if (!text) throw new Error('Write your appeal first.');
      db.appeals = [{ id: uid(), user_id: id, message: text, words: ban.words, status: 'pending' as const, created_at: new Date().toISOString(), decided_at: null }, ...(db.appeals ?? [])];
      write(db);
    },
    async adminReports() {
      const db = read();
      admin(db);
      return (db.reports ?? []).map((r) => ({ ...r, ...who(db, r.user_id) }));
    },
    async adminAppeals() {
      const db = read();
      admin(db);
      const all = (db.appeals ?? []).map((a) => ({ ...a, ...who(db, a.user_id) }));
      return [...all.filter((a) => a.status === 'pending'), ...all.filter((a) => a.status !== 'pending')];
    },
    async adminBan(userId, words) {
      const db = read();
      admin(db);
      if (db.users.find((u) => u.id === userId)?.is_admin) throw new Error(ADMIN_UNBANNABLE);
      db.bans = { ...db.bans, [userId]: { words: words.slice(0, 20), banned_at: new Date().toISOString() } };
      for (const r of db.reports ?? []) if (r.user_id === userId && r.status === 'open') r.status = 'banned';
      write(db);
    },
    async adminUnban(userId) {
      const db = read();
      admin(db);
      if (db.bans) delete db.bans[userId];
      for (const a of db.appeals ?? [])
        if (a.user_id === userId && a.status === 'pending') Object.assign(a, { status: 'accepted', decided_at: new Date().toISOString() });
      write(db);
    },
    async dismissReport(id) {
      const db = read();
      admin(db);
      const r = (db.reports ?? []).find((x) => x.id === id && x.status === 'open');
      if (r) r.status = 'dismissed';
      write(db);
    },
    async blockedWords() {
      return read().blockedWords ?? FILE_WORDS;
    },
    async addBlockedWord({ word, anywhere }) {
      const db = read();
      admin(db);
      const w = cleanWord(word);
      db.blockedWords = [...(db.blockedWords ?? FILE_WORDS).filter((b) => b.word !== w), { word: w, anywhere }].sort((a, b) => a.word.localeCompare(b.word));
      write(db);
    },
    async removeBlockedWord(word) {
      const db = read();
      admin(db);
      db.blockedWords = (db.blockedWords ?? FILE_WORDS).filter((b) => b.word !== word);
      write(db);
    },
    async decideAppeal(id, accept) {
      const db = read();
      admin(db);
      const a = (db.appeals ?? []).find((x) => x.id === id && x.status === 'pending');
      if (!a) return;
      Object.assign(a, { status: accept ? 'accepted' : 'rejected', decided_at: new Date().toISOString() });
      if (accept && db.bans) delete db.bans[a.user_id];
      write(db);
    },
  };
}

export const backend: Backend = supabase ? cloud() : local();
