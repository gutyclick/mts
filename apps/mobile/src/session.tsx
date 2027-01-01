import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { Alert } from "./language";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./auth";

const SessionContext = createContext<{
  session: Session | null;
  ready: boolean;
}>({ session: null, ready: false });
export const useSession = () => useContext(SessionContext);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        if (alive) setSession(data.session);
      })
      .catch(() => {
        if (alive)
          Alert.alert(
            "Sesión",
            "No pudimos recuperar tu sesión. Vuelve a iniciar sesión.",
          );
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    const { data } = supabase.auth.onAuthStateChange((_event, value) => {
      if (alive) setSession(value);
    });
    if (AppState.currentState === "active") supabase.auth.startAutoRefresh();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") supabase?.auth.startAutoRefresh();
      else supabase?.auth.stopAutoRefresh();
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
      listener.remove();
      supabase?.auth.stopAutoRefresh();
    };
  }, []);
  return (
    <SessionContext.Provider value={{ session, ready }}>
      {children}
    </SessionContext.Provider>
  );
}
