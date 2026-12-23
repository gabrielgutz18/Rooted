// Installing Rooted as an app (a PWA): keeps track of whether this browser can show its own
// "Install" prompt. Imported first thing in main.tsx, because browsers can offer the prompt
// before React has started. (The offline service worker is registered by the page itself:
// serviceWorker() in vite.config.ts.)

import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type Platform = 'ios' | 'android' | 'desktop';

/** The Android app (public/rooted.apk), made by PWABuilder: the README, "The Android app". */
export const APK = '/rooted.apk';
/** What the install window shows: one kind of device, or `web`: from the browser, on any of them. */
export type InstallView = 'android' | 'windows' | 'ios' | 'web';

const ua = navigator.userAgent;
export const platform: Platform =
  /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /android/i.test(ua) ? 'android' : 'desktop';
export const isWindows = /Windows NT/.test(ua);

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** True when Rooted is running as the installed app rather than in a browser tab. */
export function isStandalone(): boolean {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    matchMedia('(display-mode: window-controls-overlay)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // we offer it from the menu instead of the browser's banner
  deferred = e as BeforeInstallPromptEvent;
  notify();
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  installed = true;
  notify();
});

export function useInstall() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const l = () => setTick((n) => n + 1);
    const mq = matchMedia('(display-mode: standalone)');
    listeners.add(l);
    mq.addEventListener('change', l);
    return () => {
      listeners.delete(l);
      mq.removeEventListener('change', l);
    };
  }, []);
  const here = installed || isStandalone();
  const canPrompt = deferred !== null;
  return {
    installed: here,
    canPrompt,
    platform,
    /** Whether to offer this one: all of them, less what's already installed on this device. */
    offers: (view: InstallView) => !here || !(view === 'web' || view === platform || (view === 'windows' && isWindows)),
    /** Picking this one needs no window: the browser's own install dialog is all there is to it. */
    promptsFor: (view: InstallView) => canPrompt && view === 'windows' && isWindows,
    /** Show the browser's own install dialog. Resolves true if the user installed. */
    async prompt(): Promise<boolean> {
      const e = deferred;
      if (!e) return false;
      deferred = null;
      notify();
      await e.prompt();
      return (await e.userChoice).outcome === 'accepted';
    },
  };
}
