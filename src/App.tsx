import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { backend, NEEDS_COVERS, NEEDS_EVENT, type AdminUser, type Entry, type EntryEdit, type EntryInput, type NoteLock, type Profile, type SharedNote } from './lib/backend';
import { ARRIVALS, dayKey, dayStats, dayStreak, stageFor, type DayStat } from './lib/growth';
import { LEAVES_HOLD_DAYS, dayOf, daysIdle, lastDayOf } from './lib/streak';
import { errorText, strings, useLang, useT } from './lib/i18n';
import LangSwitch from './components/LangSwitch';
import type { Period } from './scene/engine';
import Hero, { type HeroHandle } from './components/Hero';
import Heatmap from './components/Heatmap';
import { Composer, Notes } from './components/Diary';
import AuthScreen from './components/AuthScreen';
import TreePicker from './components/TreePicker';
import InstallDialog from './components/InstallDialog';
import { DownloadLinks } from './components/Downloads';
import UpdateNotice from './components/UpdateNotice';
import { markUpdatesSeen, unseenUpdate, updatesFor } from './lib/updates';
import ChristmasTeaser, { useChristmasMenuLabel } from './components/ChristmasTeaser';
import ChristmasEvent, { useEventWords } from './components/ChristmasEvent';
import EventButtons, { type ShowWhere } from './components/EventButtons';
import { christmasOn, markRevealSeen, markTeaserSeen, revealDue, teaserDue } from './lib/christmas';
import { TASKS, coverItem, taskFor, taskProgress, type EventItem, type EventProgress } from './lib/event';
import Letter, { useLetterMenuLabel } from './components/Letter';
import { letterDue, markLetterSeen } from './lib/letter';
import NoticeCards, { type NoticeId } from './components/NoticeCards';
import { markRecoveryCardSeen, recoveryCardDue } from './lib/recovery-card';
import { maintenanceAhead, maintenanceDue, markMaintenanceSeen } from './lib/maintenance';
import { RecoveryDialog, UnlockPanel } from './components/Unlock';
import UsernameDialog from './components/UsernameDialog';
import ProfilePanel from './components/ProfilePanel';
import { VerifiedBadge } from './components/VerifiedBadge';
import { PinnedNote } from './components/SharedNote';
import { Avatar } from './components/Avatar';
import { StatusDot } from './components/StatusDot';
import { useOnlineRoom } from './lib/presence';
import MenuFolder, { useFolderOpen } from './components/MenuFolder';
import ComingSoon from './components/ComingSoon';
import DecorationsPanel from './components/Decorations';
import CustomizePanel from './components/Customize';
import { Cover } from './components/Cover';
import { keepLocalCover, localCover, readCover, type CoverId } from './lib/covers';
import { ChurchLine } from './components/Church';
import { decorPending, decorValue, fromProfile, markDecorPending, readTreeDecor, releasedDecor, sameDecor, showsAnything } from './lib/shared-decor';
import { hasKeptBalls, keepBalls, readBalls, type Balls } from './lib/balls';
import { DECOS, ORNAMENTS, RELEASE_OF, hasKeptDecos, keepDecos, readDecos, type Deco, type Decos, type Ornament } from './lib/decor';
import { hasKeptLights, keepLights, readLights, type Lights } from './lib/lights';
import { DECOR_RELEASES, EVENT_RELEASES, EVENT_TAKE_BACK, canHave, canUse, christmasEventOn, keepReleased, lastReleased, type Release } from './lib/releases';
import { speciesOf } from './scene/species';
import { isStandalone, useInstall, type InstallView } from './lib/install';
import Landing from './pages/landing';
import Developer from './pages/developer';
import { navigate, usePage } from './lib/route';
import { clearSnapshots, readSnapshot, writeSnapshot } from './lib/cache';
import { clearDraft } from './lib/draft';
import { addToOutbox, asEntry, clearOutbox, editInOutbox, isOffline, readOutbox, removeFromOutbox, withPending, withTimeout } from './lib/outbox';
import { previewVisit, useVisit, VISIT_MULTIPLIER } from './lib/visit';
import { starMode, starPoints, STAR_MULTIPLIER, useStarlight } from './lib/starlight';
import { StarButton } from './components/Starlight';
import { useVisitText } from './components/Visitor';
import { WaterButton, WateringAdmin, useWaterWords } from './components/Watering';
import { NotificationCard, NotificationSwitch } from './components/Notifications';
import { type PourResult, type WaterState } from './lib/watering';
import { markPushCardSeen, pushCardDue, usePush } from './lib/push';
import { applyOps, clearDeskOps, emptyDesk, keepDeskOps, loadDeskOps, readDesk, type Desk, type DeskOp } from './lib/folders';
import { useProfileCard } from './components/ProfileCard';
import { Banned, Moderation, ModerationAlert, useModerationCount } from './components/Moderation';
import { Inbox, RecoveryRequests, Support, useSupportUnread } from './components/Support';
import { checkBan, forgetBan, useBan } from './lib/ban';
import { loadBlockedWords } from './lib/blocked-words';

const cloud = backend.mode === 'cloud';

// ?hour=21 previews another time of day; ?tree=sakura previews another kind of tree.
const hourParam = (() => {
  const h = Number(new URLSearchParams(location.search).get('hour'));
  return location.search.includes('hour=') && h >= 0 && h < 24 ? h : undefined;
})();
const treeParam = new URLSearchParams(location.search).get('tree') ?? undefined;
// ?visit=now: Jesus visits when the page opens (trial mode only; see src/lib/visit.ts)
const visitPreview = previewVisit(!cloud);
const starPlan = starMode(!cloud); // in trial mode only ?star=now or ?star=clock brings it

const message = (err: unknown) =>
  err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Something went wrong.';

// Someone who isn't signed in first sees the landing page. Try now / Sign in open the form at
// #start / #signin, so the browser's Back returns to the landing page. The installed app, and
// anyone who was signed in during this visit (then signed out), go straight to the form.
type Door = 'landing' | 'signup' | 'signin';
const doorFromHash = (): Door => (location.hash === '#signin' ? 'signin' : location.hash === '#start' ? 'signup' : 'landing');
const plainUrl = () => location.pathname + location.search;

export default function App() {
  const t = useT();
  const page = usePage();
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [door, setDoor] = useState<Door>(doorFromHash);
  const [wasIn, setWasIn] = useState(false);

  useEffect(() => {
    backend.getUserId().then(setUserId);
    return backend.onAuth(setUserId);
  }, []);

  // Signed in: the blocked words (src/lib/profanity.ts), and whether this account is banned,
  // checked again each time the app comes back to the front.
  const ban = useBan();
  useEffect(() => {
    if (!userId) {
      if (userId === null) forgetBan();
      return;
    }
    void loadBlockedWords();
    void checkBan();
    const back = () => document.visibilityState === 'visible' && void checkBan();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [userId]);

  useEffect(() => {
    const follow = () => setDoor(doorFromHash());
    window.addEventListener('popstate', follow);
    window.addEventListener('hashchange', follow);
    return () => {
      window.removeEventListener('popstate', follow);
      window.removeEventListener('hashchange', follow);
    };
  }, []);

  // signed in: drop #start / #signin from the address
  useEffect(() => {
    if (!userId) return;
    setWasIn(true);
    if (location.hash) history.replaceState(null, '', plainUrl());
  }, [userId]);

  const openDoor = useCallback((next: 'signup' | 'signin') => {
    history.pushState({ door: next }, '', next === 'signin' ? '#signin' : '#start');
    setDoor(next);
    window.scrollTo({ top: 0 });
  }, []);

  const backToLanding = useCallback(() => {
    if (history.state?.door) return history.back(); // came from the landing page
    history.replaceState(null, '', plainUrl());
    setDoor('landing');
  }, []);

  if (userId === undefined) return <div className="splash">{t.planting}</div>;
  if (!userId) {
    if (page === 'developer') return <Developer />; // open to anyone, signed in or not
    const landing = !wasIn && !isStandalone();
    if (landing && door === 'landing') return <Landing onStart={openDoor} tree={treeParam} hour={hourParam} />;
    return <AuthScreen key={door} start={door === 'signin' ? 'signin' : 'signup'} onBack={landing ? backToLanding : undefined} />;
  }
  if (ban) {
    return (
      <Banned
        ban={ban}
        onSignOut={() => {
          clearSnapshots();
          void backend.signOut();
        }}
      />
    );
  }
  // Signed in, the garden stays open (just hidden) behind other pages, so coming back
  // keeps the tree where it was and any note being written.
  return (
    <>
      {page === 'developer' && <Developer />}
      <Garden key={userId} userId={userId} hidden={page !== 'home'} />
    </>
  );
}

type View = { kind: 'home' } | { kind: 'visit'; profile: Profile } | { kind: 'admin' } | { kind: 'moderation' } | { kind: 'support' } | { kind: 'inbox' };

function Garden({ userId, hidden }: { userId: string; hidden: boolean }) {
  const t = useT();
  // Start from the copy saved on this device last time, so the tree shows instantly.
  const [snap] = useState(() => (cloud ? readSnapshot(userId) : null));
  const [me, setMe] = useState<Profile | null>(snap?.me ?? null);
  const [profileFresh, setProfileFresh] = useState(false); // me is the profile itself now, not the copy from last time
  // notes waiting on this device to upload are shown with the saved ones
  const [entries, setEntries] = useState<Entry[]>(() =>
    cloud ? withPending((snap?.entries ?? []).filter((e) => !e.pending), readOutbox(userId)) : [],
  );
  const [people, setPeople] = useState<Profile[]>(snap?.people ?? []);
  const [loading, setLoading] = useState(!snap);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const syncing = useRef(false);
  const [view, setView] = useState<View>({ kind: 'home' });
  const [visitDays, setVisitDays] = useState<DayStat[] | null>(null); // null while loading
  const visitId = useRef<string | null>(null); // a late answer for a tree no longer shown is dropped
  // the note pinned to share, shown under the tree: yours, and the friend's being visited
  // (undefined while loading, null when none)
  const [myPin, setMyPin] = useState<SharedNote | null | undefined>(snap?.pin);
  const [visitPin, setVisitPin] = useState<SharedNote | null | undefined>(undefined);
  const [shareFocus, setShareFocus] = useState(0); // "Change" on your pinned note opens it in your profile
  const [menuOpen, setMenuOpen] = useState(false);
  const moderation = useModerationCount(!!me?.is_admin);
  const support = useSupportUnread(!!me);
  const [picking, setPicking] = useState(false);
  const [installHelp, setInstallHelp] = useState<InstallView | null>(null);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [updateAt, setUpdateAt] = useState<string>(); // the update the scroll opens at (left out: the top)
  const [updateUnseen, setUpdateUnseen] = useState(() => !!unseenUpdate());
  const [teaserUnseen, setTeaserUnseen] = useState(teaserDue); // the Christmas special's teaser
  const [teaserOpen, setTeaserOpen] = useState(false);
  const [letterUnseen, setLetterUnseen] = useState(letterDue); // the letter from the developer
  const [letterOpen, setLetterOpen] = useState(false);
  // notices from the developer, on cards like the letter's: the recovery key reminder, and the
  // database maintenance (src/components/NoticeCards.tsx)
  const [cardUnseen, setCardUnseen] = useState(() => recoveryCardDue(userId));
  const [maintUnseen, setMaintUnseen] = useState(() => maintenanceDue(userId));
  const [notices, setNotices] = useState<NoticeId[] | null>(null); // the cards showing
  const letterMenu = useLetterMenuLabel();
  const christmasMenu = useChristmasMenuLabel();
  const eventMenu = useEventWords().menu;
  const [nameLater, setNameLater] = useState(false);
  // whose profile the side menu shows in place of its links: yours, or a friend's (by id)
  const [profileOf, setProfileOf] = useState<string | null>(null);
  // Menu → Decorations: the Christmas lights, balls, star, candy canes, lanterns, snowman and gifts,
  // each the admin's only while it's tried out, until the admin releases it to everyone
  // (src/lib/lights.ts, src/lib/balls.ts, src/lib/decor.ts, src/lib/releases.ts). One hanging
  // decoration per tree, and any land ones with it. Shown in the menu in place of the links, like a
  // profile. Kept on this device.
  const [decorOpen, setDecorOpen] = useState(false);
  // Menu → Profile customization: your profile cover (src/lib/covers.ts), the admin's only until
  // released. Shown in the menu in place of the links. Kept on your profile so friends see it; the
  // device keeps it instead until the covers database update has been run.
  const [customOpen, setCustomOpen] = useState(false);
  const [deviceCover, setDeviceCover] = useState<CoverId | null>(() => localCover(userId));
  const [lights, setLights] = useState<Lights>(() => readLights(userId));
  const [balls, setBalls] = useState<Balls>(() => readBalls(userId));
  const [decos, setDecos] = useState<Decos>(() => readDecos(userId));
  const [released, setReleased] = useState<Release[]>(lastReleased);
  const [releasedReady, setReleasedReady] = useState(false); // asked the server at least once
  useEffect(() => keepReleased(released), [released]); // remembered for next time, and offline
  // The Christmas event (src/lib/event.ts): the tasks, your days, and what you've won (null until
  // counted). Until the admin releases it, members see the teaser; once it's out, the event takes
  // its place and opens by itself once for each member (the reveal).
  const [event, setEvent] = useState<EventProgress | null>(null);
  const [eventMissing, setEventMissing] = useState(false); // its database update hasn't been run
  const [eventOpen, setEventOpen] = useState(false);
  const [revealUnseen, setRevealUnseen] = useState(() => revealDue(userId));
  const eventOut = released.includes('christmas_event');
  const eventEnded = released.includes('christmas_ended'); // by the admin: the tasks go, what's been claimed stays
  const eventLive = christmasEventOn(released);
  const teaserOn = christmasOn() && !eventOut && !eventEnded; // the teaser, until the event is out
  const install = useInstall();
  useOnlineRoom(userId); // the green / yellow / red dots beside people (src/lib/presence.ts)
  const askedTree = useRef(false);
  const hero = useRef<HeroHandle>(null);
  // Notes are encrypted; null while checking whether this device has the key to read them.
  const [lock, setLock] = useState<NoteLock | null>(null);
  const locked = useRef(true); // the same, for the upload loop (nothing uploads until unlocked)
  const [lockedDays, setLockedDays] = useState<DayStat[]>([]); // progress squares while locked
  const [recovery, setRecovery] = useState<{ code: string | null } | null>(null);
  const closeRecovery = useCallback(() => setRecovery(null), []);
  // Note folders (src/lib/folders.ts). `deskBase` is the desk as last loaded or saved; changes
  // not saved yet wait in `deskOps` (and on this device), and what shows is the two together.
  const deskBase = useRef<Desk>(snap?.desk ? readDesk(snap.desk) : emptyDesk());
  const deskOps = useRef<DeskOp[]>(loadDeskOps(userId));
  const deskBusy = useRef(false);
  const [desk, setDesk] = useState<Desk>(() => applyOps(deskBase.current, deskOps.current));

  const loadPeople = useCallback(() => backend.listProfiles().then(setPeople), []);
  // if it can't load (offline), what this device saw last stays
  const loadReleased = useCallback(
    () =>
      backend.released().then((r) => {
        setReleased(r);
        setReleasedReady(true);
      }, () => {}),
    [],
  );

  // Opening the app counts as a day logged in (the database writes the day, by its own clock);
  // later, each saved note may finish a task, so the count is fetched again. Asked after the event
  // too: what you've claimed comes with it, and that's yours for good.
  const checkedIn = useRef(false);
  const countEvent = useCallback(() => {
    const first = !checkedIn.current;
    checkedIn.current = true;
    (first ? backend.checkIn() : backend.eventProgress()).then(
      (p) => {
        setEvent(p);
        setEventMissing(false);
      },
      (err) => {
        if (err instanceof Error && err.message === NEEDS_EVENT) setEventMissing(true);
      },
    );
  }, []);
  const savedNotes = entries.filter((e) => !e.pending).length;
  useEffect(countEvent, [savedNotes, eventOpen, countEvent]);
  // Claim on a finished task (the tasks button beside the tree, or the event page): the database
  // checks the task, then its items are yours. Returns why it couldn't, or null.
  const claimTask = useCallback(async (task: string): Promise<string | null> => {
    try {
      setEvent(await backend.claimTask(task));
      return null;
    } catch (err) {
      return message(err);
    }
  }, []);

  const loadNotes = useCallback(
    () =>
      backend.listEntries().then((list) => {
        if (!cloud) return setEntries(list);
        const ids = new Set(list.map((e) => e.id));
        for (const n of readOutbox(userId)) if (ids.has(n.id)) removeFromOutbox(userId, n.id); // uploaded before
        setEntries(withPending(list, readOutbox(userId)));
      }),
    [userId],
  );

  const loadDesk = useCallback(
    () =>
      backend.desk().then((d) => {
        deskBase.current = d;
        setDesk(applyOps(d, deskOps.current));
      }),
    [],
  );

  /**
   * Save folder changes: load the desk, apply the waiting changes, save it. Loading first
   * keeps changes made on another device in between. Offline they wait; safe to call often.
   */
  const flushDesk = useCallback(async () => {
    if (deskBusy.current || locked.current || !deskOps.current.length) return;
    if (cloud && navigator.onLine === false) return;
    deskBusy.current = true;
    try {
      while (deskOps.current.length) {
        const ops = deskOps.current;
        const next = applyOps(await withTimeout(backend.desk(), 15000), ops);
        await withTimeout(backend.saveDesk(next), 15000);
        deskBase.current = next;
        deskOps.current = deskOps.current.slice(ops.length); // keep any made while saving
        keepDeskOps(userId, deskOps.current);
        setDesk(applyOps(next, deskOps.current));
      }
    } catch (err) {
      if (!(cloud && isOffline(err))) {
        // refused (e.g. the folders update isn't run yet): show what is really saved
        deskOps.current = [];
        keepDeskOps(userId, []);
        setDesk(deskBase.current);
        setError(message(err));
      }
    } finally {
      deskBusy.current = false;
    }
  }, [userId]);

  /** Upload notes written offline, oldest first. Safe to call often. */
  const syncNow = useCallback(async () => {
    if (!cloud || syncing.current || locked.current || navigator.onLine === false) return;
    const waiting = readOutbox(userId);
    if (!waiting.length) return;
    syncing.current = true;
    let uploaded = 0;
    try {
      for (const { id, created_at, ...input } of waiting) {
        try {
          let saved = await withTimeout(backend.addEntry(input, { id, created_at }), 15000);
          // edited while it was uploading: save the newer words too before letting it go
          const now = readOutbox(userId).find((n) => n.id === id);
          if (now && (now.subject !== saved.subject || now.note !== saved.note)) {
            const edit = { subject: now.subject, note: now.note, tags: now.tags };
            await withTimeout(backend.editEntry(id, edit), 15000);
            saved = { ...saved, ...edit };
          }
          removeFromOutbox(userId, id);
          setEntries((list) => list.map((e) => (e.id === id ? saved : e)));
          uploaded++;
        } catch (err) {
          if (!isOffline(err)) setError(strings().offlineUploadFailed(errorText(strings(), message(err))));
          break; // try again later
        }
      }
    } finally {
      syncing.current = false;
      if (uploaded) {
        setNotice(strings().offlineSaved(uploaded));
        loadPeople().catch(() => {});
      }
    }
  }, [userId, loadPeople]);

  useEffect(() => {
    const notes = backend.noteLock().then((s) => {
      setLock(s);
      locked.current = !s.open;
      if (s.open) {
        if (s.recoveryKey) {
          setRecovery({ code: s.recoveryKey }); // just made at sign-up: show it once
          markRecoveryCardSeen(userId); // so the reminder about it doesn't follow
          setCardUnseen(false);
        }
        // folders are extra: if they can't load, the last-seen copy stays
        loadDesk()
          .then(flushDesk)
          .catch(() => {});
        return loadNotes();
      }
      // can't read the notes here yet: show the tree and squares from the server's counts
      setEntries([]);
      return backend.activity(userId).then(setLockedDays);
    });
    // Offline, these requests can take ~30 s to fail; the tree from last time is already
    // showing, so say so sooner. (Anything that does arrive later is still used.)
    // the pinned note is extra: if it can't load, the last-seen copy (or none) stays
    backend.sharedNote(userId).then(setMyPin, () => setMyPin((p) => (p === undefined ? null : p)));
    void loadReleased();
    const fresh = backend.profile(userId).then((p) => {
      setMe(p);
      setProfileFresh(true);
    });
    withTimeout(Promise.all([fresh, notes, loadPeople()]), 10000)
      .then(() => syncNow())
      .catch((err) => setError(snap ? strings().showingCached : message(err)))
      .finally(() => setLoading(false));
  }, [userId, loadPeople, loadNotes, loadDesk, flushDesk, snap, syncNow, loadReleased]);

  function unlocked(recoveryKey: string | null) {
    setLock({ open: true, recoveryKey: null });
    locked.current = false;
    if (recoveryKey) {
      setRecovery({ code: recoveryKey });
      markRecoveryCardSeen(userId); // just made and shown: no reminder about it
      setCardUnseen(false);
    }
    setLoading(true);
    loadDesk()
      .then(flushDesk)
      .catch(() => {});
    loadNotes()
      .then(() => syncNow())
      .catch((err) => setError(message(err)))
      .finally(() => setLoading(false));
  }

  // keep trying while notes are waiting: when the connection returns, when the app is
  // reopened, and every half minute
  useEffect(() => {
    if (!cloud) return;
    const sync = () => {
      void syncNow();
      void flushDesk();
      void loadReleased(); // so a member gets what the admin has just released
    };
    const onVisible = () => document.visibilityState === 'visible' && sync();
    window.addEventListener('online', sync);
    document.addEventListener('visibilitychange', onVisible);
    const t = setInterval(sync, 30000);
    return () => {
      window.removeEventListener('online', sync);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(t);
    };
  }, [syncNow, flushDesk, loadReleased]);

  useEffect(() => {
    if (cloud && me) writeSnapshot(userId, { me, entries, people, pin: myPin, desk });
  }, [userId, me, entries, people, myPin, desk]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  function signOut() {
    const waiting = cloud ? readOutbox(userId).length : 0;
    if (waiting && !window.confirm(t.signOutConfirm(waiting))) return;
    clearSnapshots();
    clearOutbox(userId);
    clearDraft(userId);
    clearDeskOps(userId);
    backend.signOut();
  }

  /** Menu → Downloads. */
  function download(view: InstallView) {
    setMenuOpen(false);
    if (install.promptsFor(view)) void install.prompt();
    else setInstallHelp(view);
  }
  /** Notifications on an iPhone need Rooted on the Home Screen first: how to do that. */
  const installApp = () => download('ios');

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 8000);
    return () => clearTimeout(t);
  }, [error]);

  // First visit: ask which tree to grow (once).
  useEffect(() => {
    if (me && me.tree == null && !askedTree.current) {
      askedTree.current = true;
      setPicking(true);
    }
  }, [me]);

  async function chooseTree(tree: string) {
    setPicking(false);
    if (!me || me.tree === tree) return;
    const before = me.tree;
    setMe({ ...me, tree });
    setPeople((list) => list.map((p) => (p.id === me.id ? { ...p, tree } : p)));
    try {
      await backend.setTree(tree);
      hero.current?.sparkle();
    } catch (err) {
      setMe((m) => (m ? { ...m, tree: before } : m));
      setError(message(err));
    }
  }

  // The picker saves on every press, so saves go one after another (the last press wins on
  // the server too). A failed save shows what is really saved, unless a newer press follows.
  const avatarQueue = useRef<Promise<void>>(Promise.resolve());
  const avatarSaved = useRef<string | null | undefined>(undefined);
  const avatarLatest = useRef(0);
  function chooseAvatar(avatar: string | null) {
    if (!me) return;
    const id = me.id;
    if (avatarSaved.current === undefined) avatarSaved.current = me.avatar ?? null;
    const show = (a: string | null) => {
      setMe((m) => (m ? { ...m, avatar: a } : m));
      setPeople((list) => list.map((p) => (p.id === id ? { ...p, avatar: a } : p)));
    };
    show(avatar);
    const turn = ++avatarLatest.current;
    avatarQueue.current = avatarQueue.current.then(async () => {
      try {
        await backend.setAvatar(avatar);
        avatarSaved.current = avatar;
      } catch (err) {
        if (turn === avatarLatest.current) {
          show(avatarSaved.current ?? null);
          setError(message(err));
        }
      }
    });
  }

  const closePicker = useCallback(() => {
    // closing the first-visit picker keeps the oak
    if (me && me.tree == null) chooseTree('oak');
    else setPicking(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);
  const closeUpdates = useCallback(() => {
    setUpdatesOpen(false);
    setUpdateAt(undefined);
  }, []);
  const closeTeaser = useCallback(() => setTeaserOpen(false), []);
  const closeEvent = useCallback(() => setEventOpen(false), []);
  // the Christmas page still to open by itself: the teaser, or once the event is out, the event
  const xmasUnseen = eventLive ? revealUnseen : teaserOn && teaserUnseen;

  // Accounts made with an email before usernames pick one once (null: not yet; undefined:
  // the usernames migration isn't run, so don't ask). The admin keeps the email.
  const needsName = !!me && !me.is_admin && me.username === null && !nameLater;

  // The letter from the developer (a thank-you, then the Christmas special) opens by itself once,
  // the first time the garden opens in this browser or the installed app, after whatever asks
  // first (see below), and before the newest update. Its Christmas card opens the teaser, so the
  // teaser doesn't open by itself as well. A brand-new account sees it once they've chosen a tree.
  useEffect(() => {
    if (!letterUnseen || !me || me.tree == null || hidden || needsName || picking || recovery || installHelp || updatesOpen || teaserOpen || notices) return;
    markLetterSeen();
    setLetterUnseen(false);
    setLetterOpen(true);
    markTeaserSeen();
    setTeaserUnseen(false);
  }, [letterUnseen, me, hidden, needsName, picking, recovery, installHelp, updatesOpen, teaserOpen, notices]);
  const closeLetter = useCallback(() => setLetterOpen(false), []);

  // The notices from the developer open by themselves, on cards like the letter's, once for each
  // member in the cloud: the database maintenance until it's over (src/lib/maintenance.ts), and the
  // recovery key reminder once the notes are unlocked on this device (src/lib/recovery-card.ts).
  // After the letter, and before the Christmas pages and the update notice. Those wait for them,
  // and while the app is still finding out whether the notes are unlocked, they wait for that too
  // (so both cards come together, and always in this order).
  // (only for a moment: offline with the notes locked, finding out can take half a minute)
  const [lockWaitOver, setLockWaitOver] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setLockWaitOver(true), 2000);
    return () => window.clearTimeout(timer);
  }, []);
  const lockKnown = !cloud || lock !== null || lockWaitOver;
  const settled = cloud && !!me && me.tree != null;
  const cardWaiting = settled && cardUnseen && !!lock?.open;
  const maintWaiting = settled && maintUnseen && maintenanceAhead();
  const cardFirst = !lockKnown || cardWaiting || maintWaiting || !!notices;
  useEffect(() => {
    if (!lockKnown || !(cardWaiting || maintWaiting) || notices) return;
    if (hidden || needsName || picking || recovery || installHelp || updatesOpen || teaserOpen || eventOpen) return;
    if (letterUnseen || letterOpen) return;
    const cards: NoticeId[] = [];
    if (maintWaiting) {
      markMaintenanceSeen(userId);
      setMaintUnseen(false);
      cards.push('maintenance');
    }
    if (cardWaiting) {
      markRecoveryCardSeen(userId);
      setCardUnseen(false);
      cards.push('recovery');
    }
    setNotices(cards);
  }, [lockKnown, cardWaiting, maintWaiting, notices, userId, hidden, needsName, picking, recovery, installHelp, updatesOpen, teaserOpen, eventOpen, letterUnseen, letterOpen]);
  const closeNotices = useCallback(() => setNotices(null), []);
  // the recovery card's button opens Menu → More → Recovery key's window, ready to make a new key
  const makeKeyFromCard = useCallback(() => {
    setNotices(null);
    setRecovery({ code: null });
  }, []);

  // The Christmas special's teaser opens by itself, once, as the garden opens, after whatever asks
  // first (see below), and before the newest update. A brand-new account sees it once they've
  // chosen their tree. (Unless the letter opens first: see above.)
  useEffect(() => {
    if (!teaserOn) return; // once it's out, the event itself opens instead (below)
    if (!teaserUnseen || !me || me.tree == null || hidden || needsName || picking || recovery || installHelp || updatesOpen) return;
    if (letterUnseen || letterOpen || cardFirst) return;
    markTeaserSeen();
    setTeaserUnseen(false);
    setTeaserOpen(true);
  }, [teaserOn, teaserUnseen, me, hidden, needsName, picking, recovery, installHelp, updatesOpen, letterUnseen, letterOpen, cardFirst]);

  // Once the admin has released the Christmas event, it opens by itself once for each member (the
  // teaser's items revealed), as the garden opens: signing in, a new account once its tree is
  // chosen, or opening the app while signed in. After the letter, and before the update notice.
  useEffect(() => setRevealUnseen(revealDue(userId)), [userId, eventOut]);
  useEffect(() => {
    if (!eventLive || !revealUnseen || !me || me.tree == null || hidden || needsName || picking || recovery || installHelp || updatesOpen || teaserOpen) return;
    if (letterUnseen || letterOpen || cardFirst) return;
    markRevealSeen(userId);
    setRevealUnseen(false);
    setEventOpen(true);
  }, [eventLive, revealUnseen, userId, me, hidden, needsName, picking, recovery, installHelp, updatesOpen, teaserOpen, letterUnseen, letterOpen, cardFirst]);
  // an update about something being tried out (the event, Starlight) shows, and opens by itself,
  // only once it's out: looked at again whenever the updates someone can see change
  const updatesOut = updatesFor(released).map((u) => u.id).join();
  useEffect(() => setUpdateUnseen(!!unseenUpdate(released)), [updatesOut]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new update opens by itself, once, as the garden opens (signing in, or opening the app),
  // after whatever asks first: a username, the first tree, the recovery key, or another page
  // (it waits until the tree is showing), and after the Christmas teaser has been closed. A
  // brand-new account skips it, since everything is new to them, and is shown the next one.
  useEffect(() => {
    if (!updateUnseen || !me || hidden || needsName || picking || recovery || installHelp) return;
    if (teaserOpen || eventOpen || (xmasUnseen && me.tree != null)) return;
    if (letterOpen || (letterUnseen && me.tree != null)) return; // after the letter, too
    if (cardFirst) return; // and after the notices from the developer
    // at the one that's new: the newest, or an older one whose release has just come out
    const fresh = unseenUpdate(released);
    markUpdatesSeen(released);
    setUpdateUnseen(false);
    if (me.tree == null) return;
    setUpdateAt(fresh && fresh !== updatesFor(released)[0].id ? fresh : undefined);
    setUpdatesOpen(true);
  }, [updateUnseen, me, hidden, needsName, picking, recovery, installHelp, teaserOpen, eventOpen, xmasUnseen, letterOpen, letterUnseen, released, cardFirst]);

  /** A username added (older email accounts) or changed; the display name may follow it. */
  function namePicked(username: string, displayName?: string) {
    const change = (p: Profile) => ({ ...p, username, display_name: displayName ?? p.display_name });
    setMe((m) => (m ? change(m) : m));
    setPeople((list) => list.map((p) => (p.id === userId ? change(p) : p)));
    setNotice(t.usernameSaved(username));
  }
  /** Your name changed (Menu → My profile → Your name): it shows everywhere straight away. */
  function nameChanged(name: string) {
    const change = (p: Profile) => ({ ...p, display_name: name });
    setMe((m) => (m ? change(m) : m));
    setPeople((list) => list.map((p) => (p.id === userId ? change(p) : p)));
    setNotice(t.nameSaved(name));
  }
  /** Your church (src/lib/church.ts), empty for none: it shows everywhere straight away. Returns why it couldn't be saved, or null. */
  async function saveChurch(text: string): Promise<string | null> {
    try {
      const church = await backend.setChurch(text);
      setMe((m) => (m ? { ...m, church } : m));
      setPeople((list) => list.map((p) => (p.id === userId ? { ...p, church } : p)));
      return null;
    } catch (err) {
      return message(err);
    }
  }
  // members get it once its database update has been run (until then saving tells the admin to run it)
  const changeChurch = me && (me.church !== undefined || me.is_admin) ? saveChurch : undefined;
  const closeProfile = useCallback(() => setProfileOf(null), []);
  const closeDecor = useCallback(() => setDecorOpen(false), []);
  // on a phone the menu closes over the page; it opens again on the links, not the profile
  const closeMenu = () => {
    setMenuOpen(false);
    setProfileOf(null);
    setDecorOpen(false);
    setCustomOpen(false);
  };
  const lightsOut = released.includes('christmas_lights'); // released to everyone
  const ballsOut = released.includes('christmas_balls');
  // a member has a Christmas item once it's released AND they've won it (the admin has them all)
  const owned = new Set<EventItem>(event?.owned ?? []);
  const hasLights = canUse(me, cloud, lightsOut, owned.has('christmas_lights'));
  const hasBalls = canUse(me, cloud, ballsOut, owned.has('christmas_balls'));
  // the star, candy canes, lanterns, snowman and gifts: which are released, and which this person has
  const decoOut = Object.fromEntries(DECOS.map((d) => [d, released.includes(RELEASE_OF[d])])) as Record<Deco, boolean>;
  const hasDeco = Object.fromEntries(DECOS.map((d) => [d, canUse(me, cloud, decoOut[d], owned.has(RELEASE_OF[d] as EventItem))])) as Record<Deco, boolean>;
  const hasDecor = hasLights || hasBalls || DECOS.some((d) => hasDeco[d]);
  const releasedCount = DECOR_RELEASES.filter((r) => released.includes(r)).length;
  // profile covers: one switch for all of them. Nobody else sees any cover until they're out.
  const coversOut = released.includes('profile_covers');
  const hasCovers = canHave(me, cloud, coversOut);
  const coverDeviceOnly = cloud && !!me && me.cover === undefined; // the database has no covers yet
  const myCover: CoverId | null = me && me.cover !== undefined ? readCover(me.cover) : deviceCover;
  // someone's cover: null for none, undefined while they can't have one yet (their card says "Soon")
  const coverOf = (p: Profile): CoverId | null | undefined => {
    if (!hasCovers) return undefined;
    const c = p.id === userId ? myCover : readCover(p.cover);
    return c ?? (coversOut ? null : undefined);
  };
  async function chooseCover(cover: CoverId | null): Promise<string | null> {
    if (!me) return null;
    const id = me.id;
    try {
      await backend.setCover(cover);
      setMe((m) => (m ? { ...m, cover } : m));
      setPeople((list) => list.map((p) => (p.id === id ? { ...p, cover } : p)));
      keepLocalCover(id, null); // the database keeps it now
      setDeviceCover(null);
      return null;
    } catch (err) {
      if (err instanceof Error && err.message === NEEDS_COVERS) {
        keepLocalCover(id, cover);
        setDeviceCover(cover);
        return null;
      }
      return message(err);
    }
  }
  function openCustom() {
    setProfileOf(null);
    setDecorOpen(false);
    setCustomOpen(true);
  }
  // a member's covers not won yet: the task that wins each, and how far they've got
  const coverLock = (c: CoverId) => {
    const item = coverItem(c);
    if (me?.is_admin || owned.has(item)) return null;
    const task = taskFor(event?.tasks ?? TASKS, item) ?? taskFor(TASKS, item);
    if (!task) return null;
    return { task, ended: eventEnded, ...taskProgress(task, event?.days ?? [], event?.from, event?.until) };
  };
  // the admin's switch for each: Only me / Everyone. Shows at once; if it can't be saved it goes back, and says why
  async function release(what: Release, everyone: boolean): Promise<string | null> {
    const to = (on: boolean) => (list: Release[]) => [...list.filter((r) => r !== what), ...(on ? [what] : [])];
    setReleased(to(everyone));
    try {
      await backend.setReleased(what, everyone);
      return null;
    } catch (err) {
      setReleased(to(!everyone));
      return message(err);
    }
  }
  // the Christmas event's "Release everything" button: every Christmas switch at once (or all back, but
  // not Starlight, which stays after Christmas: its own switch turns it off)
  async function releaseAll(everyone: boolean): Promise<string | null> {
    for (const what of everyone ? EVENT_RELEASES : EVENT_TAKE_BACK) {
      if (released.includes(what) === everyone) continue;
      const err = await release(what, everyone);
      if (err) return err;
    }
    return null;
  }
  // the Christmas event's "End the event" button (or on again): only the event. Every item's own
  // release stays as it is, so members keep the decorations and covers they've claimed
  const endEvent = (end: boolean) => release('christmas_ended', end);
  // ONE hanging decoration per tree: hanging one (the lights, the balls, the star, the candy canes or
  // the lanterns) takes the others down. The snowman and the gifts stand on the land, with anything.
  // Takes down every hanging one but `keep`, and returns `d` with the others' ornaments put away.
  function takeDown(keep: 'lights' | 'balls' | Ornament, d: Decos): Decos {
    if (keep !== 'lights' && lights.on) {
      const down = { ...lights, on: false };
      setLights(down);
      keepLights(userId, down);
    }
    if (keep !== 'balls' && balls.on) {
      const down = { ...balls, on: false };
      setBalls(down);
      keepBalls(userId, down);
    }
    const others = ORNAMENTS.filter((o) => o !== keep && d[o]);
    return others.length ? { ...d, ...Object.fromEntries(others.map((o) => [o, false])) } : d;
  }
  function saveDecos(next: Decos) {
    setDecos(next);
    keepDecos(userId, next);
  }
  // A change made here goes up to the profile, and the profile doesn't overwrite it on the way
  // (src/lib/shared-decor.ts).
  function changeLights(next: Lights) {
    markDecorPending(userId, true);
    setLights(next);
    keepLights(userId, next);
    if (!next.on) return;
    const d = takeDown('lights', decos);
    if (d !== decos) saveDecos(d);
  }
  function changeBalls(next: Balls) {
    markDecorPending(userId, true);
    setBalls(next);
    keepBalls(userId, next);
    if (!next.on) return;
    const d = takeDown('balls', decos);
    if (d !== decos) saveDecos(d);
  }
  function changeDecos(next: Decos) {
    markDecorPending(userId, true);
    const hung = ORNAMENTS.find((o) => next[o] && !decos[o]); // the one just hung, if any
    saveDecos(hung ? takeDown(hung, next) : next);
  }
  const showLights = hasLights && lights.on;
  const showBalls = hasBalls && balls.on && !showLights;
  const showOrnament = showLights || showBalls ? null : (ORNAMENTS.find((o) => hasDeco[o] && decos[o]) ?? null);
  const showSnowman = hasDeco.snowman && decos.snowman;
  const showGifts = hasDeco.gifts && decos.gifts;
  const showSnowfield = hasDeco.snowfield && decos.snowfield; // the snowy plain (scenery)
  // What's showing on your tree is saved on your profile too, so friends who visit see it, and
  // so your other devices show the same (src/lib/shared-decor.ts). Only once what's released and
  // what you've won have loaded, so the moment of "nothing yet" while the app starts never takes
  // them down. Before that database update (decor undefined) they stay on each device, as before.
  const myDecor = decorValue({
    lights: showLights ? lights : null,
    balls: showBalls ? balls : null,
    ornament: showOrnament,
    snowman: showSnowman,
    gifts: showGifts,
    snowfield: showSnowfield,
  });
  const myDecorKey = JSON.stringify(myDecor);
  const latestDecorKey = useRef(myDecorKey);
  latestDecorKey.current = myDecorKey;
  const profileDecorKey = me?.decor === undefined ? 'undefined' : JSON.stringify(me.decor);
  const decorReady = !!me && me.decor !== undefined && releasedReady && (me.is_admin || event !== null || eventMissing);
  const decorStopped = useRef(false); // the database turned it away: try again after a change, or on coming back
  const decorSavedAt = useRef(0); // when this device last saved them: a read of the profile from before can't undo it
  const [decorRetry, setDecorRetry] = useState(0);
  useEffect(() => {
    decorStopped.current = false;
  }, [myDecorKey]);
  useEffect(() => {
    const again = () => {
      if (document.visibilityState !== 'visible' || !decorStopped.current) return;
      decorStopped.current = false;
      setDecorRetry((n) => n + 1);
    };
    document.addEventListener('visibilitychange', again);
    window.addEventListener('online', again);
    return () => {
      document.removeEventListener('visibilitychange', again);
      window.removeEventListener('online', again);
    };
  }, []);
  // Up to the profile: a change made here, or, when nothing is saved there yet, what this device
  // has (once the profile itself has loaded, not the copy from last time).
  useEffect(() => {
    if (!decorReady || !me || decorStopped.current) return;
    const pending = decorPending(userId);
    if (sameDecor(myDecor, me.decor)) {
      if (pending) markDecorPending(userId, false); // already there
      return;
    }
    if (!pending && !(me.decor === null && profileFresh && showsAnything(myDecor))) return;
    const id = me.id;
    const value = myDecor;
    const key = myDecorKey;
    const t = setTimeout(() => {
      backend.setDecor(value).then(
        () => {
          decorSavedAt.current = Date.now();
          if (latestDecorKey.current === key) markDecorPending(userId, false); // (changed again since: that goes up next)
          setMe((m) => (m && m.id === id ? { ...m, decor: value } : m));
          setPeople((list) => list.map((p) => (p.id === id ? { ...p, decor: value } : p)));
        },
        (err: unknown) => {
          decorStopped.current = true; // it still shows on your own tree
          // said, so it's no mystery why friends don't see it (not while offline: it's tried again)
          if (navigator.onLine) setNotice(strings().decorNotShared(err instanceof Error ? err.message : String(err)));
        },
      );
    }, 1200); // a moment after the last change, not on every click
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- myDecor and me.decor are followed by their keys
  }, [decorReady, myDecorKey, profileDecorKey, profileFresh, decorRetry]);
  // Down from the profile: what was put up on another device (or taken down there) shows here too,
  // unless a change made here is still on its way up.
  useEffect(() => {
    if (!decorReady || !me || me.decor == null) return;
    if (decorPending(userId) || sameDecor(myDecor, me.decor)) return;
    const next = fromProfile(readTreeDecor(me.decor), { lights, balls, decos });
    const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
    if (differs(next.lights, lights)) {
      setLights(next.lights);
      keepLights(userId, next.lights);
    }
    if (differs(next.balls, balls)) {
      setBalls(next.balls);
      keepBalls(userId, next.balls);
    }
    if (differs(next.decos, decos)) {
      setDecos(next.decos);
      keepDecos(userId, next.decos);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- me.decor is followed by its key
  }, [decorReady, profileDecorKey]);
  // Coming back to the app: what's on the profile now, in case it was changed on another device.
  useEffect(() => {
    if (!cloud) return;
    const back = () => {
      if (document.visibilityState !== 'visible') return;
      const asked = Date.now();
      backend.profile(userId).then(
        (p) => {
          if (decorSavedAt.current > asked) return; // saved from here since: that's newer
          setMe((m) => (m && m.id === p.id && !sameDecor(m.decor, p.decor) ? { ...m, decor: p.decor } : m));
        },
        () => {}, // offline: the next time
      );
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [userId]);
  // the first time it's opened, the first decoration goes straight up on the tree, so you see it as you choose
  function openDecor() {
    setProfileOf(null);
    setDecorOpen(true);
    if (hasKeptLights(userId) || hasKeptBalls(userId) || hasKeptDecos(userId)) return;
    if (hasLights) changeLights({ ...lights, on: true });
    else if (hasBalls) changeBalls({ ...balls, on: true });
    else {
      const first = DECOS.find((d) => hasDeco[d]);
      if (first) changeDecos({ ...decos, [first]: true });
    }
  }
  // from the tasks panel beside the tree: where the items just claimed are put to use
  function showClaimed(where: ShowWhere) {
    setMenuOpen(true); // on a phone the menu is a drawer
    if (where === 'covers' && hasCovers) openCustom();
    else if (where === 'decor' && hasDecor) openDecor();
  }
  // an older email account that hasn't picked a username yet (see needsName)
  const canAddName = !!me && !me.is_admin && me.username === null;

  const open = !lock || lock.open; // while checking, the copy from last time is shown
  const points = useMemo(() => (open ? entries.reduce((s, e) => s + e.points, 0) : (me?.points ?? 0)), [open, entries, me]);
  const myDays = useMemo(() => (open ? dayStats(entries) : lockedDays), [open, entries, lockedDays]);
  const friends = useMemo(() => people.filter((p) => p.id !== userId), [people, userId]);
  // you, as you are now: your points and notes from this device, not the copy in `people` (fetched
  // once, so behind your latest note, and maybe without you at all past its 500 people)
  const mine = useMemo(() => (me ? { ...me, points, entry_count: open ? entries.length : me.entry_count } : null), [me, points, open, entries.length]);
  // the Friends list, you among them by points, so you can see where you stand
  const ranked = useMemo(() => (mine ? [...friends, mine].sort((a, b) => b.points - a.points) : friends), [friends, mine]);
  const myStreak = useMemo(() => dayStreak(myDays), [myDays]);
  const today = dayKey(new Date());
  // Jesus visiting your tree: the note written now grows it 3× (needs the notes, to know if
  // one was already written during this visit)
  const visit = useVisit(userId, entries, open, !cloud, visitPreview);
  // Starlight: the admin's while it's tried out, everyone's once released
  // (src/lib/starlight.ts). It stays after Christmas: only the admin's switch turns it off
  const star = useStarlight(canHave(me, cloud, released.includes('starlight')), starPlan);
  const starRelease = me?.is_admin ? { everyone: released.includes('starlight'), onChange: (on: boolean) => release('starlight', on) } : undefined;
  const vt = useVisitText();
  // Watering friends' trees (src/lib/watering.ts) and notifications (src/lib/push.ts): one release
  const waterOut = released.includes('watering');
  const hasWater = canHave(me, cloud, waterOut);
  const ww = useWaterWords();
  const [waters, setWaters] = useState<Record<string, WaterState>>({}); // by tree, as they're looked at
  const [watering, setWatering] = useState(false); // from the press until the can has gone
  const [pour, setPour] = useState<{ key: number; tree: string; result: PourResult } | null>(null);
  const [wateredNow, setWateredNow] = useState<string | null>(null); // the friend just watered: Tell them
  const push = usePush(hasWater, useLang());
  const [pushCard, setPushCard] = useState(false);
  const shownTree = view.kind === 'visit' ? view.profile.id : userId;
  useEffect(() => {
    if (!hasWater) return;
    let live = true;
    const load = () =>
      backend.wateringState(shownTree).then(
        (w) => live && w && setWaters((all) => ({ ...all, [shownTree]: w })),
        () => {}, // offline: the tree shows without it
      );
    void load();
    // back in the app, maybe from "Grace watered your tree"
    const back = () => document.visibilityState === 'visible' && void load();
    document.addEventListener('visibilitychange', back);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', back);
    };
  }, [hasWater, shownTree, savedNotes]);
  // left the tree while the can was pouring: no can to wait for
  useEffect(() => {
    if (!pour || pour.tree === shownTree) return;
    setPour(null);
    setWatering(false);
  }, [pour, shownTree]);
  async function waterFriend(friend: Profile) {
    if (watering) return;
    setWatering(true);
    try {
      const result = await withTimeout(backend.water(friend.id), 12000);
      if (result.refused) {
        setWaters((all) => ({ ...all, [friend.id]: result }));
        setNotice(ww.refused[result.refused]);
        setWatering(false);
        return;
      }
      setPour({ key: Date.now(), tree: friend.id, result });
      backend.notifyWatered(friend.id).catch(() => {});
    } catch (err) {
      setError(message(err));
      setWatering(false);
    }
  }
  // a card about someone, from hovering over (or holding) them in the menu
  const profileCard = useProfileCard({
    selfId: userId,
    coverOf,
    onVisit: (p) => go(p.id === userId ? { kind: 'home' } : { kind: 'visit', profile: p }),
    onProfile: (p) => {
      if (p.id !== userId) go({ kind: 'visit', profile: p }); // a friend's profile shows while visiting them
      setDecorOpen(false);
      setCustomOpen(false);
      setProfileOf(p.id);
      setMenuOpen(true); // on a phone the profile is in the menu drawer
    },
  });

  const setPeriod = useCallback((p: Period) => {
    document.documentElement.dataset.period = p;
  }, []);

  async function save(input: EntryInput) {
    const blessed = !!visit;
    const starred = !blessed && !!star.shining; // the two don't add up: Jesus's 3× counts instead
    if (blessed) input = { ...input, points: input.points * VISIT_MULTIPLIER };
    else if (starred) input = { ...input, points: starPoints(input.points) };
    const before = stageFor(points).index;
    const streakBefore = myStreak;
    const id = crypto.randomUUID();
    let created: Entry | null = null;
    // known offline: keep it straight away instead of waiting for the request to fail
    if (!(cloud && navigator.onLine === false)) {
      try {
        created = await withTimeout(backend.addEntry(input, { id }), 12000);
      } catch (err) {
        if (!cloud || !isOffline(err)) throw err;
      }
    }
    if (!created) {
      // no connection: keep it on this device (same id, so a late upload isn't doubled)
      created = asEntry(addToOutbox(userId, input, id));
      setNotice(t.offlineKept);
    }
    setEntries((list) => [created, ...list]);
    // the database hasn't had the update that lets a note carry 3× yet: saved with less
    if (blessed && created.points < input.points) setNotice(vt.capped);
    const after = stageFor(points + created.points).index;
    const streakAfter = dayStreak(dayStats([created, ...entries]));
    hero.current?.celebrate({
      points: created.points,
      streakFrom: streakAfter > streakBefore ? streakBefore : undefined,
      stage: after > before ? after : undefined,
      arrivals: ARRIVALS.filter((a) => a.stage > before && a.stage <= after).map((a) => a.stage),
      blessed,
      starred,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (!created.pending) loadPeople().catch(() => {});
    // the first note since notifications came out: offer them, once
    if (!created.pending && hasWater && (push.state === 'off' || push.state === 'install') && pushCardDue(userId)) {
      markPushCardSeen(userId);
      setPushCard(true);
    }
  }

  /** Throws so the edit form stays open (with the words) when it can't be saved. */
  async function edit(id: string, change: EntryEdit) {
    if (cloud && readOutbox(userId).some((n) => n.id === id)) {
      editInOutbox(userId, id, change); // not uploaded yet: it uploads with the new words
    } else {
      try {
        await withTimeout(backend.editEntry(id, change), 12000);
      } catch (err) {
        if (cloud && isOffline(err)) throw new Error(t.editNeedsOnline);
        throw err;
      }
    }
    setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...change } : e)));
    // the pinned copy follows the new words (the backend saved them there too)
    setMyPin((p) => (p?.entry_id === id ? { ...p, ...change } : p));
  }

  /** Pin a note to share it (under your tree, for every member). Throws so the form stays open. */
  async function pinNote(entry: Entry) {
    try {
      setMyPin(await backend.shareNote(entry));
      setNotice(t.shareDone);
    } catch (err) {
      setError(message(err));
      throw err;
    }
  }

  async function unpinNote() {
    try {
      await backend.unshareNote();
      setMyPin(null);
      setNotice(t.unpinDone);
    } catch (err) {
      setError(message(err));
      throw err;
    }
  }

  /**
   * A change to your folders: shown straight away, saved in the background (see flushDesk).
   * Several at once are notes moved together, to one place.
   */
  function changeDesk(change: DeskOp | DeskOp[], quiet = false) {
    const ops = Array.isArray(change) ? change : [change];
    const op = ops[0];
    if (!op) return;
    deskOps.current = [...deskOps.current, ...ops];
    keepDeskOps(userId, deskOps.current);
    setDesk((d) => applyOps(d, ops));
    void flushDesk();
    if (quiet) return;
    if (op.kind === 'move') {
      const to = op.folder ? desk.folders.find((f) => f.id === op.folder) : null;
      if (ops.length > 1) setNotice(to ? t.movedManyTo(ops.length, to.name) : t.movedManyToDesk(ops.length));
      else setNotice(to ? t.movedTo(to.name) : t.movedToDesk);
    } else if (op.kind === 'remove') {
      const gone = desk.folders.find((f) => f.id === op.id);
      if (gone) setNotice(t.folderDeleted(gone.name));
    }
  }

  async function remove(id: string) {
    const filed = id in desk.placed; // a deleted note leaves its folder too
    if (entries.find((e) => e.id === id)?.pending) {
      removeFromOutbox(userId, id);
      setEntries((list) => list.filter((e) => e.id !== id));
      if (filed) changeDesk({ kind: 'move', note: id, folder: null }, true);
      return;
    }
    try {
      await backend.removeEntry(id);
      setEntries((list) => list.filter((e) => e.id !== id));
      setMyPin((p) => (p?.entry_id === id ? null : p)); // a deleted note is unpinned with it
      if (filed) changeDesk({ kind: 'move', note: id, folder: null }, true);
    } catch (err) {
      setError(message(err));
    }
  }

  function go(next: View) {
    setView(next);
    setMenuOpen(false);
    setProfileOf(null);
    setDecorOpen(false);
    setCustomOpen(false);
    window.scrollTo({ top: 0 });
    if (next.kind === 'visit') {
      setVisitDays(null);
      setVisitPin(undefined);
      const id = (visitId.current = next.profile.id);
      backend
        .activity(id)
        .then((days) => visitId.current === id && setVisitDays(days))
        .catch((err) => setError(message(err)));
      backend.sharedNote(id).then(
        (pin) => visitId.current === id && setVisitPin(pin),
        () => visitId.current === id && setVisitPin(null),
      );
    } else {
      visitId.current = null;
    }
  }

  const visiting = view.kind === 'visit' ? view.profile : null;
  // the lamp and the leaves, for whichever tree is showing
  const shownStreak = visiting ? (visitDays ? dayStreak(visitDays) : undefined) : loading ? undefined : myStreak;
  const lastDay = visiting ? (visitDays ? lastDayOf(visitDays) : dayOf(visiting.last_entry_at)) : lastDayOf(myDays);
  const idle = daysIdle(lastDay);
  // a friend's tree you visit has their decorations, asked for again as you arrive (they may have
  // changed them since the list loaded); only what the admin has released shows
  const [visitDecor, setVisitDecor] = useState<{ id: string; decor: unknown } | null>(null);
  const visitingId = visiting?.id;
  useEffect(() => {
    if (!visitingId) return;
    let live = true;
    backend.profile(visitingId).then(
      (p) => live && setVisitDecor({ id: visitingId, decor: p.decor }),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [visitingId]);
  const theirDecor = visiting ? releasedDecor(readTreeDecor(visitDecor?.id === visiting.id ? visitDecor.decor : visiting.decor), released) : null;
  // Menu → More: the links used now and then, in a folder (open while the admin page shows)
  const [moreOpen, toggleMore] = useFolderOpen(view.kind === 'admin' || view.kind === 'moderation' || view.kind === 'support' || view.kind === 'inbox');
  const [downloadsOpen, toggleDownloads] = useFolderOpen(false, 'downloads');
  // Decorations / Profile customization: while the Christmas event (or its teaser) is on, a way to it
  const peekChristmas = eventLive || teaserOn
    ? () => {
        setMenuOpen(false);
        if (eventLive) setEventOpen(true);
        else setTeaserOpen(true);
      }
    : undefined;

  return (
    <div className="shell" hidden={hidden}>
      <button className="btn menu-btn" onClick={() => (menuOpen ? closeMenu() : setMenuOpen(true))} aria-expanded={menuOpen} aria-controls="side-menu">
        {t.menu}
        {updateUnseen && <span className="new-dot" aria-label={t.updatesNew} />}
      </button>
      {menuOpen && <div className="scrim" onClick={closeMenu} />}

      <aside id="side-menu" className={`side ${menuOpen ? 'is-open' : ''}`}>
        <div className="side-brand">
          <h1 className="brand-title">Rooted</h1>
          <p className="muted small side-me" {...(mine ? profileCard.bind(mine) : {})}>
            {me && <Avatar value={me.avatar} name={me.display_name} />}
            {me && <StatusDot id={me.id} />}
            {me?.display_name ?? '…'}
            <VerifiedBadge show={!!me?.is_admin} />
          </p>
        </div>
        {profileOf && profileOf !== userId && visiting?.id === profileOf ? (
          // a friend's profile, while visiting their tree
          <ProfilePanel
            key={visiting.id}
            me={visiting}
            mine={false}
            points={visiting.points}
            notes={visiting.entry_count}
            streak={visitDays ? dayStreak(visitDays) : undefined}
            cover={coverOf(visiting)}
            share={{ pin: visitPin }}
            onBack={closeProfile}
          />
        ) : profileOf === userId && me ? (
          // My profile opens here, in place of the links and friends (Back returns to them)
          <ProfilePanel
            key={userId}
            me={me}
            mine
            points={points}
            notes={open ? entries.length : me.entry_count}
            streak={myStreak}
            onUsername={namePicked}
            onName={nameChanged}
            onChurch={changeChurch}
            onChangeTree={() => {
              closeMenu();
              setPicking(true);
            }}
            onAvatar={chooseAvatar}
            cover={coverOf(me)}
            share={{ pin: myPin, entries, canPick: open, onPin: pinNote, onUnpin: unpinNote }}
            focusShare={shareFocus}
            onBack={closeProfile}
          />
        ) : customOpen && hasCovers && me ? (
          <CustomizePanel
            me={me}
            cover={myCover}
            onChoose={chooseCover}
            deviceOnly={coverDeviceOnly}
            released={coversOut}
            release={me.is_admin ? { everyone: coversOut, onChange: (on) => release('profile_covers', on) } : undefined}
            lockOf={me.is_admin ? undefined : coverLock}
            onChurch={changeChurch}
            onBack={() => setCustomOpen(false)}
          />
        ) : decorOpen && hasDecor ? (
          <DecorationsPanel
            lights={
              hasLights
                ? {
                    value: lights,
                    onChange: changeLights,
                    released: lightsOut,
                    release: me?.is_admin ? { everyone: lightsOut, onChange: (on) => release('christmas_lights', on) } : undefined,
                  }
                : undefined
            }
            balls={
              hasBalls
                ? {
                    value: balls,
                    onChange: changeBalls,
                    released: ballsOut,
                    release: me?.is_admin ? { everyone: ballsOut, onChange: (on) => release('christmas_balls', on) } : undefined,
                  }
                : undefined
            }
            decos={{
              value: decos,
              onChange: changeDecos,
              have: Object.fromEntries(
                DECOS.filter((d) => hasDeco[d]).map((d) => [
                  d,
                  {
                    released: decoOut[d],
                    release: me?.is_admin ? { everyone: decoOut[d], onChange: (on: boolean) => release(RELEASE_OF[d], on) } : undefined,
                  },
                ]),
              ),
            }}
            onBack={closeDecor}
          />
        ) : (
          <>
            <nav className="side-nav" aria-label={t.mainNav}>
              <button className={`side-link ${view.kind === 'home' ? 'is-on' : ''}`} onClick={() => go({ kind: 'home' })}>
                {t.myTree}
              </button>
              {me && (
                <button className="side-link" onClick={() => setProfileOf(userId)}>
                  {t.profileMenu}
                  {canAddName && <span className="new-tag">{t.addUsernameTag}</span>}
                </button>
              )}
              <ComingSoon
                kind="customize"
                onPeek={peekChristmas}
                onTry={hasCovers ? openCustom : undefined}
                tried={!me?.is_admin ? 'new' : coversOut ? 'released' : 'testing'}
                released={coversOut}
              />
              <button
                className="side-link"
                onClick={() => {
                  setMenuOpen(false);
                  setPicking(true);
                }}
              >
                {t.chooseTree} · <span className="side-link-meta">{t.species[speciesOf(me?.tree).id].name}</span>
              </button>
              <ComingSoon
                kind="decorations"
                onPeek={peekChristmas}
                onTry={hasDecor ? openDecor : undefined}
                tried={!me?.is_admin ? 'new' : releasedCount === DECOR_RELEASES.length ? 'released' : releasedCount ? 'some' : 'testing'}
                // the admin's still trying some out until every one is released; a member has a way in once any is
                released={me?.is_admin ? releasedCount === DECOR_RELEASES.length : releasedCount > 0}
              />
              {hasWater && <NotificationSwitch push={push} onInstall={installApp} />}
              <MenuFolder id="side-downloads" label={t.downloads} open={downloadsOpen} onToggle={toggleDownloads}>
                <DownloadLinks install={install} onPick={download} />
              </MenuFolder>
              <MenuFolder
                id="side-more"
                label={t.moreMenu}
                open={moreOpen}
                onToggle={toggleMore}
                badge={updateUnseen && <span className="new-tag">{t.updatesNew}</span>}
              >
                <button
                  className="side-sub"
                  onClick={() => {
                    setMenuOpen(false);
                    setUpdatesOpen(true);
                    markUpdatesSeen(released);
                    setUpdateUnseen(false);
                  }}
                >
                  {t.updatesMenu}
                  {updateUnseen && <span className="new-tag">{t.updatesNew}</span>}
                </button>
                <button
                  className="side-sub"
                  onClick={() => {
                    setMenuOpen(false);
                    setLetterOpen(true);
                  }}
                >
                  {letterMenu}
                </button>
                {teaserOn && (
                  <button
                    className="side-sub"
                    onClick={() => {
                      setMenuOpen(false);
                      setTeaserOpen(true);
                    }}
                  >
                    {christmasMenu}
                  </button>
                )}
                {/* the event: for everyone while it's on; the admin always has it, to release it, end it or start it again */}
                {(eventLive || me?.is_admin) && (
                  <button
                    className="side-sub"
                    onClick={() => {
                      setMenuOpen(false);
                      setEventOpen(true);
                    }}
                  >
                    {eventMenu}
                  </button>
                )}
                {cloud && open && (
                  <button
                    className="side-sub"
                    onClick={() => {
                      setMenuOpen(false);
                      setRecovery({ code: null });
                    }}
                  >
                    {t.recoveryMenu}
                  </button>
                )}
                {me?.is_admin && (
                  <button className={`side-sub ${view.kind === 'admin' ? 'is-on' : ''}`} onClick={() => go({ kind: 'admin' })}>
                    {t.adminUsers}
                  </button>
                )}
                {me?.is_admin && (
                  <button className={`side-sub ${view.kind === 'moderation' ? 'is-on' : ''}`} onClick={() => go({ kind: 'moderation' })}>
                    {t.moderationMenu}
                    {moderation.reports + moderation.appeals > 0 && <span className="mod-count">{moderation.reports + moderation.appeals}</span>}
                  </button>
                )}
                {me?.is_admin ? (
                  <button className={`side-sub ${view.kind === 'inbox' ? 'is-on' : ''}`} onClick={() => go({ kind: 'inbox' })}>
                    {t.inboxMenu}
                    {support.count > 0 && <span className="mod-count">{support.count}</span>}
                  </button>
                ) : (
                  me && (
                    <button className={`side-sub ${view.kind === 'support' ? 'is-on' : ''}`} onClick={() => go({ kind: 'support' })}>
                      {t.contactMenu}
                      {support.count > 0 && <span className="mod-count">{support.count}</span>}
                    </button>
                  )
                )}
                <button
                  className="side-sub"
                  onClick={() => {
                    closeMenu();
                    navigate('developer');
                  }}
                >
                  {t.developerMenu}
                </button>
              </MenuFolder>
            </nav>
            <h2 className="side-title">{t.friends}</h2>
            <ul className="friend-list">
              {ranked.map((p, i) => {
                const cover = coverOf(p) ?? null; // their profile cover, behind them
                const self = p.id === userId; // you, ranked among your friends: a click takes you home
                return (
                <li key={p.id}>
                  <button
                    {...profileCard.bind(p)}
                    className={`friend ${self ? 'is-me' : ''} ${visiting?.id === p.id ? 'is-on' : ''} ${cover ? 'has-cover' : ''}`}
                    onClick={() => go(self ? { kind: 'home' } : { kind: 'visit', profile: p })}
                  >
                    {cover && <Cover id={cover} className="cover-behind" />}
                    <Avatar value={p.avatar} name={p.display_name} />
                    <span className="friend-name">
                      {p.display_name}
                      <VerifiedBadge show={p.is_admin} />
                      {self && <span className="friend-you">{t.you}</span>}
                    </span>
                    <ChurchLine church={p.church} />
                    <span className="friend-meta">
                      <b className="friend-rank">#{i + 1}</b> · {t.species[speciesOf(p.tree).id].name} · {t.stages[stageFor(p.points).index]} · {p.points}
                    </span>
                    <StatusDot id={p.id} />
                  </button>
                </li>
                );
              })}
              {friends.length === 0 && <li className="muted small friend-empty">{t.noFriends}</li>}
            </ul>
          </>
        )}
        <div className="side-foot">
          <LangSwitch />
          <span className="muted small">{backend.mode === 'cloud' ? t.synced : t.trial}</span>
          <button className="btn btn-small" onClick={signOut}>
            {t.signOut}
          </button>
        </div>
      </aside>
      {profileCard.card}

      <div className="main">
        <Hero
          ref={hero}
          points={visiting ? visiting.points : points}
          seed={visiting ? visiting.id : userId}
          species={visiting ? (visiting.tree ?? undefined) : (treeParam ?? me?.tree ?? undefined)}
          hour={hourParam}
          owner={visiting?.display_name}
          streak={shownStreak}
          todayDone={lastDay === today}
          idle={idle}
          watered={waters[shownTree]?.level}
          wateredBy={!visiting && waters[userId]?.by.length ? ww.by(waters[userId].by, (idle ?? 0) > LEAVES_HOLD_DAYS) : undefined}
          pour={
            pour && visiting?.id === pour.tree
              ? {
                  key: pour.key,
                  onSoak: () => {
                    setWaters((all) => ({ ...all, [pour.tree]: pour.result }));
                    hero.current?.sparkle();
                  },
                  onDone: () => {
                    setPour(null);
                    setWatering(false);
                    setWateredNow(pour.tree);
                    setNotice(ww.done(visiting.display_name, pour.result.left));
                  },
                }
              : null
          }
          under={
            visiting &&
            hasWater &&
            waters[visiting.id] && (
              <WaterButton
                name={visiting.display_name}
                water={waters[visiting.id]}
                pouring={watering}
                watered={wateredNow === visiting.id}
                onWater={() => void waterFriend(visiting)}
                onNotice={setNotice}
              />
            )
          }
          visit={visit?.start ?? null}
          // your own tree only (friends don't see them while they're being tried out)
          lights={theirDecor ? theirDecor.lights : showLights ? lights : null}
          balls={theirDecor ? theirDecor.balls : showBalls ? balls : null}
          ornament={theirDecor ? theirDecor.ornament : showOrnament}
          snowman={theirDecor ? theirDecor.snowman : showSnowman}
          gifts={theirDecor ? theirDecor.gifts : showGifts}
          snowfield={theirDecor ? theirDecor.snowfield : showSnowfield}
          // Starlight's sky over whichever tree you're looking at
          starlight={!!star.shining}
          // the Christmas event's buttons beside the greeting: for everyone while it's on, before that the admin tries them out;
          // then Starlight's countdown (and the admin's switch in its panel)
          corner={
            <>
              {/* while it shines, Starlight's gold button comes first, in the greeting's place */}
              {star.shining && <StarButton star={star} release={starRelease} />}
              {!visiting && (eventLive || (teaserOn && me?.is_admin)) && (
                <EventButtons progress={event} missing={eventMissing} onOpenEvent={() => setEventOpen(true)} onClaim={claimTask} onShow={showClaimed} />
              )}
              {!star.shining && <StarButton star={star} release={starRelease} />}
            </>
          }
          onBack={() => go({ kind: 'home' })}
          onPeriod={setPeriod}
        />

        <div className="body">
          {/* the pinned note sits under the tree, never over it */}
          {view.kind === 'home' && myPin && me && (
            <PinnedNote
              key={myPin.entry_id}
              pin={myPin}
              owner={me}
              mine
              onChange={() => {
                setProfileOf(userId);
                setMenuOpen(true); // on a phone the profile is in the menu drawer
                setShareFocus((n) => n + 1);
              }}
              onUnpin={() => unpinNote().catch(() => {})}
            />
          )}
          {visiting && visitPin && <PinnedNote key={visiting.id} pin={visitPin} owner={visiting} mine={false} />}

          {view.kind === 'home' && me?.is_admin && (
            <ModerationAlert reports={moderation.reports} appeals={moderation.appeals} onReview={() => go({ kind: 'moderation' })} />
          )}
          {view.kind === 'home' && pushCard && <NotificationCard push={push} onInstall={installApp} onClose={() => setPushCard(false)} />}
          {view.kind === 'home' && (
            <>
              {lock && !lock.open ? <UnlockPanel hasKey={lock.hasKey} problem={lock.problem} onOpen={unlocked} /> : <Composer
                  userId={userId}
                  entries={entries}
                  bonus={visit ? VISIT_MULTIPLIER : star.shining ? STAR_MULTIPLIER : 1}
                  bonusKind={visit ? 'visit' : 'star'}
                  onSave={save}
                />}
              <section className="px-panel" aria-labelledby="track-title">
                <div className="composer-head">
                  <h2 id="track-title" className="panel-title">
                    {t.progress}
                  </h2>
                </div>
                <Heatmap days={myDays} />
              </section>
              {open && (
                <Notes
                  entries={entries}
                  loading={loading}
                  onEdit={edit}
                  onDelete={remove}
                  pinnedId={myPin?.entry_id ?? null}
                  onPin={pinNote}
                  onUnpin={unpinNote}
                  desk={desk}
                  onDesk={changeDesk}
                  owner={me?.display_name ?? ''}
                />
              )}
            </>
          )}

          {visiting && (
            <section className="px-panel" aria-labelledby="visit-title">
              <div className="composer-head">
                <h2 id="visit-title" className="panel-title">
                  {t.theirProgress(visiting.display_name)}
                  <VerifiedBadge show={visiting.is_admin} />
                </h2>
                <button
                  className="btn btn-small"
                  onClick={() => {
                    setProfileOf(visiting.id);
                    setMenuOpen(true); // on a phone the profile is in the menu drawer
                  }}
                >
                  {t.viewProfile}
                </button>
              </div>
              <div className="stat-grid">
                <Stat value={visiting.points} label={t.statGrowth} />
                <Stat value={visiting.entry_count} label={t.statNotes} />
                <Stat value={t.stages[stageFor(visiting.points).index]} label={t.statStage} />
              </div>
              <Heatmap key={visiting.id} days={visitDays ?? []} />
              <p className="muted small">{visitPin ? t.notesPrivatePinned : t.notesPrivate}</p>
            </section>
          )}

          {view.kind === 'admin' && me?.is_admin && <WateringAdmin everyone={waterOut} onChange={(on) => release('watering', on)} onTest={() => backend.testPush()} />}
          {view.kind === 'admin' && <Admin selfId={userId} onError={setError} />}
          {view.kind === 'moderation' && <Moderation onError={setError} onChange={moderation.refresh} />}
          {view.kind === 'support' && <Support onRead={support.refresh} />}
          {view.kind === 'inbox' && me?.is_admin && <Inbox onRead={support.refresh} />}
        </div>
      </div>

      {needsName && <UsernameDialog onDone={namePicked} onLater={() => setNameLater(true)} />}
      {!needsName && picking && <TreePicker current={me?.tree} first={me?.tree == null} hour={hourParam} onPick={chooseTree} onClose={closePicker} />}
      {updatesOpen && <UpdateNotice onClose={closeUpdates} focus={updateAt} released={released} />}
      {teaserOpen && <ChristmasTeaser me={me} points={points} onClose={closeTeaser} />}
      {eventOpen && (
        <ChristmasEvent
          progress={event}
          missing={eventMissing}
          isAdmin={!!me?.is_admin}
          released={released}
          onRelease={me?.is_admin ? releaseAll : undefined}
          onEnd={me?.is_admin ? endEvent : undefined}
          onClaim={eventEnded ? undefined : claimTask}
          star={star}
          onClose={closeEvent}
        />
      )}
      {letterOpen && (
        <Letter
          onClose={closeLetter}
          onPeek={
            peekChristmas &&
            (() => {
              setLetterOpen(false);
              peekChristmas();
            })
          }
        />
      )}
      {notices && <NoticeCards cards={notices} onClose={closeNotices} onMake={makeKeyFromCard} />}
      {installHelp && <InstallDialog view={installHelp} onClose={() => setInstallHelp(null)} />}
      {recovery && <RecoveryDialog key={recovery.code ?? 'new'} code={recovery.code} onClose={closeRecovery} />}

      {error ? (
        <div className="toast" role="alert" onClick={() => setError(null)}>
          {errorText(t, error)}
        </div>
      ) : (
        notice && (
          <div className="toast toast-info" role="status" onClick={() => setNotice(null)}>
            {notice}
          </div>
        )
      )}
    </div>
  );
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="stat">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}

function Admin({ selfId, onError }: { selfId: string; onError(msg: string): void }) {
  const t = useT();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [resetting, setResetting] = useState<string | null>(null);
  const [issued, setIssued] = useState<{ name: string; password: string } | null>(null);
  // who has a kept recovery key (ids only; the keys never reach this screen). null: unknown
  const [backups, setBackups] = useState<Set<string> | null>(null);
  const [giving, setGiving] = useState<string | null>(null);
  const [given, setGiven] = useState<string | null>(null);
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(t.locale, { month: 'short', day: 'numeric', year: 'numeric' }), [t.locale]);

  useEffect(() => {
    backend.adminUsers().then(setUsers).catch((err) => {
      setUsers([]);
      onError(message(err));
    });
  }, [onError]);

  const loadBackups = useCallback(() => {
    if (!cloud) return;
    backend.adminRecoveryBackups().then(
      (ids) => setBackups(new Set(ids)),
      () => setBackups(null), // the account function isn't updated yet: say nothing either way
    );
  }, []);
  useEffect(loadBackups, [loadBackups]);

  // Sends a member their kept recovery key, straight to their app (it isn't shown here).
  async function giveKey(u: AdminUser) {
    if (!window.confirm(t.giveKeyConfirm(u.display_name))) return;
    setGiving(u.id);
    try {
      await backend.adminSendRecoveryKey(u.id);
      setGiven(t.keyGiven(u.display_name));
    } catch (err) {
      onError(message(err));
    } finally {
      setGiving(null);
    }
  }

  // A new random password for someone who forgot theirs and has no recovery key to reset it.
  async function resetFor(u: AdminUser) {
    // a new password never opens notes: warn harder when there's no kept key to send afterwards
    const kept = backups?.has(u.id);
    if (!window.confirm(kept === false ? t.adminResetConfirmNoKey(u.display_name) : t.adminResetConfirm(u.display_name))) return;
    setResetting(u.id);
    try {
      setIssued({ name: u.display_name, password: await backend.adminResetPassword(u.id) });
    } catch (err) {
      onError(message(err));
    } finally {
      setResetting(null);
    }
  }

  return (
    <section className="px-panel" aria-labelledby="admin-title">
      <div className="composer-head">
        <h2 id="admin-title" className="panel-title">
          {t.users}
        </h2>
        <span className="muted">{users ? t.total(users.length) : t.loading}</span>
      </div>
      {cloud && <RecoveryRequests backups={backups} onError={onError} onSent={loadBackups} />}
      {given && (
        <p className="form-info" role="status">
          {given}
        </p>
      )}
      {issued && (
        <div className="form-info" role="status">
          <p>{t.adminResetDone(issued.name)}</p>
          <output className="recovery-key">{issued.password}</output>
          <p className="muted small">{t.adminResetHint}</p>
          <button className="btn btn-small" onClick={() => setIssued(null)}>
            {t.close}
          </button>
        </div>
      )}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>{t.col.name}</th>
              <th>{t.col.username}</th>
              <th>{t.col.email}</th>
              <th>{t.col.stage}</th>
              <th className="num">{t.col.growth}</th>
              <th className="num">{t.col.notes}</th>
              <th>{t.col.last}</th>
              <th>{t.col.joined}</th>
              {cloud && <th>{t.col.recovery}</th>}
              {cloud && <th>{t.col.password}</th>}
            </tr>
          </thead>
          <tbody>
            {(users ?? []).map((u) => (
              <tr key={u.id}>
                <td>
                  <StatusDot id={u.id} />
                  {u.display_name} {u.is_admin && <span className="tag">admin</span>}
                </td>
                <td>{u.username ?? '—'}</td>
                <td>{u.email ?? '—'}</td>
                <td>{t.stages[stageFor(u.points).index]}</td>
                <td className="num">{u.points}</td>
                <td className="num">{u.entry_count}</td>
                <td>{u.last_entry_at ? dateFmt.format(new Date(u.last_entry_at)) : '—'}</td>
                <td>{dateFmt.format(new Date(u.created_at))}</td>
                {cloud && (
                  <td>
                    {u.id !== selfId && backups && (
                      <span className="request-actions">
                        <span className="tag">{backups.has(u.id) ? t.keySaved : t.keyNotSaved}</span>
                        {backups.has(u.id) && (
                          <button className="btn btn-small" disabled={giving === u.id} onClick={() => giveKey(u)}>
                            {giving === u.id ? t.pleaseWait : t.giveKey}
                          </button>
                        )}
                      </span>
                    )}
                  </td>
                )}
                {cloud && (
                  <td>
                    {u.id !== selfId && (
                      <button className="btn btn-small" disabled={resetting === u.id} onClick={() => resetFor(u)}>
                        {resetting === u.id ? t.pleaseWait : t.adminReset}
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
