// Whether the signed-in account is banned (supabase/migrations/20261202000000_moderation.sql).
// Checked when the app opens, when it comes back to the front, and when saving is refused;
// App.tsx shows the banned screen (src/components/Moderation.tsx) instead of the garden.

import { useSyncExternalStore } from 'react';
import { backend, type MyBan } from './backend';

/** undefined: not checked yet. null: not banned. */
let ban: MyBan | null | undefined;
let checking: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function checkBan(): Promise<void> {
  checking ??= backend
    .myBan()
    .then((b) => {
      ban = b;
    })
    .catch(() => {
      if (ban === undefined) ban = null; // offline: let them in; the database still refuses a banned account
    })
    .finally(() => {
      checking = null;
      emit();
    });
  return checking;
}

/** Signed out: forget it. */
export function forgetBan() {
  ban = undefined;
  emit();
}

export function useBan(): MyBan | null | undefined {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => ban,
  );
}
