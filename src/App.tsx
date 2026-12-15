import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { AuthScreen } from "./components/AuthScreen.tsx";
import { Chat } from "./components/Chat.tsx";
import { Mark } from "./components/Mark.tsx";
import { demoBackend, supabase, supabaseBackend, type Backend } from "./lib/backend.ts";
import { applyTheme, readTheme, type Theme } from "./lib/theme.ts";

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [recovery, setRecovery] = useState(false);
  const [demo, setDemo] = useState<Backend | null>(null);
  const [theme, setTheme] = useState<Theme>(readTheme);

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  const email = session?.user.email;
  const live = useMemo(() => (supabase && userId ? supabaseBackend(supabase, { id: userId, email }) : null), [userId, email]);

  if (session === undefined) return <div className="splash" role="status"><Mark size={84} state="thinking" lit /><span className="sr-only">Açılıyor</span></div>;

  const backend = recovery ? null : live ?? demo;
  if (!backend) {
    return <AuthScreen key={String(recovery)} db={supabase} recovery={recovery}
      onRecovered={() => setRecovery(false)} onDemo={() => setDemo(demoBackend())} />;
  }
  return <Chat key={userId ?? "demo"} backend={backend} theme={theme} onTheme={setTheme}
    onSignOut={() => { setDemo(null); if (live) supabase?.auth.signOut({ scope: "local" }); }} />;
}
