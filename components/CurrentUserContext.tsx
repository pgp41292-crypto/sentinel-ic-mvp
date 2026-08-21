"use client";

// Client-side "who am I logged in as" switcher. Sentinel-IC has no real
// auth (it's a synthetic-data prototype) — this lets a visitor pick a
// persona from app/lib/users.ts and see the workbench behave accordingly.
// It exists specifically to make segregation-of-duties (SoD) tangible:
// switch to "Ravi Menon" and try to clear the case built from his own
// override — the server rejects it regardless of what this picker sends,
// because the real check happens in lib/sod.ts on the API route, not here.

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { ACTORS } from "@/lib/users";

const STORAGE_KEY = "sentinel-ic-current-actor";
const DEFAULT_ACTOR_ID = "actor-priya-sharma";

interface CurrentUserContextValue {
  actorId: string;
  setActorId: (id: string) => void;
}

const CurrentUserContext = createContext<CurrentUserContextValue>({
  actorId: DEFAULT_ACTOR_ID,
  setActorId: () => {},
});

export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const [actorId, setActorIdState] = useState(DEFAULT_ACTOR_ID);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored && ACTORS.some((a) => a.id === stored)) {
        setActorIdState(stored);
      }
    } catch {
      // localStorage unavailable (private mode, etc) — fall back to default.
    }
  }, []);

  const setActorId = (id: string) => {
    setActorIdState(id);
    try {
      window.localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // ignore
    }
  };

  return (
    <CurrentUserContext.Provider value={{ actorId, setActorId }}>
      {children}
    </CurrentUserContext.Provider>
  );
}

export function useCurrentUser() {
  return useContext(CurrentUserContext);
}
