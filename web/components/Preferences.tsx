'use client';

import { createContext, use, useState, useSyncExternalStore, type ReactNode } from 'react';

import type { Language } from '@/lib/message';

export const stamps = { cup: 'Cup', bag: 'Bag', shirt: 'Shirt', scissors: 'Scissors', heart: 'Heart' } as const;
export type Stamp = keyof typeof stamps;

interface Preferences {
  stamp: Stamp;
  language: Language;
}
const defaults: Preferences = { stamp: 'cup', language: 'english' };
const KEY = 'mohar-preferences';

const Context = createContext<Preferences & { change: (next: Partial<Preferences>) => void }>({ ...defaults, change: () => {} });
export const usePreferences = () => use(Context);

/** The chosen stamp and message language, remembered in this browser only. */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const saved = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY), () => null);
  const [changes, setChanges] = useState<Partial<Preferences>>({});
  const current = { ...defaults, ...parse(saved), ...changes };
  const change = (next: Partial<Preferences>) => {
    setChanges((before) => ({ ...before, ...next }));
    localStorage.setItem(KEY, JSON.stringify({ ...current, ...next }));
  };
  return <Context value={{ ...current, change }}>{children}</Context>;
}

function subscribe(changed: () => void) {
  window.addEventListener('storage', changed);
  return () => window.removeEventListener('storage', changed);
}

function parse(text: string | null): Partial<Preferences> {
  try {
    const { stamp, language } = JSON.parse(text ?? '{}');
    return { ...(stamp in stamps && { stamp }), ...(['english', 'romanUrdu'].includes(language) && { language }) };
  } catch {
    return {};
  }
}
