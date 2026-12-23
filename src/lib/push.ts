// Notifications on this device: one switch, On or Off. On, this device gets the 8 PM reminder (on
// days without a note) and "Grace watered your tree", even while Rooted is closed. The server sends
// them (supabase/functions/push) and public/sw.js shows them. Nothing from a note is ever in one.
//
// A phone or browser only allows this once the person has pressed Allow, so it can't start as On.
// On an iPhone it also needs Rooted on the Home Screen.

import { useCallback, useEffect, useState } from 'react';
import { backend } from './backend';
import { isStandalone, platform } from './install';
import type { Lang } from './i18n';

/** install: an iPhone where Rooted isn't on the Home Screen yet; blocked: the person pressed Block. */
export type PushState = 'loading' | 'unsupported' | 'install' | 'blocked' | 'off' | 'on';

const TRIAL_KEY = 'rooted.push.trial'; // trial mode has no server: it only remembers the switch
const CARD_KEY = 'rooted.pushCard.v1.';

const works = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** The service worker, or null where there's none (npm run dev), without waiting for ever. */
const worker = async () => (await navigator.serviceWorker.getRegistration()) ?? null;

async function current(): Promise<PushState> {
  if (backend.mode === 'local') return localStorage.getItem(TRIAL_KEY) ? 'on' : 'off';
  if (platform === 'ios' && !isStandalone()) return 'install';
  if (!works()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const reg = await worker();
  if (!reg) return 'unsupported';
  return Notification.permission === 'granted' && (await reg.pushManager.getSubscription()) ? 'on' : 'off';
}

function bytes(key: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
}

async function subscribe(lang: Lang) {
  const reg = await navigator.serviceWorker.ready;
  const key = await backend.pushKey();
  const make = () => reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  // one made with an older key can't be used any more: make a new one
  const sub = await make().catch(async (err: unknown) => {
    const old = await reg.pushManager.getSubscription();
    if (!old) throw err;
    await old.unsubscribe();
    return make();
  });
  try {
    await backend.savePush(sub.toJSON(), lang);
  } catch (err) {
    await sub.unsubscribe(); // not On unless the server knows it
    throw err;
  }
}

/** The switch. `on` false: not out for this person yet, so nothing is asked or saved. */
export function usePush(on: boolean, lang: Lang) {
  const [state, setState] = useState<PushState>('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  // as the app opens: tell the server this device is still here, whose it is, and its language
  useEffect(() => {
    if (!on) return;
    let live = true;
    void (async () => {
      const now = await current().catch((): PushState => 'unsupported');
      if (!live) return;
      setState(now);
      if (now !== 'on' || backend.mode === 'local') return;
      const sub = await (await worker())?.pushManager.getSubscription();
      if (sub && live) await backend.savePush(sub.toJSON(), lang).catch(() => {});
    })();
    return () => {
      live = false;
    };
  }, [on, lang]);

  const turnOn = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      if (backend.mode === 'local') localStorage.setItem(TRIAL_KEY, '1');
      else {
        // asked first thing: a browser only shows its question right after a press
        const said = await Notification.requestPermission();
        if (said === 'granted') await subscribe(lang);
      }
    } catch (err) {
      setError(err);
    }
    setState(await current().catch((): PushState => 'unsupported'));
    setBusy(false);
  }, [lang]);

  const turnOff = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      if (backend.mode === 'local') localStorage.removeItem(TRIAL_KEY);
      else await backend.forgetPush();
    } catch (err) {
      setError(err);
    }
    setState(await current().catch((): PushState => 'unsupported'));
    setBusy(false);
  }, []);

  return { state, busy, error, turnOn, turnOff };
}
export type Push = ReturnType<typeof usePush>;

/** The card that offers notifications after a note: once for each member on this device. */
export function pushCardDue(userId: string): boolean {
  try {
    return !localStorage.getItem(CARD_KEY + userId);
  } catch {
    return false;
  }
}
export function markPushCardSeen(userId: string) {
  try {
    localStorage.setItem(CARD_KEY + userId, '1');
  } catch {
    /* storage blocked: it may show again */
  }
}
